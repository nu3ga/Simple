import http from "node:http";
import { WebSocketServer } from "ws";
import { loadConfig, resolveGatewayBind, resolveGatewayPort, resolveGatewayToken } from "../config/config.js";
import { approvePairingRequest, createPairingRequest, listPairingRequests } from "../pairing/store.js";
import { getRecentAuditEvents, writeAuditEvent, queryAuditEvents, getTraceEvents } from "../audit/audit-log.js";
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

const server = http.createServer(async (req, res) => {
  setSecurityHeaders(res);
  setCors(res, req);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.url === "/health") {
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

  if (req.url === "/" || req.url === "/index.html") {
    const filePath = path.join(process.cwd(), "ui", "public", "index.html");
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (req.url === "/app.js") {
    const filePath = path.join(process.cwd(), "ui", "public", "app.js");
    res.writeHead(200, { "Content-Type": "application/javascript" });
    res.end(fs.readFileSync(filePath, "utf8"));
    return;
  }

  if (req.url === "/app.css") {
    const filePath = path.join(process.cwd(), "ui", "public", "app.css");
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
