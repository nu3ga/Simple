import crypto from "node:crypto";
import { readJsonFile, writeJsonFile } from "../utils/fs.js";
import { resolveSkillsStorePath } from "../config/paths.js";
import { PermissionGrant, PermissionStoreData, PermissionSubject, PermissionScope, PermissionRequest, PermissionPolicy } from "./types.js";

const storePath = resolveSkillsStorePath();

function readStore(): PermissionStoreData {
  const data = readJsonFile<{ permissions?: PermissionStoreData }>(storePath, {} as { permissions?: PermissionStoreData });
  return data.permissions ?? { grants: [], requests: [], policies: [] };
}

function writeStore(permissions: PermissionStoreData) {
  const data = readJsonFile<Record<string, unknown>>(storePath, {} as Record<string, unknown>);
  writeJsonFile(storePath, { ...data, permissions });
}

export function listPermissionGrants(): PermissionGrant[] {
  return readStore().grants;
}

export function listPermissionRequests(): PermissionRequest[] {
  return readStore().requests;
}

export function listPermissionPolicies(): PermissionPolicy[] {
  return readStore().policies;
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

export function createPermissionRequest(input: {
  subject: PermissionSubject;
  scopes: PermissionScope[];
  action: string;
  rationale: string;
  correlationId?: string;
}): PermissionRequest {
  const now = new Date().toISOString();
  const request: PermissionRequest = {
    id: `request:${crypto.randomUUID()}`,
    subject: input.subject,
    scopes: input.scopes,
    action: input.action,
    rationale: input.rationale,
    status: "pending",
    correlationId: input.correlationId,
    createdAt: now,
  };
  const store = readStore();
  store.requests.unshift(request);
  writeStore(store);
  return request;
}

export function updatePermissionRequestStatus(requestId: string, status: PermissionRequest["status"]) {
  const store = readStore();
  const request = store.requests.find((r) => r.id === requestId);
  if (!request) return null;
  request.status = status;
  writeStore(store);
  return request;
}

export function upsertPolicy(policy: PermissionPolicy) {
  const store = readStore();
  store.policies = store.policies.filter((p) => p.id !== policy.id);
  store.policies.unshift(policy);
  writeStore(store);
  return policy;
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

export function removePermissionRequest(requestId: string) {
  const store = readStore();
  store.requests = store.requests.filter((r) => r.id !== requestId);
  writeStore(store);
}

export function removePermissionGrant(grantId: string) {
  const store = readStore();
  store.grants = store.grants.filter((g) => g.id !== grantId);
  writeStore(store);
}
