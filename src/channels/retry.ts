type RetryState = {
  lastAttemptAt: number;
};

const retries = new Map<string, RetryState>();
const WINDOW_MS = 10_000;

export function canRetry(channelId: string, now = Date.now()): { ok: boolean; retryAfterMs?: number } {
  const state = retries.get(channelId);
  if (!state) {
    retries.set(channelId, { lastAttemptAt: now });
    return { ok: true };
  }
  const elapsed = now - state.lastAttemptAt;
  if (elapsed < WINDOW_MS) {
    return { ok: false, retryAfterMs: WINDOW_MS - elapsed };
  }
  retries.set(channelId, { lastAttemptAt: now });
  return { ok: true };
}
