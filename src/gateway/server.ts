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
import { createTask, listTasks, updateTask } from "../tasks/store.js";
import {
  createAutomation,
  getAutomation,
  listAutomations,
  updateAutomation,
  listRuns,
  createRun,
  updateRun,
  recordIdempotency,
  findIdempotency,
  pruneIdempotency,
  getRun,
  findAutomationByWebhookPath,
} from "../automations/store.js";
import { evaluateApprovalPolicy } from "../automations/policy.js";
import { computeNextRunAt, rehydrateSchedules, startScheduler } from "../automations/scheduler.js";
import { createApproval, decideApproval, listApprovals } from "../approvals/store.js";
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

const webhookRateState = new Map<string, { windowStart: number; count: number }>();

function parseRateLimit(rateLimit: string | null | undefined) {
  if (!rateLimit) return null;
  const [countRaw, windowRaw] = rateLimit.split("/");
  const count = Number(countRaw);
  if (!count || !windowRaw) return null;
  const window = windowRaw.trim();
  if (window === "min" || window === "minute") return { count, windowMs: 60_000 };
  if (window === "hour") return { count, windowMs: 3_600_000 };
  if (window.endsWith("s")) return { count, windowMs: Number(window.replace("s", "")) * 1000 };
  if (window.endsWith("m")) return { count, windowMs: Number(window.replace("m", "")) * 60_000 };
  return null;
}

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

function buildDryRunDiff(automation: any) {
  const now = new Date().toISOString();
  const before = {
    automationId: automation.id,
    enabled: automation.enabled,
    trigger: automation.trigger,
    approvalPolicy: automation.approvalPolicy,
    lastRunAt: automation.lastRunAt ?? null,
    nextRunAt: automation.nextRunAt ?? null,
  };
  const after = {
    ...before,
    simulationAt: now,
    simulatedStatus: "succeeded",
    executionMode: "dry_run",
    nextRunAt: automation.trigger?.kind === "schedule" ? computeNextRunAt(automation.trigger, new Date(now)) : null,
  };
  return { before: JSON.stringify(before, null, 2), after: JSON.stringify(after, null, 2) };
}

function getWebhookToken(req: http.IncomingMessage) {
  if (req.headers.authorization?.startsWith("Bearer ")) {
    return req.headers.authorization.slice("Bearer ".length);
  }
  return req.headers["x-openclaw-token"]?.toString();
}

function webhookSecret(trigger: { secretRef?: string }) {
  const secretRef = trigger.secretRef ?? "";
  return secretRef.startsWith("secret:") ? secretRef.replace("secret:", "") : secretRef;
}

function resolveAliasAutomation(reqPath: string, body: any, req: http.IncomingMessage): { automation: any | null; strategy: string } {
  const params = new URL(req.url ?? reqPath, `http://${host}:${port}`).searchParams;
  const automationId = body?.automationId ?? body?.id ?? params.get("automationId") ?? params.get("id");
  if (typeof automationId === "string" && automationId.trim()) {
    return { automation: getAutomation(automationId.trim()), strategy: "automationId" };
  }

  const webhookPath = body?.webhookPath ?? body?.path ?? params.get("webhookPath") ?? params.get("path");
  if (typeof webhookPath === "string" && webhookPath.trim()) {
    return { automation: findAutomationByWebhookPath(webhookPath.trim()), strategy: "webhookPath" };
  }

  return { automation: null, strategy: "none" };
}

