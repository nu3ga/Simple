import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const port = 20000 + Math.floor(Math.random() * 10000);
const token = 'mission-token';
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
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclaw-e2e-mission-'));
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

test('mission control shows status, timeline, approvals', async ({ page, request }) => {
  await request.post(`http://127.0.0.1:${port}/api/permissions/request`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      subject: { kind: 'skill', skillId: 'demo', version: '1.0.0' },
      scopes: [{ scope: 'fs.read', risk: 'low', rationale: 'Read files' }],
      action: 'Install skill',
      rationale: 'Need access',
    },
  });

  await request.post(`http://127.0.0.1:${port}/api/channels/telegram/connect`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { token: 'dummy-token' },
  });

  const pendingPair = await request.post(`http://127.0.0.1:${port}/api/channels/telegram/pair`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { chatId: '111' },
  });
  const pendingPayload = await pendingPair.json();

  const approvedPair = await request.post(`http://127.0.0.1:${port}/api/channels/telegram/pair`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { chatId: '222' },
  });
  const approvedPayload = await approvedPair.json();
  await request.post(`http://127.0.0.1:${port}/api/channels/telegram/approve`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { code: approvedPayload.request.code },
  });

  await page.goto(`http://127.0.0.1:${port}/?token=${token}`);
  await expect(page.locator('#systemStrip')).toContainText('Gateway');
  await expect(page.locator('#approvalsPanel')).toContainText('Permission request');
  await expect(page.locator('#approvalsPanel')).toContainText('Pairing request');

  await request.post(`http://127.0.0.1:${port}/api/channels/telegram/mock-inbound`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { chatId: '222', text: 'Hello mission control' },
  });

  await page.reload();
  await expect(page.locator('#timeline')).toContainText('channels.message_received');
});
