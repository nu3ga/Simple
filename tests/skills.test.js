import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scanLocalSkill } from "../src/skills/scan.js";

function makeSkillDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "skill-"));
  fs.writeFileSync(
    path.join(dir, "skill.json"),
    JSON.stringify({
      name: "Hello Skill",
      description: "Test skill",
      scopes: [
        { scope: "fs.read", rationale: "Reads files", risk: "low" },
        { scope: "net.http", rationale: "Calls APIs", risk: "medium" },
      ],
    }),
  );
  fs.writeFileSync(path.join(dir, "index.js"), "console.log('hi')");
  return dir;
}

test("scanLocalSkill produces static scan + hash", () => {
  const dir = makeSkillDir();
  const scan = scanLocalSkill(dir, "1.0.0");
  assert.equal(scan.scan.staticOnly, true);
  assert.ok(scan.contentHash.startsWith("sha256:"));
  assert.equal(scan.scan.risk.level, "medium");
});
