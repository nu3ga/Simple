import type { MessageEnvelope, RouteRule } from "./store.js";

export function matchRoute(envelope: MessageEnvelope, routes: RouteRule[]): RouteRule | null {
  for (const route of routes) {
    if (!route.enabled) continue;
    if (route.channelId !== envelope.channelId) continue;
    if (route.chatId && route.chatId !== envelope.chatId) continue;
    if (route.threadId && route.threadId !== envelope.threadId) continue;
    return route;
  }
  return null;
}
