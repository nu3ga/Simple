import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const port = 20000 + Math.floor(Math.random() * 10000);
const token = 'canvas-e2e-token';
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
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclaw-e2e-canvas-'));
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

test('telegram inbound renders canvas, pin persists, export works', async ({ page, request }) => {
  await request.post(`http://127.0.0.1:${port}/api/channels/telegram/connect`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { token: 'dummy-token' },
  });

  const pairRes = await request.post(`http://127.0.0.1:${port}/api/channels/telegram/pair`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { chatId: '999' },
  });
  const pairing = await pairRes.json();
  await request.post(`http://127.0.0.1:${port}/api/channels/telegram/approve`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { code: pairing.request.code },
  });

  await request.post(`http://127.0.0.1:${port}/api/routes`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { channelId: 'telegram', chatId: '999', targetAgentId: 'main' },
  });

  const inbound = await request.post(`http://127.0.0.1:${port}/api/channels/telegram/mock-inbound`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { chatId: '999', text: 'Canvas demo message' },
  });
  expect(inbound.ok()).toBeTruthy();

  await page.goto(`http://127.0.0.1:${port}/canvas?token=${token}`);
  await expect(page.locator('#canvasTitle')).toContainText('Task Brief');

  await page.click('#canvasPin');
  await page.reload();
  await expect(page.locator('#canvasPinned')).toContainText('Task Brief');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#canvasExport'),
  ]);
  expect(download.suggestedFilename()).toContain('.html');
});
