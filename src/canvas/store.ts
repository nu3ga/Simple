import crypto from "node:crypto";
import path from "node:path";
import { resolveStateDir } from "../config/paths.js";
import { readJsonFile, writeJsonFile } from "../utils/fs.js";
import type { CanvasDoc } from "./schema.js";

export type CanvasStore = {
  docs: CanvasDoc[];
};

function storePath() {
  return path.join(resolveStateDir(), "canvas", "store.json");
}

function readStore(): CanvasStore {
  return readJsonFile<CanvasStore>(storePath(), { docs: [] });
}

function writeStore(store: CanvasStore) {
  writeJsonFile(storePath(), store);
}

export function listCanvasDocs(): CanvasDoc[] {
  return readStore().docs.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getCanvasDoc(id: string): CanvasDoc | null {
  return readStore().docs.find((doc) => doc.id === id) ?? null;
}

export function upsertCanvasDoc(doc: CanvasDoc): CanvasDoc {
  const store = readStore();
  const index = store.docs.findIndex((item) => item.id === doc.id);
  if (index >= 0) {
    store.docs[index] = doc;
  } else {
    store.docs.push(doc);
  }
  writeStore(store);
  return doc;
}

export function updateCanvasDoc(id: string, patch: Partial<CanvasDoc>): CanvasDoc | null {
  const store = readStore();
  const doc = store.docs.find((item) => item.id === id);
  if (!doc) return null;
  Object.assign(doc, patch);
  writeStore(store);
  return doc;
}

export function createCanvasDoc(title: string, source: { kind: string; id: string }): CanvasDoc {
  const now = new Date().toISOString();
  const doc: CanvasDoc = {
    id: `canvas:${crypto.randomUUID()}`,
    schemaVersion: 1,
    title,
    createdAt: now,
    updatedAt: now,
    pinned: false,
    source,
    blocks: [],
  };
  return upsertCanvasDoc(doc);
}
