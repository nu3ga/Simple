import crypto from "node:crypto";

export type CanvasActionKind = "copy" | "save_form" | "open_route" | "open_task" | "request_permission";

export type CanvasAction = {
  id: string;
  label: string;
  kind: CanvasActionKind;
  payload?: Record<string, unknown>;
};

export type CanvasBlockMeta = {
  id: string;
  order: number;
  title?: string;
  icon?: string;
  status?: string;
  actions?: CanvasAction[];
  density?: "compact" | "normal";
  language?: "text" | "json" | "md" | "ts";
};

export type CanvasBlock =
  | { type: "markdown"; data: { text: string; allowHtml: false }; meta: CanvasBlockMeta }
  | { type: "checklist"; data: { items: { id: string; text: string; checked: boolean }[] }; meta: CanvasBlockMeta }
  | { type: "table"; data: { columns: { key: string; label: string }[]; rows: { id: string; [key: string]: any }[] }; meta: CanvasBlockMeta }
  | { type: "form"; data: { fields: { id: string; label: string; kind: "text" | "select" | "textarea"; value: string; options?: string[] }[] }; meta: CanvasBlockMeta }
  | { type: "diff"; data: { before: string; after: string }; meta: CanvasBlockMeta }
  | { type: "notice"; data: { variant: "info" | "warning" | "error" | "success"; title: string; body: string }; meta: CanvasBlockMeta };

export type CanvasDoc = {
  id: string;
  schemaVersion: 1;
  title: string;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  source: { kind: string; id: string };
  blocks: CanvasBlock[];
};

export type ValidationResult = {
  ok: boolean;
  errors: string[];
  doc?: CanvasDoc;
};

const MAX_BLOCKS = 50;
const MAX_MARKDOWN = 50_000;
const MAX_DIFF = 200_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function ensureActions(actions: unknown): CanvasAction[] {
  if (!Array.isArray(actions)) return [];
  return actions
    .filter((action) => isRecord(action))
    .map((action) => ({
      id: String(action.id ?? crypto.randomUUID()),
      label: String(action.label ?? "Action"),
      kind: action.kind as CanvasActionKind,
      payload: isRecord(action.payload) ? action.payload : undefined,
    }))
    .filter((action) => ["copy", "save_form", "open_route", "open_task", "request_permission"].includes(action.kind));
}

function noticeBlock(message: string, order = 9999): CanvasBlock {
  return {
    type: "notice",
    data: { variant: "warning", title: "Content truncated", body: message },
    meta: { id: `block:${crypto.randomUUID()}`, order },
  };
}

export function sanitizeMarkdown(text: string): string {
  return text.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "").replace(/<[^>]+>/g, "");
}

