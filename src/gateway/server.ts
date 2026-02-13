import http from "node:http";
import { WebSocketServer } from "ws";
import { loadConfig, resolveGatewayBind, resolveGatewayPort, resolveGatewayToken } from "../config/config.js";
import { approvePairingRequest, createPairingRequest, listPairingRequests } from "../pairing/store.js";
import { getRecentAuditEvents, writeAuditEvent } from "../audit/audit-log.js";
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

  if (req.url === "/audit/recent" && req.method === "GET") {
    if (!requireAuth(req, res)) return;
    const events = getRecentAuditEvents(50);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ events }));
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
        actor: "system",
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
        actor: "system",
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
