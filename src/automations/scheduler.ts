import { CronExpressionParser } from "cron-parser";
import { DateTime } from "luxon";
import crypto from "node:crypto";
import { getDb, initDb } from "../db/sqlite.js";
import { writeAuditEvent } from "../audit/audit-log.js";

export type AutomationTrigger =
  | { kind: "schedule"; cron: string; timezone: string }
  | { kind: "webhook"; path: string; secretRef: string; rateLimit: string };

export type Automation = {
  id: string;
  name: string;
  enabled: boolean;
  trigger: AutomationTrigger;
  actionPlan: { summary: string; steps: string[]; requestedScopes: string[] };
  approvalPolicy: "always_ask" | "ask_high_risk" | "never_ask";
  createdAt: string;
  updatedAt: string;
  lastRunAt?: string | null;
  nextRunAt?: string | null;
  lastError?: string | null;
};

export type Run = {
  id: string;
  automationId: string;
  status: "queued" | "running" | "succeeded" | "failed";
  startedAt: string;
  finishedAt?: string | null;
  correlationId: string;
  summary?: string | null;
  error?: string | null;
  idempotencyKey?: string | null;
  executionMode: "live" | "dry_run";
};

const LOOP_MS = 10_000;
let loopHandle: NodeJS.Timeout | null = null;
const running = new Set<string>();

export function computeNextRunAt(trigger: AutomationTrigger, from = new Date()): string | null {
  if (trigger.kind !== "schedule") return null;
  const start = DateTime.fromJSDate(from, { zone: trigger.timezone });
  const interval = CronExpressionParser.parse(trigger.cron, { tz: trigger.timezone, currentDate: start.toJSDate() });
  return interval.next().toDate().toISOString();
}

export function startScheduler() {
  if (loopHandle) return;
  loopHandle = setInterval(runTick, LOOP_MS);
}

export function stopScheduler() {
  if (!loopHandle) return;
  clearInterval(loopHandle);
  loopHandle = null;
}

export function ensureScheduleNextRun(automation: Automation) {
  if (automation.trigger.kind !== "schedule") return;
  if (automation.nextRunAt) return;
  const nextRunAt = computeNextRunAt(automation.trigger);
  const db = getDb();
  db.prepare("UPDATE automations SET nextRunAt = ? WHERE id = ?").run(nextRunAt, automation.id);
}

export function rehydrateSchedules() {
  initDb();
  const db = getDb();
  const rows = db.prepare("SELECT * FROM automations WHERE enabled = 1").all();
  rows.forEach((row: any) => {
    const trigger = JSON.parse(row.trigger);
    if (trigger.kind === "schedule") {
      const nextRunAt = row.nextRunAt && !Number.isNaN(Date.parse(row.nextRunAt)) ? row.nextRunAt : computeNextRunAt(trigger);
      db.prepare("UPDATE automations SET nextRunAt = ? WHERE id = ?").run(nextRunAt, row.id);
    }
  });
}

function runTick() {
  initDb();
  const db = getDb();
  const now = new Date().toISOString();
  const due = db
    .prepare("SELECT * FROM automations WHERE enabled = 1 AND trigger LIKE '%\"kind\":\"schedule\"%' AND nextRunAt <= ?")
    .all(now);

  due.forEach((row: any) => {
    if (running.has(row.id)) {
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: { kind: "system", id: "system" },
        action: "automations.run_skipped",
        target: row.id,
        meta: { skipped_due_to_active_run: true },
      });
      return;
    }
    running.add(row.id);
    const correlationId = `trace:${crypto.randomUUID()}`;
    const startedAt = new Date().toISOString();
    const runId = `run:${crypto.randomUUID()}`;
    db.prepare("INSERT INTO runs (id, automationId, status, startedAt, correlationId, executionMode) VALUES (?, ?, ?, ?, ?, ?)").run(
      runId,
      row.id,
      "running",
      startedAt,
      correlationId,
      "live",
    );
    writeAuditEvent({
      id: crypto.randomUUID(),
      at: startedAt,
      actor: { kind: "system", id: "system" },
      action: "automations.run_started",
      target: row.id,
      correlationId,
    });
    try {
      // v1: simulate run completion
      const finishedAt = new Date().toISOString();
      db.prepare("UPDATE runs SET status = ?, finishedAt = ?, summary = ? WHERE id = ?").run(
        "succeeded",
        finishedAt,
        "Run completed",
        runId,
      );
      db.prepare("UPDATE automations SET lastRunAt = ?, nextRunAt = ?, lastError = NULL WHERE id = ?").run(
        finishedAt,
        computeNextRunAt(JSON.parse(row.trigger), new Date(finishedAt)),
        row.id,
      );
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: finishedAt,
        actor: { kind: "system", id: "system" },
        action: "automations.run_succeeded",
        target: row.id,
        correlationId,
      });
    } catch (err: any) {
      const finishedAt = new Date().toISOString();
      db.prepare("UPDATE runs SET status = ?, finishedAt = ?, error = ? WHERE id = ?").run(
        "failed",
        finishedAt,
        err?.message ?? "run_failed",
        runId,
      );
      db.prepare("UPDATE automations SET lastRunAt = ?, lastError = ? WHERE id = ?").run(
        finishedAt,
        err?.message ?? "run_failed",
        row.id,
      );
      writeAuditEvent({
        id: crypto.randomUUID(),
        at: finishedAt,
        actor: { kind: "system", id: "system" },
        action: "automations.run_failed",
        target: row.id,
        correlationId,
        meta: { error: "run_failed" },
      });
    } finally {
      running.delete(row.id);
    }
  });
}
