import test from "node:test";
import assert from "node:assert";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const port = 24000 + Math.floor(Math.random() * 2000);
const token = "restart-token";
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "openclaw-restart-"));

async function waitForHealth(p) {
  for (let i = 0; i < 50; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${p}/health`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("gateway_not_ready");
}

function boot(p) {
  return spawn("node", ["--import", "tsx", "src/gateway/server.ts"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      OPENCLAW_GATEWAY_PORT: String(p),
      OPENCLAW_GATEWAY_TOKEN: token,
      OPENCLAW_STATE_DIR: stateDir,
      DEV_MODE: "true",
      NODE_ENV: "development",
    },
    stdio: "ignore",
  });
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

test("automation schedule persists and rehydrates across restart", async () => {
  const first = boot(port);
  await waitForHealth(port);

  const create = await api("/api/automations", {
    method: "POST",
    body: JSON.stringify({
      name: "Restart every",
      enabled: true,
      trigger: { kind: "every", every: "10m", timezone: "UTC" },
      actionPlan: { summary: "", steps: ["tick"], requestedScopes: [] },
      approvalPolicy: "never_ask",
    }),
  });
  assert.equal(create.status, 200);
  const created = await create.json();
  assert.ok(created.automation.nextRunAt);

  first.kill();
  await new Promise((r) => setTimeout(r, 400));

  const second = boot(port);
  await waitForHealth(port);

  const after = await api(`/api/automations/${created.automation.id}`);
  assert.equal(after.status, 200);
  const payload = await after.json();
  assert.ok(payload.automation.nextRunAt);

  second.kill();
});
