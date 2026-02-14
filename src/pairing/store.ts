import path from "node:path";
import crypto from "node:crypto";
import { resolveCredentialsDir } from "../config/paths.js";
import { readJsonFile, writeJsonFile } from "../utils/fs.js";

export type PairingRequest = {
  channel: string;
  sender: string;
  code: string;
  createdAt: string;
  expiresAt: string;
  approved: boolean;
};

type PairingStore = {
  requests: PairingRequest[];
};

function storePath() {
  return path.join(resolveCredentialsDir(), "pairing.json");
}

export function listPairingRequests(): PairingRequest[] {
  return readJsonFile<PairingStore>(storePath(), { requests: [] }).requests;
}

export function findPairingRequest(channel: string, sender: string): PairingRequest | null {
  const store = readJsonFile<PairingStore>(storePath(), { requests: [] });
  return store.requests.find((r) => r.channel === channel && r.sender === sender) ?? null;
}

export function isPairingApproved(channel: string, sender: string): boolean {
  const req = findPairingRequest(channel, sender);
  if (!req) return false;
  return req.approved;
}

export function ensurePairingRequest(channel: string, sender: string): PairingRequest {
  const existing = findPairingRequest(channel, sender);
  if (existing && !existing.approved && new Date(existing.expiresAt).getTime() > Date.now()) {
    return existing;
  }
  return createPairingRequest(channel, sender);
}

export function createPairingRequest(channel: string, sender: string): PairingRequest {
  const now = new Date();
  const expires = new Date(now.getTime() + 60 * 60 * 1000);
  const code = crypto.randomInt(100000, 999999).toString();
  const request: PairingRequest = {
    channel,
    sender,
    code,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    approved: false,
  };
  const store = readJsonFile<PairingStore>(storePath(), { requests: [] });
  store.requests.push(request);
  writeJsonFile(storePath(), store);
  return request;
}

export function approvePairingRequest(channel: string, code: string): PairingRequest | null {
  const store = readJsonFile<PairingStore>(storePath(), { requests: [] });
  const req = store.requests.find((r) => r.channel === channel && r.code === code);
  if (!req) return null;
  req.approved = true;
  writeJsonFile(storePath(), store);
  return req;
}
