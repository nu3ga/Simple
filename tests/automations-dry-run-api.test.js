import test from "node:test";
import assert from "node:assert";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const port = 22000 + Math.floor(Math.random() * 10000);
const token = "dry-run-token";
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "openclaw-dry-run-"));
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

test("dry-run returns sandbox preview canvas and marks run as dry_run", async () => {
  const createRes = await api("/api/automations", {
    method: "POST",
    body: JSON.stringify({
      name: "Dry-run demo",
      enabled: true,
      trigger: { kind: "schedule", cron: "*/5 * * * *", timezone: "UTC" },
      actionPlan: { summary: "sync", steps: ["step 1"], requestedScopes: [] },
      approvalPolicy: "never_ask",
    }),
  });
  assert.equal(createRes.status, 200);
  const created = await createRes.json();

  const dryRun = await api(`/api/automations/${created.automation.id}/dry-run`, { method: "POST" });
  assert.equal(dryRun.status, 200);
  const payload = await dryRun.json();
  assert.ok(payload.runId);
  assert.ok(payload.canvasId);

  const runsRes = await api(`/api/automations/${created.automation.id}/runs`);
  const runs = await runsRes.json();
  assert.equal(runs.runs[0].executionMode, "dry_run");

  const canvasRes = await api(`/api/canvas/${payload.canvasId}`);
  assert.equal(canvasRes.status, 200);
  const canvas = await canvasRes.json();
  assert.ok(canvas.doc.blocks.some((block) => block.type === "diff"));
});
