import crypto from "node:crypto";
import { getDb, initDb } from "../db/sqlite.js";
import type { Automation, AutomationTrigger, Run } from "./scheduler.js";

function serialize(value: unknown) {
  return JSON.stringify(value ?? null);
}

function parse<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function listAutomations(): Automation[] {
  initDb();
  const db = getDb();
  const rows = db.prepare("SELECT * FROM automations ORDER BY updatedAt DESC").all();
  return rows.map((row: any) => ({
    id: row.id,
    name: row.name,
    enabled: Boolean(row.enabled),
    trigger: parse<AutomationTrigger>(row.trigger, { kind: "schedule", cron: "* * * * *", timezone: "UTC" }),
    actionPlan: parse(row.actionPlan, { summary: "", steps: [], requestedScopes: [] }),
    approvalPolicy: row.approvalPolicy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastRunAt: row.lastRunAt,
    nextRunAt: row.nextRunAt,
    lastError: row.lastError,
  }));
}

export function getAutomation(id: string): Automation | null {
  initDb();
  const db = getDb();
  const row: any = db.prepare("SELECT * FROM automations WHERE id = ?").get(id);
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    enabled: Boolean(row.enabled),
    trigger: parse<AutomationTrigger>(row.trigger, { kind: "schedule", cron: "* * * * *", timezone: "UTC" }),
    actionPlan: parse(row.actionPlan, { summary: "", steps: [], requestedScopes: [] }),
    approvalPolicy: row.approvalPolicy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastRunAt: row.lastRunAt,
    nextRunAt: row.nextRunAt,
    lastError: row.lastError,
  };
}

export function findAutomationByWebhookPath(path: string): Automation | null {
  const all = listAutomations();
  return all.find((automation) => automation.trigger.kind === "webhook" && automation.trigger.path === path) ?? null;
}

export function createAutomation(input: Omit<Automation, "id" | "createdAt" | "updatedAt" | "lastRunAt" | "nextRunAt" | "lastError">): Automation {
  initDb();
  const now = new Date().toISOString();
  const automation: Automation = {
    id: `automation:${crypto.randomUUID()}`,
    ...input,
    createdAt: now,
    updatedAt: now,
    lastRunAt: null,
    nextRunAt: null,
    lastError: null,
  };
  const db = getDb();
  db.prepare(
    "INSERT INTO automations (id, name, enabled, trigger, actionPlan, approvalPolicy, createdAt, updatedAt, lastRunAt, nextRunAt, lastError) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    automation.id,
    automation.name,
    automation.enabled ? 1 : 0,
    serialize(automation.trigger),
    serialize(automation.actionPlan),
    automation.approvalPolicy,
    automation.createdAt,
    automation.updatedAt,
    automation.lastRunAt,
    automation.nextRunAt,
    automation.lastError,
  );
  return automation;
}

export function updateAutomation(id: string, patch: Partial<Automation>): Automation | null {
  initDb();
  const existing = getAutomation(id);
  if (!existing) return null;
  const next: Automation = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  const db = getDb();
  db.prepare(
    "UPDATE automations SET name=?, enabled=?, trigger=?, actionPlan=?, approvalPolicy=?, updatedAt=?, lastRunAt=?, nextRunAt=?, lastError=? WHERE id=?",
  ).run(
    next.name,
    next.enabled ? 1 : 0,
    serialize(next.trigger),
    serialize(next.actionPlan),
    next.approvalPolicy,
    next.updatedAt,
    next.lastRunAt,
    next.nextRunAt,
    next.lastError,
    id,
  );
  return next;
}

export function listRuns(automationId: string): Run[] {
  initDb();
  const db = getDb();
  const rows = db.prepare("SELECT * FROM runs WHERE automationId = ? ORDER BY startedAt DESC").all(automationId);
  return rows.map((row: any) => ({
    id: row.id,
    automationId: row.automationId,
    status: row.status,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    correlationId: row.correlationId,
    summary: row.summary,
    error: row.error,
    idempotencyKey: row.idempotencyKey,
    executionMode: row.executionMode,
  }));
}

export function getRun(id: string): Run | null {
  initDb();
  const db = getDb();
  const row: any = db.prepare("SELECT * FROM runs WHERE id = ?").get(id);
  if (!row) return null;
  return {
    id: row.id,
    automationId: row.automationId,
    status: row.status,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    correlationId: row.correlationId,
    summary: row.summary,
    error: row.error,
    idempotencyKey: row.idempotencyKey,
    executionMode: row.executionMode,
  };
}

export function createRun(run: Run) {
  initDb();
  const db = getDb();
  db.prepare(
    "INSERT INTO runs (id, automationId, status, startedAt, finishedAt, correlationId, summary, error, idempotencyKey, executionMode) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    run.id,
    run.automationId,
    run.status,
    run.startedAt,
    run.finishedAt ?? null,
    run.correlationId,
    run.summary ?? null,
    run.error ?? null,
    run.idempotencyKey ?? null,
    run.executionMode,
  );
}

export function updateRun(id: string, patch: Partial<Run>) {
  initDb();
  const db = getDb();
  db.prepare("UPDATE runs SET status=?, finishedAt=?, summary=?, error=? WHERE id=?").run(
    patch.status,
    patch.finishedAt ?? null,
    patch.summary ?? null,
    patch.error ?? null,
    id,
  );
}

export function recordIdempotency(automationId: string, idemKey: string, runId: string, correlationId: string) {
  initDb();
  const db = getDb();
  db.prepare("INSERT OR IGNORE INTO idempotency (automationId, idemKey, createdAt, runId, correlationId) VALUES (?, ?, ?, ?, ?)").run(
    automationId,
    idemKey,
    new Date().toISOString(),
    runId,
    correlationId,
  );
}

export function findIdempotency(automationId: string, idemKey: string) {
  initDb();
  const db = getDb();
  return db.prepare("SELECT * FROM idempotency WHERE automationId = ? AND idemKey = ?").get(automationId, idemKey) as
    | { automationId: string; idemKey: string; createdAt: string; runId: string; correlationId: string }
    | undefined;
}

export function pruneIdempotency(olderThanIso: string) {
  initDb();
  const db = getDb();
  db.prepare("DELETE FROM idempotency WHERE createdAt < ?").run(olderThanIso);
}
