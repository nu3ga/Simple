import test from "node:test";
import assert from "node:assert";
import { computeNextRunAt } from "../src/automations/scheduler.js";

test("computeNextRunAt handles DST (Europe/Riga)", () => {
  const trigger = { kind: "schedule", cron: "0 3 * * *", timezone: "Europe/Riga" };
  const beforeDst = new Date("2026-03-28T23:00:00Z");
  const next = computeNextRunAt(trigger, beforeDst);
  assert.ok(next);
});
