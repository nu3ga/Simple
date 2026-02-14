import http from "node:http";
import { WebSocketServer } from "ws";
import { loadConfig, resolveGatewayBind, resolveGatewayPort, resolveGatewayToken } from "../config/config.js";
import {
  approvePairingRequest,
  createPairingRequest,
  listPairingRequests,
  ensurePairingRequest,
  isPairingApproved,
} from "../pairing/store.js";
import { getRecentAuditEvents, writeAuditEvent, queryAuditEvents, getTraceEvents } from "../audit/audit-log.js";
import {
  addRoute,
  createInboxItem,
  getChannel,
  listChannels,
  listInbox,
  listRoutes,
  logMessage,
  updateChannel,
  updateRoute,
  upsertChannel,
} from "../channels/store.js";
import { matchRoute } from "../channels/routing.js";
import { canRetry } from "../channels/retry.js";
import { validateCanvasDoc, sanitizeMarkdown } from "../canvas/schema.js";
import { createCanvasDoc, getCanvasDoc, listCanvasDocs, updateCanvasDoc, upsertCanvasDoc } from "../canvas/store.js";
import { scanLocalSkill } from "../skills/scan.js";
import { createInstall, disableInstall, listSkills, removeInstall, upsertSkillVersion, findVersion } from "../skills/store.js";
import {
  createPermissionGrant,
  listPermissionGrants,
  consumePermissionGrant,
  removePermissionGrant,
  createPermissionRequest,
  listPermissionRequests,
  updatePermissionRequestStatus,
  listPermissionPolicies,
} from "../permissions/store.js";
import { resolveEffectivePolicy } from "../permissions/resolve.js";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const cfg = loadConfig();
const host = resolveGatewayBind(cfg);
const port = resolveGatewayPort(cfg);
const token = resolveGatewayToken(cfg);

function setSecurityHeaders(res: http.ServerResponse) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' ws://127.0.0.1:" +
      port +
      " ws://localhost:" +
      port +
      "; frame-ancestors 'none'",
  );
}

function setCors(res: http.ServerResponse, req: http.IncomingMessage) {
  const origin = req.headers.origin;
  const allowed = [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
  if (origin && allowed.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization,Content-Type");
}

function unauthorized(res: http.ServerResponse, req: http.IncomingMessage) {
  setSecurityHeaders(res);
  setCors(res, req);
  res.writeHead(401, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "unauthorized" }));
}

function requireAuth(req: http.IncomingMessage, res: http.ServerResponse): boolean {
  if (!token) {
    unauthorized(res, req);
    return false;
  }
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) {
    unauthorized(res, req);
    return false;
  }
  const provided = auth.slice("Bearer ".length).trim();
  if (provided !== token) {
    unauthorized(res, req);
    return false;
  }
  return true;
}

function isLoopback(req: http.IncomingMessage): boolean {
  const addr = req.socket.remoteAddress ?? "";
  return addr === "127.0.0.1" || addr === "::1" || addr === "::ffff:127.0.0.1";
}

function isDevMode(): boolean {
  return process.env.NODE_ENV === "development" || process.env.DEV_MODE === "true";
}

