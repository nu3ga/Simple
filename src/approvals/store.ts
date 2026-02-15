import crypto from "node:crypto";
import { getDb, initDb } from "../db/sqlite.js";

export type ApprovalRequest = {
  id: string;
  kind: string;
  subject: Record<string, unknown>;
  requestedScopes: string[];
  policy: string;
  status: "pending" | "approved" | "denied";
  createdAt: string;
  decidedAt?: string | null;
  decision?: string | null;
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

export function listApprovals(): ApprovalRequest[] {
  initDb();
  const db = getDb();
  const rows = db.prepare("SELECT * FROM approvals ORDER BY createdAt DESC").all();
  return rows.map((row: any) => ({
    id: row.id,
    kind: row.kind,
    subject: parse(row.subject, {}),
    requestedScopes: parse<string[]>(row.requestedScopes, []),
    policy: row.policy,
    status: row.status,
    createdAt: row.createdAt,
    decidedAt: row.decidedAt,
    decision: row.decision,
  }));
}

export function createApproval(input: Omit<ApprovalRequest, "id" | "createdAt" | "status">): ApprovalRequest {
  initDb();
  const now = new Date().toISOString();
  const request: ApprovalRequest = {
    id: `approval:${crypto.randomUUID()}`,
    kind: input.kind,
    subject: input.subject,
    requestedScopes: input.requestedScopes,
    policy: input.policy,
    status: "pending",
    createdAt: now,
  };
  const db = getDb();
  db.prepare(
    "INSERT INTO approvals (id, kind, subject, requestedScopes, policy, status, createdAt, decidedAt, decision) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    request.id,
    request.kind,
    serialize(request.subject),
    serialize(request.requestedScopes),
    request.policy,
    request.status,
    request.createdAt,
    null,
    null,
  );
  return request;
}

export function decideApproval(id: string, decision: "approved" | "denied"): ApprovalRequest | null {
  initDb();
  const db = getDb();
  const row: any = db.prepare("SELECT * FROM approvals WHERE id = ?").get(id);
  if (!row) return null;
  const decidedAt = new Date().toISOString();
  db.prepare("UPDATE approvals SET status = ?, decidedAt = ?, decision = ? WHERE id = ?").run(decision, decidedAt, decision, id);
  return {
    id: row.id,
    kind: row.kind,
    subject: parse(row.subject, {}),
    requestedScopes: parse(row.requestedScopes, []),
    policy: row.policy,
    status: decision,
    createdAt: row.createdAt,
    decidedAt,
    decision,
  };
}