function dispatchWebhookRun(args: {
  req: http.IncomingMessage;
  res: http.ServerResponse;
  automation: any;
  endpoint: string;
  aliasUsed: boolean;
}) {
  const { req, res, automation, endpoint, aliasUsed } = args;
  const secret = webhookSecret(automation.trigger);
  const provided = getWebhookToken(req);
  if (!secret || provided !== secret) {
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "unauthorized" }));
    return;
  }

  const rate = parseRateLimit(automation.trigger.rateLimit);
  if (rate) {
    const nowMs = Date.now();
    const state = webhookRateState.get(automation.id) ?? { windowStart: nowMs, count: 0 };
    if (nowMs - state.windowStart > rate.windowMs) {
      state.windowStart = nowMs;
      state.count = 0;
    }
    state.count += 1;
    webhookRateState.set(automation.id, state);
    if (state.count > rate.count) {
      res.writeHead(429, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "rate_limited" }));
      return;
    }
  }

  const idemKey = req.headers["idempotency-key"]?.toString() || new URL(req.url ?? "", `http://${host}:${port}`).searchParams.get("idempotencyKey");
  pruneIdempotency(new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  if (idemKey) {
    const existing = findIdempotency(automation.id, idemKey);
    if (existing) {
      const run = getRun(existing.runId);
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: "system" },
        action: "automations.run_succeeded",
        target: automation.id,
        correlationId: existing.correlationId,
        meta: { idempotent_replay: true, aliasUsed, endpoint },
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ runId: existing.runId, status: run?.status ?? "unknown", correlationId: existing.correlationId }));
      return;
    }
  }

  const correlationId = `trace:${crypto.randomUUID()}`;
  const policy = evaluateApprovalPolicy(automation.approvalPolicy, automation.actionPlan.requestedScopes || []);
  const approvals = listApprovals().filter((item) => item.subject?.automationId === automation.id);
  const approved = approvals.some((item) => item.status === "approved");
  if (policy.requiresApproval && !approved) {
    if (!approvals.some((item) => item.status === "pending")) {
      createApproval({
        kind: "automation",
        subject: { automationId: automation.id },
        requestedScopes: automation.actionPlan.requestedScopes || [],
        policy: automation.approvalPolicy,
      });
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: "system" },
        action: "approvals.requested",
        target: automation.id,
        correlationId,
        meta: { reason: policy.reason, aliasUsed, endpoint },
      });
    }
    res.writeHead(403, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "approval_required", correlationId }));
    return;
  }

  const runId = `run:${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  createRun({
    id: runId,
    automationId: automation.id,
    status: "running",
    startedAt: now,
    correlationId,
    executionMode: "live",
    idempotencyKey: idemKey ?? null,
  });
  if (idemKey) recordIdempotency(automation.id, idemKey, runId, correlationId);
  writeAuditEvent({
    id: crypto.randomUUID(),
    at: now,
    actor: { kind: "system", id: "system" },
    action: "automations.run_started",
    target: automation.id,
    correlationId,
    meta: { aliasUsed, endpoint },
  });
  updateRun(runId, { status: "succeeded", finishedAt: new Date().toISOString(), summary: "Webhook run completed" });
  writeAuditEvent({
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    actor: { kind: "system", id: "system" },
    action: "automations.run_succeeded",
    target: automation.id,
    correlationId,
    meta: { aliasUsed, endpoint },
  });
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ runId, correlationId }));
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

      const task = createTask({
        title: envelope.text.slice(0, 120) || "New inbound message",
        description: envelope.text,
        status: "inbox",
        priority: "medium",
        labels: ["telegram"],
        source: { kind: "channel", id: `telegram:${sender}` },
        correlationIds: [correlationId],
      });
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: "system" },
        action: "tasks.created",
        target: task.id,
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
      res.end(JSON.stringify({ envelope, routeMatched: Boolean(route), inboxItem, correlationId, canvasDoc, task }));
    });
    return;
  }

  if (reqPath === "/api/tasks" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ tasks: listTasks() }));
    return;
  }

  if (reqPath === "/api/tasks" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const task = createTask(payload);
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: payload.actorId ?? "system" },
        action: "tasks.created",
        target: task.id,
        correlationId: payload.correlationId,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ task }));
    });
    return;
  }

  if (reqPath?.startsWith("/api/tasks/") && reqPath?.endsWith("/move") && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    const id = reqPath.split("/")[3];
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const task = updateTask(id, { status: payload.status });
      if (!task) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "task_not_found" }));
        return;
      }
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: "tasks.moved",
        target: task.id,
        correlationId: payload.correlationId,
        meta: { status: task.status },
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ task }));
    });
    return;
  }

  if (reqPath?.startsWith("/api/tasks/") && req.method === "PUT") {
    if (!requireAuth(req, res)) return;
    const id = reqPath.split("/")[3];
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const task = updateTask(id, payload);
      if (!task) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "task_not_found" }));
        return;
      }
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: "tasks.updated",
        target: task.id,
        correlationId: payload.correlationId,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ task }));
    });
    return;
  }

  if (reqPath === "/api/skills" && req.method === "GET") {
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
    const approvals = listApprovals();
    const recent = getRecentAuditEvents(10);
    const pendingPairing = pairing.filter((item) => !item.approved && new Date(item.expiresAt).getTime() > Date.now());
    const pendingPermissions = permissions.filter((item) => item.status === "pending");
    const pendingAutomations = approvals.filter((item) => item.status === "pending");
    const failures = channels.filter((item) => item.status === "error" || item.lastError);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        system: {
          gateway: { status: "online", host, port, bind: host },
          lastEventAt: recent[0]?.at ?? null,
          channelsConnected: channels.filter((item) => item.status === "connected").length,
          pendingApprovals: pendingPairing.length + pendingPermissions.length + pendingAutomations.length,
        },
        channels,
        approvals: { pairing: pendingPairing, permissions: pendingPermissions, automations: pendingAutomations },
        recentEvents: recent,
        failures,
      }),
    );
    return;
  }

  if (reqPath === "/api/automations" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ automations: listAutomations() }));
    return;
  }

  if (reqPath === "/api/automations" && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const trigger = payload.trigger?.kind === "every"
        ? {
            ...payload.trigger,
            anchorAt: payload.trigger.anchorAt ?? new Date().toISOString(),
          }
        : payload.trigger;
      const automation = createAutomation({
        name: payload.name,
        enabled: Boolean(payload.enabled ?? false),
        trigger,
        actionPlan: payload.actionPlan ?? { summary: "", steps: [], requestedScopes: [] },
        approvalPolicy: payload.approvalPolicy ?? "always_ask",
      });
      const nextRunAt = computeNextRunAt(automation.trigger);
      updateAutomation(automation.id, { nextRunAt });
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: "automations.created",
        target: automation.id,
      });

      const policy = evaluateApprovalPolicy(automation.approvalPolicy, automation.actionPlan.requestedScopes || []);
      if (policy.requiresApproval) {
        updateAutomation(automation.id, { enabled: false, lastError: policy.reason });
        createApproval({
          kind: "automation",
          subject: { automationId: automation.id },
          requestedScopes: automation.actionPlan.requestedScopes || [],
          policy: automation.approvalPolicy,
        });
        writeAuditEvent({
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          actor: { kind: "system", id: "system" },
          action: "approvals.requested",
          target: automation.id,
          meta: { reason: policy.reason },
        });
      }

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ automation: getAutomation(automation.id) }));
    });
    return;
  }

  if (reqPath?.startsWith("/api/automations/") && reqPath?.endsWith("/runs") && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const id = reqPath.split("/")[3];
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ runs: listRuns(id) }));
    return;
  }

  if (reqPath?.startsWith("/api/automations/") && reqPath?.endsWith("/run") && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    const id = reqPath.split("/")[3];
    const automation = getAutomation(id);
    if (!automation) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "automation_not_found" }));
      return;
    }
    const correlationId = `trace:${crypto.randomUUID()}`;
    const runId = `run:${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    createRun({
      id: runId,
      automationId: automation.id,
      status: "running",
      startedAt: now,
      correlationId,
      executionMode: "live",
    });
    writeAuditEvent({
      id: crypto.randomUUID(),
      at: now,
      actor: { kind: "system", id: "system" },
      action: "automations.run_started",
      target: automation.id,
      correlationId,
    });
    updateRun(runId, { status: "succeeded", finishedAt: new Date().toISOString(), summary: "Run completed" });
    writeAuditEvent({
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      actor: { kind: "system", id: "system" },
      action: "automations.run_succeeded",
      target: automation.id,
      correlationId,
      meta: { executionMode: "live" },
    });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ runId, correlationId }));
    return;
  }

  if (reqPath?.startsWith("/api/automations/") && reqPath?.endsWith("/dry-run") && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    const id = reqPath.split("/")[3];
    const automation = getAutomation(id);
    if (!automation) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "automation_not_found" }));
      return;
    }

    const correlationId = `trace:${crypto.randomUUID()}`;
    const runId = `run:${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    createRun({
      id: runId,
      automationId: automation.id,
      status: "running",
      startedAt: now,
      correlationId,
      executionMode: "dry_run",
    });
    writeAuditEvent({
      id: crypto.randomUUID(),
      at: now,
      actor: { kind: "system", id: "system" },
      action: "automations.run_started",
      target: automation.id,
      correlationId,
      meta: { executionMode: "dry_run" },
    });

    const diff = buildDryRunDiff(automation);
    const preview = {
      schemaVersion: 1,
      title: `Dry-run preview • ${automation.name}`,
      pinned: true,
      source: { kind: "automation", id: automation.id },
      blocks: [
        {
          type: "notice",
          data: {
            variant: "info",
            title: "Simulation only",
            body: "No side effects were executed. This preview shows a sandboxed diff of expected state updates.",
          },
          meta: { id: `block:${crypto.randomUUID()}`, order: 1, title: "Safety" },
        },
        {
          type: "diff",
          data: diff,
          meta: { id: `block:${crypto.randomUUID()}`, order: 2, title: "State diff", language: "json" },
        },
      ],
    };
    const validation = validateCanvasDoc(preview);
    const canvasDoc = validation.ok && validation.doc ? upsertCanvasDoc(validation.doc) : null;

    updateRun(runId, {
      status: "succeeded",
      finishedAt: new Date().toISOString(),
      summary: "Dry-run simulation completed",
    });
    writeAuditEvent({
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      actor: { kind: "system", id: "system" },
      action: "automations.run_succeeded",
      target: automation.id,
      correlationId,
      meta: { executionMode: "dry_run", canvasId: canvasDoc?.id ?? null },
    });

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ runId, correlationId, canvasId: canvasDoc?.id ?? null }));
    return;
  }

  if (reqPath?.startsWith("/api/automations/") && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const id = reqPath.split("/")[3];
    const automation = getAutomation(id);
    if (!automation) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "automation_not_found" }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ automation }));
    return;
  }

  if (reqPath?.startsWith("/api/automations/") && req.method === "PUT") {
    if (!requireAuth(req, res)) return;
    const id = reqPath.split("/")[3];
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      if (payload.trigger?.kind === "every" && !payload.trigger.anchorAt) {
        payload.trigger.anchorAt = new Date().toISOString();
      }
      const automation = updateAutomation(id, payload);
      if (!automation) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "automation_not_found" }));
        return;
      }
      if (automation.trigger.kind !== "webhook") {
        updateAutomation(id, { nextRunAt: computeNextRunAt(automation.trigger) });
      }
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: automation.enabled ? "automations.enabled" : "automations.disabled",
        target: automation.id,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ automation: getAutomation(id) }));
    });
    return;
  }

  if (reqPath === "/api/approvals" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ approvals: listApprovals() }));
    return;
  }

  if (reqPath?.startsWith("/api/approvals/") && reqPath?.endsWith("/decide") && req.method === "POST") {
    if (!requireAuth(req, res)) return;
    const id = reqPath.split("/")[3];
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const payload = JSON.parse(body || "{}");
      const approval = decideApproval(id, payload.decision);
      if (!approval) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "approval_not_found" }));
        return;
      }
      if (approval.kind === "automation" && typeof approval.subject?.automationId === "string" && payload.decision === "approved") {
        updateAutomation(approval.subject.automationId, { enabled: true, lastError: null });
      }
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "user", id: payload.actorId ?? "user:local" },
        action: "approvals.decided",
        target: approval.id,
        meta: { decision: payload.decision },
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ approval }));
    });
    return;
  }

  if ((reqPath === "/hooks/wake" || reqPath === "/hooks/agent") && req.method === "POST") {
    if (!isLoopback(req)) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "loopback_only" }));
      return;
    }
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      let payload: any = {};
      try {
        payload = JSON.parse(body || "{}");
      } catch {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "invalid_json" }));
        return;
      }
      const resolved = resolveAliasAutomation(reqPath, payload, req);
      const correlationId = `trace:${crypto.randomUUID()}`;
      if (!resolved.automation || resolved.automation.trigger?.kind !== "webhook") {
        writeAuditEvent({
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          actor: { kind: "system", id: "system" },
          action: "automations.webhook_alias_unresolved",
          target: reqPath,
          correlationId,
          meta: { endpoint: reqPath, strategy: resolved.strategy },
        });
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "automation_not_found", correlationId }));
        return;
      }
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: "system" },
        action: "automations.webhook_alias_invoked",
        target: resolved.automation.id,
        correlationId,
        meta: { endpoint: reqPath, strategy: resolved.strategy, aliasUsed: true },
      });
      dispatchWebhookRun({ req, res, automation: resolved.automation, endpoint: reqPath, aliasUsed: true });
    });
    return;
  }

  if (reqPath?.startsWith("/hooks/") && req.method === "POST") {
    if (!isLoopback(req)) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "loopback_only" }));
      return;
    }
    const automation = findAutomationByWebhookPath(reqPath);
    if (!automation || automation.trigger.kind !== "webhook") {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "automation_not_found" }));
      return;
    }
    dispatchWebhookRun({ req, res, automation, endpoint: reqPath, aliasUsed: false });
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

  if (reqPath === "/tasks" || reqPath === "/tasks.html") {
    const filePath = path.join(process.cwd(), "ui", "public", "tasks.html");
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (reqPath === "/automations" || reqPath === "/automations.html") {
    const filePath = path.join(process.cwd(), "ui", "public", "automations.html");
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (reqPath === "/automations/new" || reqPath === "/automations-new.html") {
    const filePath = path.join(process.cwd(), "ui", "public", "automations-new.html");
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (reqPath?.startsWith("/automations/") && reqPath !== "/automations/new") {
    const filePath = path.join(process.cwd(), "ui", "public", "automations-detail.html");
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

  if (reqPath === "/tasks.js") {
    const filePath = path.join(process.cwd(), "ui", "public", "tasks.js");
    res.writeHead(200, { "Content-Type": "application/javascript" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (reqPath === "/automations.js") {
    const filePath = path.join(process.cwd(), "ui", "public", "automations.js");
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

rehydrateSchedules();
startScheduler();

server.listen(port, host, () => {
  console.log(`[gateway] listening on http://${host}:${port}`);
});
