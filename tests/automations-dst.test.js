import test from "node:test";
import assert from "node:assert";
import { computeNextRunAt } from "../src/automations/scheduler.js";

test("computeNextRunAt handles DST (Europe/Riga) for cron schedule", () => {
  const trigger = { kind: "schedule", cron: "0 3 * * *", timezone: "Europe/Riga" };
  const beforeDst = new Date("2026-03-28T23:00:00Z");
  const next = computeNextRunAt(trigger, beforeDst);
  assert.ok(next);
});

test("computeNextRunAt handles at trigger and expires after timestamp", () => {
  const trigger = { kind: "at", at: "2026-03-30T09:00:00", timezone: "Europe/Riga" };
  const before = new Date("2026-03-30T05:00:00Z");
  const after = new Date("2026-03-30T08:00:01Z");
  assert.ok(computeNextRunAt(trigger, before));
  assert.equal(computeNextRunAt(trigger, after), null);
});

test("computeNextRunAt handles every trigger with timezone anchor", () => {
  const trigger = { kind: "every", every: "2h", timezone: "Europe/Riga", anchorAt: "2026-03-30T08:00:00" };
  const from = new Date("2026-03-30T07:30:00Z");
  const next = computeNextRunAt(trigger, from);
  assert.ok(next);
});
