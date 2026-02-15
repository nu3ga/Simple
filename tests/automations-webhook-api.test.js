import test from "node:test";
import assert from "node:assert";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { queryAuditEvents } from "../src/audit/audit-log.js";

const port = 21000 + Math.floor(Math.random() * 10000);
const token = "auto-token";
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "openclaw-auto-"));
process.env.OPENCLAW_STATE_DIR = stateDir;
let proc;

async function waitForHealth() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("gateway_not_ready");
}

async function api(pathname, options = {}) {
  return fetch(`http://127.0.0.1:${port}${pathname}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
}

test.before(async () => {
  proc = spawn("node", ["--import", "tsx", "src/gateway/server.ts"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      OPENCLAW_GATEWAY_PORT: String(port),
      OPENCLAW_GATEWAY_TOKEN: token,
      OPENCLAW_STATE_DIR: stateDir,
      DEV_MODE: "true",
      NODE_ENV: "development",
    },
    stdio: "ignore",
  });
  await waitForHealth();
});

test.after(async () => {
  proc?.kill();
});

test("webhook trigger respects idempotency", async () => {
  const createRes = await api("/api/automations", {
    method: "POST",
    body: JSON.stringify({
      name: "Webhook demo",
      enabled: true,
      trigger: { kind: "webhook", path: "/hooks/automations/demo", secretRef: "secret:token", rateLimit: "10/min" },
      actionPlan: { summary: "", steps: [], requestedScopes: [] },
      approvalPolicy: "never_ask",
    }),
  });
  assert.equal(createRes.status, 200);

  const hookRes = await fetch(`http://127.0.0.1:${port}/hooks/automations/demo`, {
    method: "POST",
    headers: { "x-openclaw-token": "token", "Idempotency-Key": "abc" },
  });
  assert.equal(hookRes.status, 200);
  const payload = await hookRes.json();

  const replay = await fetch(`http://127.0.0.1:${port}/hooks/automations/demo`, {
    method: "POST",
    headers: { "x-openclaw-token": "token", "Idempotency-Key": "abc" },
  });
  assert.equal(replay.status, 200);
  const replayPayload = await replay.json();
  assert.equal(replayPayload.runId, payload.runId);

  const events = queryAuditEvents({ actionPrefix: "automations.run_", limit: 20 }).events;
  assert.ok(events.some((evt) => evt.meta?.idempotent_replay));
});

test("alias endpoints route to same dispatcher with idempotency and approval", async () => {
  const createRes = await api("/api/automations", {
    method: "POST",
    body: JSON.stringify({
      name: "Alias webhook demo",
      enabled: true,
      trigger: { kind: "webhook", path: "/hooks/automations/alias-demo", secretRef: "secret:aliastoken", rateLimit: "10/min" },
      actionPlan: { summary: "", steps: ["run"], requestedScopes: ["exec.run"] },
      approvalPolicy: "always_ask",
    }),
  });
  assert.equal(createRes.status, 200);
  const created = await createRes.json();

  const blocked = await fetch(`http://127.0.0.1:${port}/hooks/wake`, {
    method: "POST",
    headers: { "x-openclaw-token": "aliastoken", "Content-Type": "application/json" },
    body: JSON.stringify({ automationId: created.automation.id }),
  });
  assert.equal(blocked.status, 403);

  const approvals = await api("/api/approvals");
  const approvalPayload = await approvals.json();
  const pending = approvalPayload.approvals.find((a) => a.subject?.automationId === created.automation.id && a.status === "pending");
  assert.ok(pending);

  const decide = await api(`/api/approvals/${pending.id}/decide`, {
    method: "POST",
    body: JSON.stringify({ decision: "approved" }),
  });
  assert.equal(decide.status, 200);

  const first = await fetch(`http://127.0.0.1:${port}/hooks/agent`, {
    method: "POST",
    headers: { "x-openclaw-token": "aliastoken", "Idempotency-Key": "alias-1", "Content-Type": "application/json" },
    body: JSON.stringify({ automationId: created.automation.id }),
  });
  assert.equal(first.status, 200);

  const replay = await fetch(`http://127.0.0.1:${port}/hooks/agent`, {
    method: "POST",
    headers: { "x-openclaw-token": "aliastoken", "Idempotency-Key": "alias-1", "Content-Type": "application/json" },
    body: JSON.stringify({ automationId: created.automation.id }),
  });
  assert.equal(replay.status, 200);

  const runsRes = await api(`/api/automations/${created.automation.id}/runs`);
  const runsPayload = await runsRes.json();
  assert.equal(runsPayload.runs.length, 1);

  const aliasAudit = queryAuditEvents({ actionPrefix: "automations.webhook_alias_", limit: 20 }).events;
  assert.ok(aliasAudit.some((evt) => evt.action === "automations.webhook_alias_invoked"));
});
