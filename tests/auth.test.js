import test from "node:test";
import assert from "node:assert";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const port = 20000 + Math.floor(Math.random() * 10000);
const token = "auth-token";
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "openclaw-test-"));

let proc;

test.before(async () => {
  proc = spawn("node", ["--import", "tsx", "src/gateway/server.ts"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      OPENCLAW_GATEWAY_PORT: String(port),
      OPENCLAW_GATEWAY_TOKEN: token,
      OPENCLAW_STATE_DIR: stateDir,
    },
    stdio: "inherit",
  });
  await waitForHealth();
});

async function fetchWithRetry(url, attempts = 10) {
  let lastErr;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fetch(url);
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw lastErr;
}

async function waitForHealth() {
  await fetchWithRetry(`http://127.0.0.1:${port}/health`);
}

test.after(async () => {
  proc.kill();
});

test("status requires auth", async () => {
  const res = await fetchWithRetry(`http://127.0.0.1:${port}/status`);
  assert.equal(res.status, 401);
});
