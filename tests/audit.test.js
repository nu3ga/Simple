import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { queryAuditEvents } from "../src/audit/audit-log.js";
import { ensureDir } from "../src/utils/fs.js";

function setupAudit(events) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-state-"));
  const auditDir = path.join(stateDir, "audit");
  ensureDir(auditDir);
  const filePath = path.join(auditDir, "events.jsonl");
  fs.writeFileSync(filePath, events.map((e) => JSON.stringify(e)).join("\n"));
  process.env.OPENCLAW_STATE_DIR = stateDir;
  return stateDir;
}

test("audit query filters and paginates", () => {
  const now = new Date().toISOString();
  const events = [
    { id: "1", at: now, actor: { kind: "system", id: "system" }, action: "skills.scan", target: "skill:a", meta: { riskLevel: "low" } },
    { id: "2", at: now, actor: { kind: "user", id: "user:local" }, action: "skills.install", target: "skill:b", meta: { riskLevel: "high" } },
  ];
  setupAudit(events);
  const page = queryAuditEvents({ actionPrefix: "skills.", limit: 1 });
  assert.equal(page.events.length, 1);
  assert.ok(page.nextCursor);
});
