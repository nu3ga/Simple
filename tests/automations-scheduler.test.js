import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { initDb, getDb } from "../src/db/sqlite.js";
import { rehydrateSchedules } from "../src/automations/scheduler.js";

function setupDb() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "openclaw-scheduler-"));
  process.env.OPENCLAW_STATE_DIR = stateDir;
  initDb();
  return getDb();
}

test("rehydrate keeps existing nextRunAt", () => {
  const db = setupDb();
  const nextRunAt = new Date(Date.now() + 60000).toISOString();
  db.prepare(
    "INSERT INTO automations (id, name, enabled, trigger, actionPlan, approvalPolicy, createdAt, updatedAt, lastRunAt, nextRunAt, lastError) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    "automation:test",
    "Test",
    1,
    JSON.stringify({ kind: "schedule", cron: "* * * * *", timezone: "UTC" }),
    JSON.stringify({ summary: "", steps: [], requestedScopes: [] }),
    "always_ask",
    new Date().toISOString(),
    new Date().toISOString(),
    null,
    nextRunAt,
    null
  );
  rehydrateSchedules();
  const row = db.prepare("SELECT nextRunAt FROM automations WHERE id = ?").get("automation:test");
  assert.equal(row.nextRunAt, nextRunAt);
});

test("rehydrate computes nextRunAt for every trigger when missing", () => {
  const db = setupDb();
  db.prepare(
    "INSERT INTO automations (id, name, enabled, trigger, actionPlan, approvalPolicy, createdAt, updatedAt, lastRunAt, nextRunAt, lastError) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    "automation:every",
    "Every",
    1,
    JSON.stringify({ kind: "every", every: "10m", timezone: "UTC", anchorAt: new Date(Date.now() - 60_000).toISOString() }),
    JSON.stringify({ summary: "", steps: [], requestedScopes: [] }),
    "always_ask",
    new Date().toISOString(),
    new Date().toISOString(),
    null,
    null,
    null
  );
  rehydrateSchedules();
  const row = db.prepare("SELECT nextRunAt FROM automations WHERE id = ?").get("automation:every");
  assert.ok(row.nextRunAt);
});
