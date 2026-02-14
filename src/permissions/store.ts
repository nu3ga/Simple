import crypto from "node:crypto";
import { readJsonFile, writeJsonFile } from "../utils/fs.js";
import { resolveSkillsStorePath } from "../config/paths.js";
import { PermissionGrant, PermissionStoreData, PermissionSubject, PermissionScope } from "./types.js";

const storePath = resolveSkillsStorePath();

function readStore(): PermissionStoreData {
  const data = readJsonFile<{ permissions?: PermissionStoreData }>(storePath, {} as { permissions?: PermissionStoreData });
  return data.permissions ?? { grants: [] };
}

function writeStore(permissions: PermissionStoreData) {
  const data = readJsonFile<Record<string, unknown>>(storePath, {} as Record<string, unknown>);
  writeJsonFile(storePath, { ...data, permissions });
}

export function listPermissionGrants(): PermissionGrant[] {
  return readStore().grants;
}

export function createPermissionGrant(input: {
  subject: PermissionSubject;
  decision: PermissionGrant["decision"];
  scopes: PermissionScope[];
  expiresAt?: string | null;
  allowOnce?: boolean;
}): PermissionGrant {
  const now = new Date().toISOString();
  const grant: PermissionGrant = {
    id: `grant:${crypto.randomUUID()}`,
    subject: input.subject,
    decision: input.decision,
    scopes: input.scopes,
    expiresAt: input.expiresAt ?? null,
    remainingUses: input.allowOnce ? 1 : null,
    consumedAt: null,
    createdAt: now,
  };
  const store = readStore();
  store.grants.unshift(grant);
  writeStore(store);
  return grant;
}

export function consumePermissionGrant(grantId: string): PermissionGrant | null {
  const store = readStore();
  const grant = store.grants.find((g) => g.id === grantId);
  if (!grant) return null;
  if (grant.decision === "deny") return null;
  if (grant.expiresAt && new Date(grant.expiresAt).getTime() < Date.now()) return null;
  if (grant.remainingUses != null) {
    if (grant.remainingUses <= 0) return null;
    grant.remainingUses -= 1;
    grant.consumedAt = new Date().toISOString();
  }
  writeStore(store);
  return grant;
}

export function removePermissionGrant(grantId: string) {
  const store = readStore();
  store.grants = store.grants.filter((g) => g.id !== grantId);
  writeStore(store);
}
