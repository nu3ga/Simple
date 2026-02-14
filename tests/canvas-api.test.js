import test from "node:test";
import assert from "node:assert";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const port = 20000 + Math.floor(Math.random() * 10000);
const token = "canvas-token";
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "openclaw-canvas-"));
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
    },
    stdio: "ignore",
  });
  await fetchWithRetry(`http://127.0.0.1:${port}/health`);
});

test.after(async () => {
  proc.kill();
});

test("canvas CRUD + pin + export", async () => {
  const createRes = await fetchWithRetry(`http://127.0.0.1:${port}/api/canvas`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ title: "My Canvas", source: { kind: "manual", id: "user" } }),
  });
  const created = await createRes.json();
  assert.ok(created.doc.id);

  const updateRes = await fetchWithRetry(`http://127.0.0.1:${port}/api/canvas/${created.doc.id}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      id: created.doc.id,
      schemaVersion: 1,
      title: "Updated",
      source: { kind: "manual", id: "user" },
      pinned: false,
      blocks: [
        { type: "notice", data: { variant: "info", title: "Ok", body: "Ready" }, meta: { id: "b1", order: 1 } },
      ],
    }),
  });
  assert.equal(updateRes.status, 200);

  const pinRes = await fetchWithRetry(`http://127.0.0.1:${port}/api/canvas/${created.doc.id}/pin`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ pinned: true }),
  });
  assert.equal(pinRes.status, 200);

  const exportRes = await fetchWithRetry(`http://127.0.0.1:${port}/api/canvas/${created.doc.id}/export`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  const exportPayload = await exportRes.json();
  assert.ok(exportPayload.html.includes("Export placeholder"));
});
