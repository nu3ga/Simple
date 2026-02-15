import { CronExpressionParser } from "cron-parser";
import { DateTime } from "luxon";
import crypto from "node:crypto";
import { getDb, initDb } from "../db/sqlite.js";
import { writeAuditEvent } from "../audit/audit-log.js";

export type AutomationTrigger =
  | { kind: "schedule"; cron: string; timezone: string }
  | { kind: "at"; at: string; timezone: string }
  | { kind: "every"; every: string; timezone: string; anchorAt?: string }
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

function parseEveryToMs(every: string): number | null {
  const match = /^\s*(\d+)\s*([smhd])\s*$/i.exec(every || "");
  if (!match) return null;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  if (!Number.isFinite(value) || value <= 0) return null;
  if (unit === "s") return value * 1000;
  if (unit === "m") return value * 60 * 1000;
  if (unit === "h") return value * 60 * 60 * 1000;
  if (unit === "d") return value * 24 * 60 * 60 * 1000;
  return null;
}

export function computeNextRunAt(trigger: AutomationTrigger, from = new Date()): string | null {
  if (trigger.kind === "schedule") {
    const start = DateTime.fromJSDate(from, { zone: trigger.timezone });
    const interval = CronExpressionParser.parse(trigger.cron, { tz: trigger.timezone, currentDate: start.toJSDate() });
    return interval.next().toDate().toISOString();
  }

  if (trigger.kind === "at") {
    const atUtc = DateTime.fromISO(trigger.at, { zone: trigger.timezone }).toUTC();
    if (!atUtc.isValid) return null;
    const fromUtc = DateTime.fromJSDate(from).toUTC();
    return atUtc > fromUtc ? atUtc.toISO() : null;
  }

  if (trigger.kind === "every") {
    const intervalMs = parseEveryToMs(trigger.every);
    if (!intervalMs) return null;

    const zone = trigger.timezone || "UTC";
    const anchor = trigger.anchorAt
      ? DateTime.fromISO(trigger.anchorAt, { zone })
      : DateTime.fromJSDate(from, { zone });
    if (!anchor.isValid) return null;

    const fromZ = DateTime.fromJSDate(from, { zone });
    if (fromZ < anchor) return anchor.toUTC().toISO();

    const elapsed = fromZ.toMillis() - anchor.toMillis();
    const steps = Math.floor(elapsed / intervalMs) + 1;
    return anchor.plus({ milliseconds: steps * intervalMs }).toUTC().toISO();
  }

  return null;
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
  if (automation.trigger.kind === "webhook") return;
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
    if (trigger.kind === "webhook") return;
    const nextRunAt = row.nextRunAt && !Number.isNaN(Date.parse(row.nextRunAt)) ? row.nextRunAt : computeNextRunAt(trigger);
    db.prepare("UPDATE automations SET nextRunAt = ? WHERE id = ?").run(nextRunAt, row.id);
  });
}

function runTick() {
  initDb();
  const db = getDb();
  const now = new Date().toISOString();
  const due = db.prepare("SELECT * FROM automations WHERE enabled = 1 AND nextRunAt IS NOT NULL AND nextRunAt <= ?").all(now);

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