export function validateCanvasDoc(payload: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isRecord(payload)) return { ok: false, errors: ["Payload must be an object"] };
  if (payload.schemaVersion !== 1) errors.push("schemaVersion must be 1");
  const blocks = Array.isArray(payload.blocks) ? payload.blocks : [];

  const safeBlocks: CanvasBlock[] = [];
  for (const [index, block] of blocks.entries()) {
    if (!isRecord(block)) {
      errors.push(`Block ${index} invalid`);
      continue;
    }
    const meta = isRecord(block.meta) ? block.meta : {};
    const metaBase: CanvasBlockMeta = {
      id: String(meta.id ?? `block:${crypto.randomUUID()}`),
      order: Number.isFinite(meta.order) ? Number(meta.order) : index,
      title: meta.title ? String(meta.title) : undefined,
      icon: meta.icon ? String(meta.icon) : undefined,
      status: meta.status ? String(meta.status) : undefined,
      actions: ensureActions(meta.actions),
      density: meta.density === "compact" ? "compact" : meta.density === "normal" ? "normal" : undefined,
      language:
        meta.language === "json" || meta.language === "md" || meta.language === "ts" ? meta.language : meta.language === "text" ? "text" : undefined,
    };

    switch (block.type) {
      case "markdown": {
        const data = isRecord(block.data) ? block.data : {};
        if (data.allowHtml !== false) {
          errors.push("markdown.allowHtml must be false");
        }
        let text = sanitizeMarkdown(String(data.text ?? ""));
        if (text.length > MAX_MARKDOWN) {
          text = text.slice(0, MAX_MARKDOWN);
          safeBlocks.push(noticeBlock("Markdown truncated to 50k characters.", metaBase.order + 0.01));
        }
        safeBlocks.push({ type: "markdown", data: { text, allowHtml: false }, meta: metaBase });
        break;
      }
      case "checklist": {
        const data = isRecord(block.data) ? block.data : {};
        const items = Array.isArray(data.items) ? data.items : [];
        safeBlocks.push({
          type: "checklist",
          data: { items: items.map((item) => ({ id: String(item.id ?? crypto.randomUUID()), text: String(item.text ?? ""), checked: Boolean(item.checked) })) },
          meta: metaBase,
        });
        break;
      }
      case "table": {
        const data = isRecord(block.data) ? block.data : {};
        const columns = Array.isArray(data.columns) ? data.columns : [];
        const rows = Array.isArray(data.rows) ? data.rows : [];
        safeBlocks.push({
          type: "table",
          data: {
            columns: columns.map((col) => ({ key: String(col.key ?? ""), label: String(col.label ?? col.key ?? "") })),
            rows: rows.map((row) => ({ id: String(row.id ?? crypto.randomUUID()), ...row })),
          },
          meta: metaBase,
        });
        break;
      }
      case "form": {
        const data = isRecord(block.data) ? block.data : {};
        const fields = Array.isArray(data.fields) ? data.fields : [];
        safeBlocks.push({
          type: "form",
          data: {
            fields: fields.map((field) => ({
              id: String(field.id ?? crypto.randomUUID()),
              label: String(field.label ?? ""),
              kind: field.kind === "select" || field.kind === "textarea" ? field.kind : "text",
              value: String(field.value ?? ""),
              options: Array.isArray(field.options) ? field.options.map((opt: unknown) => String(opt)) : undefined,
            })),
          },
          meta: metaBase,
        });
        break;
      }
      case "diff": {
        const data = isRecord(block.data) ? block.data : {};
        let before = String(data.before ?? "");
        let after = String(data.after ?? "");
        if (before.length + after.length > MAX_DIFF) {
          const half = Math.floor(MAX_DIFF / 2);
          before = before.slice(0, half);
          after = after.slice(0, half);
          safeBlocks.push(noticeBlock("Diff truncated to 200k characters.", metaBase.order + 0.01));
        }
        safeBlocks.push({ type: "diff", data: { before, after }, meta: metaBase });
        break;
      }
      case "notice": {
        const data = isRecord(block.data) ? block.data : {};
        safeBlocks.push({
          type: "notice",
          data: {
            variant: data.variant === "warning" || data.variant === "error" || data.variant === "success" ? data.variant : "info",
            title: String(data.title ?? "Notice"),
            body: String(data.body ?? ""),
          },
          meta: metaBase,
        });
        break;
      }
      default:
        errors.push(`Unknown block type: ${String(block.type)}`);
    }
  }

  const doc: CanvasDoc = {
    id: String(payload.id ?? `canvas:${crypto.randomUUID()}`),
    schemaVersion: 1,
    title: String(payload.title ?? "Untitled"),
    createdAt: String(payload.createdAt ?? new Date().toISOString()),
    updatedAt: String(payload.updatedAt ?? new Date().toISOString()),
    pinned: Boolean(payload.pinned ?? false),
    source: isRecord(payload.source) ? { kind: String(payload.source.kind ?? "unknown"), id: String(payload.source.id ?? "unknown") } : { kind: "unknown", id: "unknown" },
    blocks: safeBlocks,
  };

  if (doc.blocks.length > MAX_BLOCKS) {
    doc.blocks = doc.blocks.slice(0, MAX_BLOCKS);
    doc.blocks.push(noticeBlock("Too many blocks; truncated to 50.", MAX_BLOCKS + 1));
  }

  return { ok: errors.length === 0, errors, doc };
}
