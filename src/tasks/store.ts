import crypto from "node:crypto";
import { getDb, initDb } from "../db/sqlite.js";

export type TaskStatus = "inbox" | "doing" | "waiting" | "done";
export type TaskPriority = "low" | "medium" | "high";

export type Task = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  labels: string[];
  createdAt: string;
  updatedAt: string;
  dueAt?: string | null;
  source?: { kind: string; id: string } | null;
  correlationIds?: string[];
  canvasIds?: string[];
};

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

export function listTasks(): Task[] {
  initDb();
  const db = getDb();
  const rows = db.prepare("SELECT * FROM tasks ORDER BY updatedAt DESC").all();
  return rows.map((row: any) => ({
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    status: row.status,
    priority: row.priority,
    labels: parse<string[]>(row.labels, []),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    dueAt: row.dueAt,
    source: parse(row.source, null),
    correlationIds: parse<string[]>(row.correlationIds, []),
    canvasIds: parse<string[]>(row.canvasIds, []),
  }));
}

export function getTask(id: string): Task | null {
  initDb();
  const db = getDb();
  const row: any = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id);
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    status: row.status,
    priority: row.priority,
    labels: parse<string[]>(row.labels, []),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    dueAt: row.dueAt,
    source: parse(row.source, null),
    correlationIds: parse<string[]>(row.correlationIds, []),
    canvasIds: parse<string[]>(row.canvasIds, []),
  };
}

export function createTask(input: Partial<Task> & { title: string }): Task {
  initDb();
  const now = new Date().toISOString();
  const task: Task = {
    id: `task:${crypto.randomUUID()}`,
    title: input.title,
    description: input.description ?? "",
    status: input.status ?? "inbox",
    priority: input.priority ?? "medium",
    labels: input.labels ?? [],
    createdAt: now,
    updatedAt: now,
    dueAt: input.dueAt ?? null,
    source: input.source ?? null,
    correlationIds: input.correlationIds ?? [],
    canvasIds: input.canvasIds ?? [],
  };
  const db = getDb();
  db.prepare(
    "INSERT INTO tasks (id, title, description, status, priority, labels, createdAt, updatedAt, dueAt, source, correlationIds, canvasIds) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    task.id,
    task.title,
    task.description,
    task.status,
    task.priority,
    serialize(task.labels),
    task.createdAt,
    task.updatedAt,
    task.dueAt,
    serialize(task.source),
    serialize(task.correlationIds),
    serialize(task.canvasIds),
  );
  return task;
}

export function updateTask(id: string, patch: Partial<Task>): Task | null {
  initDb();
  const existing = getTask(id);
  if (!existing) return null;
  const next: Task = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  const db = getDb();
  db.prepare(
    "UPDATE tasks SET title=?, description=?, status=?, priority=?, labels=?, updatedAt=?, dueAt=?, source=?, correlationIds=?, canvasIds=? WHERE id=?",
  ).run(
    next.title,
    next.description,
    next.status,
    next.priority,
    serialize(next.labels),
    next.updatedAt,
    next.dueAt,
    serialize(next.source),
    serialize(next.correlationIds),
    serialize(next.canvasIds),
    id,
  );
  return next;
}
