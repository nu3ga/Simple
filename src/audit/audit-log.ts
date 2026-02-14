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
  summary?: string;
  traceCount?: number;
};

function redactMeta(meta: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!meta) return meta;
  const redacted: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (/token|secret|key/i.test(key)) {
      redacted[key] = "[redacted]";
    } else if (typeof value === "string" && /token|secret|key/i.test(value)) {
      redacted[key] = "[redacted]";
    } else {
      redacted[key] = value;
    }
  }
  return redacted;
}

export function writeAuditEvent(event: AuditEvent) {
  const dir = path.join(resolveStateDir(), "audit");
  ensureDir(dir);
  const filePath = path.join(dir, "events.jsonl");
  const safe = { ...event, meta: redactMeta(event.meta) };
  fs.appendFileSync(filePath, JSON.stringify(safe) + "\n", "utf8");
}

export function getRecentAuditEvents(limit = 50): AuditEvent[] {
  const dir = path.join(resolveStateDir(), "audit");
  const filePath = path.join(dir, "events.jsonl");
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, "utf8").trim().split("\n").filter(Boolean);
  return lines.slice(-limit).map((line) => JSON.parse(line) as AuditEvent);
}

export type AuditQuery = {
  q?: string;
  actorKind?: string;
  actorId?: string;
  actionPrefix?: string;
  target?: string;
  riskLevel?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
  groupByTrace?: boolean;
};

function buildSummary(event: AuditEvent): string {
  if (event.action === "skills.install") return `Installed skill (${event.meta?.sandbox ?? ""} sandbox)`.trim();
  if (event.action === "skills.scan") return "Scanned skill";
  if (event.action === "permissions.grant") return "Permission granted";
  if (event.action === "permissions.deny") return "Permission denied";
  if (event.action === "pairing.requested") return "Pairing requested";
  if (event.action === "pairing.approved") return "Pairing approved";
  if (event.action === "channels.pair_requested") return "Channel pairing requested";
  if (event.action === "channels.pair_approved") return "Channel pairing approved";
  if (event.action === "channels.message_received") return "Channel message received";
  if (event.action === "channels.mock_inbound") return "Mock inbound message";
  if (event.action === "channels.retry") return "Channel retry";
  if (event.action === "routes.matched") return "Route matched";
  if (event.action === "routes.unmatched") return "Route unmatched";
  if (event.action === "canvas.rendered") return "Canvas rendered";
  if (event.action === "canvas.pinned") return "Canvas pinned";
  if (event.action === "canvas.unpinned") return "Canvas unpinned";
  return event.action;
}

export function queryAuditEvents(query: AuditQuery) {
  const dir = path.join(resolveStateDir(), "audit");
  const filePath = path.join(dir, "events.jsonl");
  if (!fs.existsSync(filePath)) return { events: [], nextCursor: null };
  const lines = fs.readFileSync(filePath, "utf8").trim().split("\n").filter(Boolean);
  const events = lines.map((line) => JSON.parse(line) as AuditEvent);
  const q = query.q?.toLowerCase();
  const from = query.from ? new Date(query.from).getTime() : null;
  const to = query.to ? new Date(query.to).getTime() : null;
  let filtered = events.filter((e) => {
    if (query.actorKind && e.actor.kind !== query.actorKind) return false;
    if (query.actorId && e.actor.id !== query.actorId) return false;
    if (query.actionPrefix && !e.action.startsWith(query.actionPrefix)) return false;
    if (query.target && !(e.target || "").includes(query.target)) return false;
    if (query.riskLevel && e.meta?.riskLevel !== query.riskLevel) return false;
    if (from && new Date(e.at).getTime() < from) return false;
    if (to && new Date(e.at).getTime() > to) return false;
    if (q) {
      const hay = `${e.action} ${e.target ?? ""} ${JSON.stringify(e.meta ?? {})}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered = filtered.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const traceCounts = new Map<string, number>();
  for (const e of filtered) {
    if (e.correlationId) traceCounts.set(e.correlationId, (traceCounts.get(e.correlationId) ?? 0) + 1);
  }

  const limit = Math.min(query.limit ?? 50, 200);
  const cursor = query.cursor ? Number.parseInt(query.cursor, 10) : 0;

  const withSummary = filtered.map((e) => ({
    ...e,
    summary: e.summary ?? buildSummary(e),
    traceCount: e.correlationId ? traceCounts.get(e.correlationId) ?? 1 : 1,
  }));

  if (query.groupByTrace) {
    const grouped = new Map<string, { event: AuditEvent; count: number }>();
    for (const e of withSummary) {
      const key = e.correlationId ?? e.id;
      const existing = grouped.get(key);
      if (!existing) {
        grouped.set(key, { event: e, count: 1 });
      } else {
        grouped.set(key, { event: existing.event, count: existing.count + 1 });
      }
    }
    const groupedEvents = Array.from(grouped.values()).map(({ event, count }) => ({
      ...event,
      traceCount: event.correlationId ? count : 1,
    }));
    const slice = groupedEvents.slice(cursor, cursor + limit);
    return {
      events: slice,
      nextCursor: cursor + limit < groupedEvents.length ? String(cursor + limit) : null,
    };
  }

  const slice = withSummary.slice(cursor, cursor + limit);
  return { events: slice, nextCursor: cursor + limit < withSummary.length ? String(cursor + limit) : null };
}

export function getTraceEvents(correlationId: string): AuditEvent[] {
  const dir = path.join(resolveStateDir(), "audit");
  const filePath = path.join(dir, "events.jsonl");
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, "utf8").trim().split("\n").filter(Boolean);
  return lines
    .map((line) => JSON.parse(line) as AuditEvent)
    .filter((e) => e.correlationId === correlationId)
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}
