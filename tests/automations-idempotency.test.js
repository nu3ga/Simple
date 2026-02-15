import test from "node:test";
import assert from "node:assert";
import { recordIdempotency, findIdempotency } from "../src/automations/store.js";
import { initDb } from "../src/db/sqlite.js";

process.env.OPENCLAW_STATE_DIR = process.env.OPENCLAW_STATE_DIR || undefined;

test("idempotency stores and replays within window", () => {
  initDb();
  recordIdempotency("automation:1", "key-1", "run:1", "trace:1");
  const record = findIdempotency("automation:1", "key-1");
  assert.ok(record);
  assert.equal(record.runId, "run:1");
});
