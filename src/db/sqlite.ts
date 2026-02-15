import Database from "better-sqlite3";
import path from "node:path";
import { resolveStateDir } from "../config/paths.js";
import { ensureDir } from "../utils/fs.js";

let db: Database.Database | null = null;

export function getDb() {
  if (db) return db;
  const dbDir = path.join(resolveStateDir(), "data");
  ensureDir(dbDir);
  const dbPath = path.join(dbDir, "openclaw.db");
  db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  return db;
}

export function initDb() {
  const database = getDb();
  database.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL,
      priority TEXT NOT NULL,
      labels TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      dueAt TEXT,
      source TEXT,
      correlationIds TEXT,
      canvasIds TEXT
    );

    CREATE TABLE IF NOT EXISTS automations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      enabled INTEGER NOT NULL,
      trigger TEXT NOT NULL,
      actionPlan TEXT NOT NULL,
      approvalPolicy TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      lastRunAt TEXT,
      nextRunAt TEXT,
      lastError TEXT
    );

    CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY,
      automationId TEXT NOT NULL,
      status TEXT NOT NULL,
      startedAt TEXT NOT NULL,
      finishedAt TEXT,
      correlationId TEXT NOT NULL,
      summary TEXT,
      error TEXT,
      idempotencyKey TEXT,
      executionMode TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS approvals (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      subject TEXT NOT NULL,
      requestedScopes TEXT NOT NULL,
      policy TEXT NOT NULL,
      status TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      decidedAt TEXT,
      decision TEXT
    );

    CREATE TABLE IF NOT EXISTS idempotency (
      automationId TEXT NOT NULL,
      idemKey TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      runId TEXT NOT NULL,
      correlationId TEXT NOT NULL,
      UNIQUE(automationId, idemKey)
    );
  `);
}
