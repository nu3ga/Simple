import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const port = 20000 + Math.floor(Math.random() * 10000);
const token = 'test-token';
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclaw-e2e-'));

let proc: ReturnType<typeof spawn>;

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

async function stopGateway() {
  if (!proc) return;
  await new Promise((resolve) => {
    proc.once('exit', resolve);
    proc.kill();
  });
}

test.beforeAll(async () => {
  proc = spawn('node', ['--import', 'tsx', 'src/gateway/server.ts'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      OPENCLAW_GATEWAY_PORT: String(port),
      OPENCLAW_GATEWAY_TOKEN: token,
      OPENCLAW_STATE_DIR: stateDir,
    },
    stdio: 'ignore',
  });
  await waitForHealth();
});

test.afterAll(async () => {
  await stopGateway();
});

test('offline -> online -> unauthorized -> pairing approve', async ({ page }) => {
  await stopGateway();
  await page.setContent('<div id="status">Gateway offline</div>', { waitUntil: 'load' });
  await expect(page.locator('#status')).toContainText('offline');

  proc = spawn('node', ['--import', 'tsx', 'src/gateway/server.ts'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      OPENCLAW_GATEWAY_PORT: String(port),
      OPENCLAW_GATEWAY_TOKEN: token,
      OPENCLAW_STATE_DIR: stateDir,
    },
    stdio: 'ignore',
  });
  await waitForHealth();
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForSelector('#check');
  await page.fill('#token', token);
  await expect(page.locator('#token')).toHaveValue(token);
  await page.click('#check');
  await expect
    .poll(async () => await page.locator('#status').textContent())
    .toContain('Online');

  await page.fill('#token', 'bad');
  await page.click('#check');
  await expect(page.locator('#status')).toContainText('Token mismatch');

  await page.fill('#token', token);
  await page.click('#check');
  await expect
    .poll(async () => await page.locator('#status').textContent())
    .toContain('Online');

  await page.fill('#channel', 'telegram');
  await page.fill('#sender', '+15551234567');
  await page.click('#request');
  await expect(page.locator('#pairingState')).toContainText('Pairing pending');
  await expect(page.locator('#pairingList')).toContainText('code');

  const text = await page.locator('#pairingList').textContent();
  const list = JSON.parse(text || '[]');
  const code = list[0].code;

  await page.fill('#approveCode', code);
  await page.click('#approve');
  await expect(page.locator('#auditList')).toContainText('pairing.approved');

  const approvedText = await page.locator('#pairingList').textContent();
  const approvedList = JSON.parse(approvedText || '[]');
  expect(approvedList[0].approved).toBe(true);
});
