import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const port = 20000 + Math.floor(Math.random() * 10000);
const token = 'channel-token';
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
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclaw-e2e-channel-'));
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

test('telegram pairing -> route -> inbound message -> audit/inbox', async ({ page, request }) => {
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.fill('#token', token);
  await page.click('#check');

  await page.fill('#telegramToken', 'dummy-token');
  await page.click('#telegramConnect');
  await expect(page.locator('#channelGallery')).toContainText('Telegram');
  await expect(page.locator('#channelGallery')).toContainText('connected');

  await page.fill('#telegramChatId', '12345');
  await page.click('#telegramPair');
  await expect(page.locator('#telegramPairing')).toContainText('code');
  const pairingText = await page.locator('#telegramPairing').textContent();
  const pairing = JSON.parse(pairingText || '{}');

  await page.fill('#telegramApproveCode', pairing.code);
  await page.click('#telegramApprove');

  await page.fill('#routeChatId', '12345');
  await page.click('#routeAdd');
  await expect(page.locator('#routeList')).toContainText('telegram');

  const inbound = await request.post(`http://127.0.0.1:${port}/api/channels/telegram/mock-inbound`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { chatId: '12345', text: 'Hello from Telegram' },
  });
  expect(inbound.ok()).toBeTruthy();

  const inboxRes = await request.get(`http://127.0.0.1:${port}/api/channels/inbox`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const inbox = await inboxRes.json();
  expect(inbox.inbox.length).toBeGreaterThan(0);

  await page.click('#auditSearch');
  await page.fill('#auditSearch', 'channels.message_received');
  await expect(page.locator('#auditList')).toContainText('channels.message_received');
});
