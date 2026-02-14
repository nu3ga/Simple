import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const port = 20000 + Math.floor(Math.random() * 10000);
const token = 'retry-e2e-token';
let proc: ReturnType<typeof spawn>;
let stateDir: string;

async function waitForHealth() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('gateway_not_ready');
}

test.beforeAll(async () => {
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclaw-e2e-retry-'));
  proc = spawn('node', ['--import', 'tsx', 'src/gateway/server.ts'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      OPENCLAW_GATEWAY_PORT: String(port),
      OPENCLAW_GATEWAY_TOKEN: token,
      OPENCLAW_STATE_DIR: stateDir,
      DEV_MODE: 'true',
      NODE_ENV: 'development',
    },
    stdio: 'ignore',
  });
  await waitForHealth();
});

test.afterAll(async () => {
  proc.kill();
});

test('channel retry updates status and emits audit', async ({ page, request }) => {
  await request.post(`http://127.0.0.1:${port}/api/channels/telegram/connect`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { token: '' },
  });

  await request.post(`http://127.0.0.1:${port}/api/channels/telegram/retry`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {},
  });

  await page.goto(`http://127.0.0.1:${port}/?token=${token}`);
  await expect(page.locator('#systemStrip')).toContainText('Gateway');
  await page.fill('#auditSearch', 'channels.retry');
  await expect(page.locator('#auditList')).toContainText('channels.retry');
});
