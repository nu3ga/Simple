import test from "node:test";
import assert from "node:assert";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { updateChannel } from "../src/channels/store.js";
import { queryAuditEvents } from "../src/audit/audit-log.js";

const port = 20000 + Math.floor(Math.random() * 10000);
const token = "retry-token";
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "openclaw-retry-"));
let proc;

async function fetchWithRetry(url, options = {}, attempts = 50) {
  let lastErr;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fetch(url, options);
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw lastErr;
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
  await fetchWithRetry(`http://127.0.0.1:${port}/health`);
});

test.after(async () => {
  proc.kill();
});

test("retry emits audit event", async () => {
  await fetchWithRetry(`http://127.0.0.1:${port}/api/channels`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  updateChannel("telegram", { id: "telegram", kind: "telegram", displayName: "Telegram", status: "error", lastError: "oops", config: { token: "x" } });
  const res = await fetchWithRetry(`http://127.0.0.1:${port}/api/channels/telegram/retry`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(res.status, 200);
  process.env.OPENCLAW_STATE_DIR = stateDir;
  const events = queryAuditEvents({ actionPrefix: "channels." }).events;
  assert.ok(events.some((event) => event.action === "channels.retry"));
});
