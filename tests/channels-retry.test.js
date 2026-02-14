import test from "node:test";
import assert from "node:assert";
import { canRetry } from "../src/channels/retry.js";

const channelId = "telegram";

test("canRetry enforces 10s window", () => {
  const first = canRetry(channelId, 1000);
  assert.equal(first.ok, true);
  const second = canRetry(channelId, 1500);
  assert.equal(second.ok, false);
  assert.ok(second.retryAfterMs > 0);
  const third = canRetry(channelId, 12_000);
  assert.equal(third.ok, true);
});