const server = http.createServer(async (req, res) => {
  setSecurityHeaders(res);
  setCors(res, req);
  const reqPath = req.url?.split("?")[0] ?? "";
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }
  if (reqPath === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok" }));
    return;
  }

  if (req.url === "/status") {
    if (!requireAuth(req, res)) return;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", gateway: { host, port } }));
    return;
  }

  if (req.url === "/api/channels" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    if (!getChannel("telegram")) {
      upsertChannel({
        id: "telegram",
        kind: "telegram",
        displayName: "Telegram",
        status: "disconnected",
        lastSeenAt: null,
        lastError: null,
        config: { token: null },
      });
    }
    const channels = listChannels();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ channels }));
    return;
  }

  if (req.url === "/api/routes" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ routes: listRoutes() }));
    return;
  }

  if (req.url === "/api/routes" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const route = addRoute({
        channelId: payload.channelId,
        chatId: payload.chatId ?? null,
        threadId: payload.threadId ?? null,
        targetAgentId: payload.targetAgentId ?? "main",
        enabled: payload.enabled ?? true,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ route }));
    });
    return;
  }

  if (req.url?.startsWith("/api/routes/") && req.method === "PATCH") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const routeId = req.url?.split("/")[3];
      const route = routeId ? updateRoute(routeId, payload) : null;
      if (!route) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "route_not_found" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ route }));
    });
    return;
  }

  if (req.url === "/api/channels/inbox" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ inbox: listInbox() }));
    return;
  }

  if (reqPath === "/api/canvas" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const params = new URL(req.url ?? "/api/canvas", `http://${host}:${port}`).searchParams;
    const pinned = params.get("pinned") === "true";
    const limit = Math.min(Number.parseInt(params.get("limit") ?? "50", 10), 200);
    const cursor = Number.parseInt(params.get("cursor") ?? "0", 10);
    let docs = listCanvasDocs();
    if (pinned) docs = docs.filter((doc) => doc.pinned);
    const slice = docs.slice(cursor, cursor + limit);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ docs: slice, nextCursor: cursor + limit < docs.length ? String(cursor + limit) : null }));
    return;
  }

  if (req.url === "/api/canvas" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const doc = createCanvasDoc(payload.title ?? "Untitled", payload.source ?? { kind: "manual", id: "user" });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ doc }));
    });
    return;
  }

  if (req.url?.startsWith("/api/canvas/") && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const id = req.url.split("/")[3];
    const doc = id ? getCanvasDoc(id) : null;
    if (!doc) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "canvas_not_found" }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ doc }));
    return;
  }

  if (req.url?.startsWith("/api/canvas/") && req.method === "PUT") {
    if (!requireAuth(req, res)) return;
    const id = req.url.split("/")[3];
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const validation = validateCanvasDoc(payload);
      if (!validation.ok || !validation.doc) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "invalid_canvas", details: validation.errors }));
        return;
      }
      const doc = updateCanvasDoc(id, { ...validation.doc, id, updatedAt: new Date().toISOString() });
      if (!doc) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "canvas_not_found" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ doc }));
    });
    return;
  }

  if (reqPath?.startsWith("/api/canvas/") && reqPath?.endsWith("/pin") && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    const id = reqPath.split("/")[3];
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const pinned = Boolean(payload.pinned);
      const now = new Date().toISOString();
      const doc = updateCanvasDoc(id, { pinned, updatedAt: now });
      if (!doc) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "canvas_not_found" }));
        return;
      }
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: now,
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: pinned ? "canvas.pinned" : "canvas.unpinned",
        target: doc.id,
        correlationId: payload.correlationId ?? `trace:${crypto.randomUUID()}`,
        meta: { canvasId: doc.id },
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ doc }));
    });
    return;
  }

  if (req.url?.startsWith("/api/canvas/") && req.url?.endsWith("/export") && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    const id = req.url.split("/")[3];
    const doc = id ? getCanvasDoc(id) : null;
    if (!doc) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "canvas_not_found" }));
      return;
    }
    const safeTitle = sanitizeMarkdown(doc.title);
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${safeTitle}</title></head><body><h1>${safeTitle}</h1><p>Export placeholder.</p></body></html>`;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ html }));
    return;
  }

  if (req.url === "/api/canvas/render" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const correlationId = payload.correlationId ?? `trace:${crypto.randomUUID()}`;
      const validation = validateCanvasDoc(payload.doc ?? payload);
      if (!validation.ok || !validation.doc) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "invalid_canvas", details: validation.errors, correlationId }));
        return;
      }
      const now = new Date().toISOString();
      const doc = upsertCanvasDoc({ ...validation.doc, updatedAt: now });
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: now,
        actor: { kind: "agent", id: payload.actorId ?? "agent:main" },
        action: "canvas.rendered",
        target: doc.id,
        correlationId,
        meta: { sourceKind: doc.source.kind, sourceId: doc.source.id },
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ doc, correlationId }));
    });
    return;
  }

  if (req.url === "/api/channels/telegram/connect" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const now = new Date().toISOString();
      const channel = upsertChannel({
        id: "telegram",
        kind: "telegram",
        displayName: "Telegram",
        status: payload.token ? "connected" : "disconnected",
        lastSeenAt: now,
        lastError: null,
        config: { token: payload.token ?? null },
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ channel: { ...channel, config: undefined } }));
    });
    return;
  }

  if (req.url === "/api/channels/telegram/disconnect" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    const channel = updateChannel("telegram", { status: "disconnected", lastError: null, config: { token: null } });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ channel: channel ? { ...channel, config: undefined } : null }));
    return;
  }

  if (reqPath?.startsWith("/api/channels/") && reqPath?.endsWith("/retry") && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    if (!isLoopback(req)) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "loopback_only" }));
      return;
    }
    const channelId = reqPath.split("/")[3];
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const retry = canRetry(channelId);
      if (!retry.ok) {
        res.writeHead(429, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "retry_rate_limited", retryAfterMs: retry.retryAfterMs }));
        return;
      }
      const channel = getChannel(channelId);
      if (!channel) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "channel_not_found" }));
        return;
      }
      const now = new Date().toISOString();
      const hasToken = Boolean(channel.config?.token);
      const updated = updateChannel(channelId, {
        status: hasToken ? "connected" : "error",
        lastError: hasToken ? null : "Missing token",
        lastSeenAt: now,
      });
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: now,
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: "channels.retry",
        target: channelId,
        correlationId: payload.correlationId ?? `trace:${crypto.randomUUID()}`,
        meta: { status: updated?.status, error: updated?.lastError ? "retry_failed" : "ok" },
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ channel: updated ? { ...updated, config: undefined } : null }));
    });
    return;
  }

  if (req.url === "/api/channels/telegram/pair" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const sender = `chat:${payload.chatId}`;
      const request = ensurePairingRequest("telegram", sender);
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: "system" },
        action: "channels.pair_requested",
        target: `telegram:${sender}`,
        meta: { threadId: payload.threadId ?? null },
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ request }));
    });
    return;
  }

  if (req.url === "/api/channels/telegram/approve" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const request = approvePairingRequest("telegram", payload.code);
      if (!request) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "pairing_not_found" }));
        return;
      }
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: "channels.pair_approved",
        target: `telegram:${request.sender}`,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ request }));
    });
    return;
  }

  if (req.url === "/api/channels/telegram/mock-inbound" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    if (!isLoopback(req) || !isDevMode()) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "dev_only" }));
      return;
    }
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const correlationId = payload.correlationId ?? `trace:${crypto.randomUUID()}`;
      const sender = `chat:${payload.chatId}`;
      if (!isPairingApproved("telegram", sender)) {
        const request = ensurePairingRequest("telegram", sender);
        writeAuditEvent({
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          actor: { kind: "system", id: "system" },
          action: "channels.pair_requested",
          target: `telegram:${sender}`,
          correlationId,
          meta: { threadId: payload.threadId ?? null },
        });
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "pairing_required", request, correlationId }));
        return;
      }
      const envelope = {
        id: `msg:${crypto.randomUUID()}`,
        channelId: "telegram",
        chatId: String(payload.chatId),
        threadId: payload.threadId ?? null,
        from: payload.from ?? "telegram:user",
        text: payload.text ?? "",
        receivedAt: new Date().toISOString(),
        correlationId,
      };
      logMessage(envelope);
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: "system" },
        action: "channels.mock_inbound",
        target: `telegram:${sender}`,
        correlationId,
      });
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: "system" },
        action: "channels.message_received",
        target: `telegram:${sender}`,
        correlationId,
      });
      const route = matchRoute(envelope, listRoutes());
      let inboxItem = null;
      let canvasDoc = null;
      if (route) {
        inboxItem = createInboxItem({
          envelopeId: envelope.id,
          channelId: envelope.channelId,
          chatId: envelope.chatId,
          threadId: envelope.threadId ?? null,
          preview: envelope.text.slice(0, 140),
          receivedAt: envelope.receivedAt,
          assignedAgentId: route.targetAgentId,
          status: "assigned",
        });
        writeAuditEvent({
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          actor: { kind: "system", id: "system" },
          action: "routes.matched",
          target: `${route.channelId}:${route.chatId ?? "*"}`,
          correlationId,
          meta: { routeId: route.id, agentId: route.targetAgentId },
        });

        const taskBrief = {
          schemaVersion: 1,
          title: "Task Brief",
          pinned: false,
          source: { kind: "channel", id: `telegram:${sender}` },
          blocks: [
            {
              type: "notice",
              data: { variant: "info", title: "Summary", body: envelope.text.slice(0, 240) || "New inbound message." },
              meta: { id: "block:notice", order: 1, status: "new" },
            },
            {
              type: "checklist",
              data: {
                items: [
                  { id: "step-1", text: "Review message", checked: true },
                  { id: "step-2", text: "Draft response", checked: false },
                  { id: "step-3", text: "Confirm next steps", checked: false },
                ],
              },
              meta: { id: "block:checklist", order: 2, title: "Steps", actions: [] },
            },
            {
              type: "table",
              data: {
                columns: [
                  { key: "field", label: "Field" },
                  { key: "value", label: "Value" },
                ],
                rows: [
                  { id: "row-1", field: "Channel", value: "Telegram" },
                  { id: "row-2", field: "Chat", value: envelope.chatId },
                ],
              },
              meta: { id: "block:table", order: 3, title: "Key data", density: "compact" },
            },
          ],
        };
        const validation = validateCanvasDoc(taskBrief);
        if (validation.ok && validation.doc) {
          const now = new Date().toISOString();
          canvasDoc = upsertCanvasDoc({ ...validation.doc, updatedAt: now, createdAt: now });
          writeAuditEvent({
            id: crypto.randomUUID(),
            at: now,
            actor: { kind: "agent", id: route.targetAgentId ?? "agent:main" },
            action: "canvas.rendered",
            target: canvasDoc.id,
            correlationId,
            meta: { sourceKind: canvasDoc.source.kind, sourceId: canvasDoc.source.id },
          });
        }
      } else {
        inboxItem = createInboxItem({
          envelopeId: envelope.id,
          channelId: envelope.channelId,
          chatId: envelope.chatId,
          threadId: envelope.threadId ?? null,
          preview: envelope.text.slice(0, 140),
          receivedAt: envelope.receivedAt,
          assignedAgentId: null,
          status: "unassigned",
        });
        writeAuditEvent({
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          actor: { kind: "system", id: "system" },
          action: "routes.unmatched",
          target: `telegram:${sender}`,
          correlationId,
        });
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ envelope, routeMatched: Boolean(route), inboxItem, correlationId, canvasDoc }));
    });
    return;
  }

  if (req.url === "/api/skills" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const data = listSkills();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
    return;
  }

  if (req.url === "/api/permissions" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const grants = listPermissionGrants();
    const requests = listPermissionRequests();
    const policies = listPermissionPolicies();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ grants, requests, policies }));
    return;
  }

  if (reqPath === "/api/mission-control" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const channels = listChannels();
    const pairing = listPairingRequests();
    const permissions = listPermissionRequests();
    const recent = getRecentAuditEvents(10);
    const pendingPairing = pairing.filter((item) => !item.approved && new Date(item.expiresAt).getTime() > Date.now());
    const pendingPermissions = permissions.filter((item) => item.status === "pending");
    const failures = channels.filter((item) => item.status === "error" || item.lastError);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        system: {
          gateway: { status: "online", host, port, bind: host },
          lastEventAt: recent[0]?.at ?? null,
          channelsConnected: channels.filter((item) => item.status === "connected").length,
          pendingApprovals: pendingPairing.length + pendingPermissions.length,
        },
        channels,
        approvals: { pairing: pendingPairing, permissions: pendingPermissions },
        recentEvents: recent,
        failures,
      }),
    );
    return;
  }

  if (req.url === "/api/permissions/requests" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const requests = listPermissionRequests();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ requests }));
    return;
  }

  if (req.url === "/api/permissions/request" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const correlationId = payload.correlationId ?? `trace:${crypto.randomUUID()}`;
      const request = createPermissionRequest({
        subject: payload.subject,
        scopes: payload.scopes ?? [],
        action: payload.action ?? "unknown",
        rationale: payload.rationale ?? "",
        correlationId,
      });
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: "system" },
        action: "permissions.requested",
        target: payload.subject?.kind === "skill" ? `${payload.subject.skillId}@${payload.subject.version}` : payload.subject?.kind,
        correlationId,
        meta: { action: payload.action },
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ request, correlationId }));
    });
    return;
  }

  if (req.url === "/api/permissions/decide" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const correlationId = payload.correlationId ?? `trace:${crypto.randomUUID()}`;
      const grant = createPermissionGrant({
        subject: payload.subject,
        decision: payload.decision,
        scopes: payload.scopes ?? [],
        expiresAt: payload.expiresAt ?? null,
        allowOnce: payload.decision === "allow_once",
      });
      if (payload.requestId) {
        updatePermissionRequestStatus(payload.requestId, payload.decision === "deny" ? "denied" : "allowed");
      }
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: payload.decision === "deny" ? "permissions.deny" : "permissions.grant",
        target: payload.subject?.kind === "skill" ? `${payload.subject.skillId}@${payload.subject.version}` : payload.subject?.kind,
        correlationId,
        meta: { decision: payload.decision },
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ grant, correlationId }));
    });
    return;
  }

  if (req.url === "/api/skills/scan" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const correlationId = payload.correlationId ?? `trace:${crypto.randomUUID()}`;
      if (payload.sourceType !== "local") {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "unsupported_source", correlationId }));
        return;
      }
      try {
        const scan = scanLocalSkill(payload.sourceRef, payload.version ?? "0.0.0");
        upsertSkillVersion(
          {
            id: scan.skillId,
            name: scan.manifest.name,
            description: scan.manifest.description,
            author: payload.author,
            versions: [],
            latestVersion: scan.version,
            sourceType: payload.sourceType,
            sourceRef: payload.sourceRef,
          },
          {
            skillId: scan.skillId,
            version: scan.version,
            manifest: scan.manifest,
            contentHash: scan.contentHash,
            signatureStatus: scan.signatureStatus,
            scan: scan.scan,
          },
        );
        const request = createPermissionRequest({
          subject: { kind: "skill", skillId: scan.skillId, version: scan.version },
          scopes: scan.manifest.scopes ?? [],
          action: "Install skill",
          rationale: "Install skill",
          correlationId,
        });
        writeAuditEvent({
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          actor: { kind: "system", id: "system" },
          action: "skills.scan",
          target: `${scan.skillId}@${scan.version}`,
          correlationId,
          meta: {
            sourceType: payload.sourceType,
            sourceRef: payload.sourceRef,
            signatureStatus: scan.signatureStatus,
            riskLevel: scan.scan.risk.level,
          },
        });
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ scan, request, correlationId }));
      } catch (err: any) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: err?.message ?? "scan_failed", correlationId }));
      }
    });
    return;
  }

  if (req.url === "/api/skills/install" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const correlationId = payload.correlationId ?? `trace:${crypto.randomUUID()}`;
      const version = findVersion(payload.skillId, payload.version);
      if (!version) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "version_not_found", correlationId }));
        return;
      }
      const grant = consumePermissionGrant(payload.permissionGrantId);
      if (!grant) {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "permission_required", correlationId }));
        return;
      }
      const install = createInstall({
        skillId: payload.skillId,
        version: payload.version,
        sandbox: payload.sandbox ?? "strict",
        contentHash: version.contentHash,
        provenance: {
          sourceType: payload.sourceType ?? "local",
          sourceRef: payload.sourceRef ?? "",
          contentHash: version.contentHash,
          signatureStatus: version.signatureStatus,
        },
        permissionGrantId: grant.id,
      });
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: "skills.install",
        target: `${payload.skillId}@${payload.version}`,
        correlationId,
        meta: { sandbox: install.sandbox, signatureStatus: install.provenance.signatureStatus },
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ install, correlationId }));
    });
    return;
  }

  if (req.url?.startsWith("/api/skills/") && req.url?.endsWith("/disable") && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const correlationId = payload.correlationId ?? `trace:${crypto.randomUUID()}`;
      const installId = req.url?.split("/")[3];
      const install = installId ? disableInstall(installId) : null;
      if (!install) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "install_not_found", correlationId }));
        return;
      }
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: "skills.disable",
        target: `${install.skillId}@${install.version}`,
        correlationId,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ install, correlationId }));
    });
    return;
  }

  if (req.url?.startsWith("/api/skills/") && req.method === "DELETE") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const correlationId = payload.correlationId ?? `trace:${crypto.randomUUID()}`;
      const installId = req.url?.split("/")[3];
      const install = installId ? removeInstall(installId) : null;
      if (!install) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "install_not_found", correlationId }));
        return;
      }
      removePermissionGrant(install.permissionGrantId);
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: "skills.remove",
        target: `${install.skillId}@${install.version}`,
        correlationId,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ install, correlationId }));
    });
    return;
  }

  if (req.url === "/audit/recent" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const events = getRecentAuditEvents(50);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ events }));
    return;
  }

  if (req.url?.startsWith("/api/audit/trace") && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const params = new URL(req.url, `http://${host}:${port}`).searchParams;
    const correlationId = params.get("correlationId") ?? "";
    const events = correlationId ? getTraceEvents(correlationId) : [];
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ events }));
    return;
  }

  if (req.url?.startsWith("/api/audit") && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const params = new URL(req.url, `http://${host}:${port}`).searchParams;
    const data = queryAuditEvents({
      q: params.get("q") ?? undefined,
      actorKind: params.get("actorKind") ?? undefined,
      actorId: params.get("actorId") ?? undefined,
      actionPrefix: params.get("actionPrefix") ?? undefined,
      target: params.get("target") ?? undefined,
      riskLevel: params.get("riskLevel") ?? undefined,
      from: params.get("from") ?? undefined,
      to: params.get("to") ?? undefined,
      cursor: params.get("cursor") ?? undefined,
      limit: params.get("limit") ? Number.parseInt(params.get("limit") || "", 10) : undefined,
      groupByTrace: params.get("groupByTrace") === "true",
    });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
    return;
  }

  if (req.url === "/pairing/list" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ requests: listPairingRequests() }));
    return;
  }

  if (req.url === "/pairing/request" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const request = createPairingRequest(payload.channel, payload.sender);
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: "system" },
        action: "pairing.requested",
        target: `${payload.channel}:${payload.sender}`,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ request }));
    });
    return;
  }

  if (req.url === "/pairing/approve" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const request = approvePairingRequest(payload.channel, payload.code);
      if (!request) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "pairing_not_found" }));
        return;
      }
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: "system" },
        action: "pairing.approved",
        target: `${request.channel}:${request.sender}`,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ request }));
    });
    return;
  }

  if (reqPath === "/" || reqPath === "/index.html") {
    const filePath = path.join(process.cwd(), "ui", "public", "index.html");
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (reqPath === "/canvas" || reqPath === "/canvas.html" || reqPath?.startsWith("/canvas/")) {
    const filePath = path.join(process.cwd(), "ui", "public", "canvas.html");
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (reqPath === "/approvals" || reqPath === "/approvals.html") {
    const filePath = path.join(process.cwd(), "ui", "public", "approvals.html");
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (reqPath === "/app.js") {
    const filePath = path.join(process.cwd(), "ui", "public", "app.js");
    res.writeHead(200, { "Content-Type": "application/javascript" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (reqPath === "/canvas.js") {
    const filePath = path.join(process.cwd(), "ui", "public", "canvas.js");
    res.writeHead(200, { "Content-Type": "application/javascript" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (reqPath === "/approvals.js") {
    const filePath = path.join(process.cwd(), "ui", "public", "approvals.js");
    res.writeHead(200, { "Content-Type": "application/javascript" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (reqPath === "/app.css") {
    const filePath = path.join(process.cwd(), "ui", "public", "app.css");
    res.writeHead(200, { "Content-Type": "text/css" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (reqPath === "/canvas.css") {
    const filePath = path.join(process.cwd(), "ui", "public", "canvas.css");
    res.writeHead(200, { "Content-Type": "text/css" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "not_found" }));
});

const wss = new WebSocketServer({ server });
wss.on("connection", (socket, req) => {
  if (!token) {
    socket.close(1008, "auth_required");
    return;
  }
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ") || auth.slice("Bearer ".length).trim() !== token) {
    socket.close(1008, "unauthorized");
    return;
  }
  socket.send(JSON.stringify({ type: "gateway.ready" }));
});

server.listen(port, host, () => {
  console.log(`[gateway] listening on http://${host}:${port}`);
});
