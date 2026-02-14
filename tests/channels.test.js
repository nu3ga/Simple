import test from "node:test";
import assert from "node:assert";
import { matchRoute } from "../src/channels/routing.js";

const envelope = {
  id: "msg:1",
  channelId: "telegram",
  chatId: "123",
  threadId: null,
  from: "user",
  text: "hello",
  receivedAt: new Date().toISOString(),
};

test("matchRoute returns the first enabled rule", () => {
  const routes = [
    { id: "r1", channelId: "telegram", chatId: "999", threadId: null, targetAgentId: "main", enabled: true, createdAt: "now" },
    { id: "r2", channelId: "telegram", chatId: "123", threadId: null, targetAgentId: "main", enabled: true, createdAt: "now" },
  ];
  const match = matchRoute(envelope, routes);
  assert.equal(match?.id, "r2");
});

test("matchRoute ignores disabled rules", () => {
  const routes = [
    { id: "r1", channelId: "telegram", chatId: "123", threadId: null, targetAgentId: "main", enabled: false, createdAt: "now" },
  ];
  const match = matchRoute(envelope, routes);
  assert.equal(match, null);
});
