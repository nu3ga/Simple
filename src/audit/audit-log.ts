import path from "node:path";
import { resolveStateDir } from "../config/paths.js";
import { ensureDir } from "../utils/fs.js";
import fs from "node:fs";

export type AuditEvent = {
  id: string;
  at: string;
  actor: { kind: "system" | "user" | "agent" | "skill"; id: string };
  action: string;
  target?: string;
  correlationId?: string;
  meta?: Record<string, unknown>;
};

export function writeAuditEvent(event: AuditEvent) {
  const dir = path.join(resolveStateDir(), "audit");
  ensureDir(dir);
  const filePath = path.join(dir, "events.jsonl");
  fs.appendFileSync(filePath, JSON.stringify(event) + "\n", "utf8");
}

export function getRecentAuditEvents(limit = 50): AuditEvent[] {
  const dir = path.join(resolveStateDir(), "audit");
  const filePath = path.join(dir, "events.jsonl");
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, "utf8").trim().split("\n").filter(Boolean);
  return lines.slice(-limit).map((line) => JSON.parse(line) as AuditEvent);
}
