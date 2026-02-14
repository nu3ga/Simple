import crypto from "node:crypto";
import path from "node:path";
import { resolveStateDir } from "../config/paths.js";
import { readJsonFile, writeJsonFile } from "../utils/fs.js";

export type ChannelKind = "telegram";
export type ChannelStatus = "connected" | "disconnected" | "pending" | "error";

export type Channel = {
  id: string;
  kind: ChannelKind;
  displayName: string;
  status: ChannelStatus;
  lastSeenAt?: string | null;
  lastError?: string | null;
  config?: { token?: string | null };
};

export type ChannelSummary = Omit<Channel, "config"> & { configSummary?: string };

export type RouteRule = {
  id: string;
  channelId: string;
  chatId?: string | null;
  threadId?: string | null;
  targetAgentId: string;
  enabled: boolean;
  createdAt: string;
};

export type MessageEnvelope = {
  id: string;
  channelId: string;
  chatId: string;
  threadId?: string | null;
  from: string;
  text: string;
  receivedAt: string;
  correlationId?: string;
};

export type InboxItem = {
  id: string;
  envelopeId: string;
  channelId: string;
  chatId: string;
  threadId?: string | null;
  preview: string;
  receivedAt: string;
  assignedAgentId?: string | null;
  status: "unassigned" | "assigned";
};

type ChannelStore = {
  channels: Channel[];
  routes: RouteRule[];
  messages: MessageEnvelope[];
  inbox: InboxItem[];
};

function storePath() {
  return path.join(resolveStateDir(), "channels", "store.json");
}

function readStore(): ChannelStore {
  return readJsonFile<ChannelStore>(storePath(), { channels: [], routes: [], messages: [], inbox: [] });
}

function writeStore(store: ChannelStore) {
  writeJsonFile(storePath(), store);
}

export function listChannels(): ChannelSummary[] {
  const store = readStore();
  return store.channels.map((channel) => ({
    ...channel,
    config: undefined,
    configSummary: channel.config?.token ? "Token set" : "No token",
  }));
}

export function getChannel(id: string): Channel | null {
  const store = readStore();
  return store.channels.find((channel) => channel.id === id) ?? null;
}

export function upsertChannel(partial: Channel): Channel {
  const store = readStore();
  const index = store.channels.findIndex((channel) => channel.id === partial.id);
  if (index >= 0) {
    store.channels[index] = { ...store.channels[index], ...partial };
  } else {
    store.channels.push(partial);
  }
  writeStore(store);
  return partial;
}

export function updateChannel(id: string, patch: Partial<Channel>): Channel | null {
  const store = readStore();
  const channel = store.channels.find((item) => item.id === id);
  if (!channel) return null;
  Object.assign(channel, patch);
  writeStore(store);
  return channel;
}

export function listRoutes(): RouteRule[] {
  return readStore().routes;
}

export function addRoute(route: Omit<RouteRule, "id" | "createdAt">): RouteRule {
  const store = readStore();
  const next: RouteRule = {
    ...route,
    id: `route:${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
  };
  store.routes.push(next);
  writeStore(store);
  return next;
}

export function updateRoute(id: string, patch: Partial<RouteRule>): RouteRule | null {
  const store = readStore();
  const rule = store.routes.find((item) => item.id === id);
  if (!rule) return null;
  Object.assign(rule, patch);
  writeStore(store);
  return rule;
}

export function logMessage(envelope: MessageEnvelope) {
  const store = readStore();
  store.messages.push(envelope);
  writeStore(store);
}

export function createInboxItem(item: Omit<InboxItem, "id">): InboxItem {
  const store = readStore();
  const next: InboxItem = { ...item, id: `inbox:${crypto.randomUUID()}` };
  store.inbox.unshift(next);
  writeStore(store);
  return next;
}

export function listInbox(): InboxItem[] {
  return readStore().inbox;
}
