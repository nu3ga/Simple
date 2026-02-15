import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const port = 20000 + Math.floor(Math.random() * 10000);
const token = 'tasks-auto-token';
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
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclaw-e2e-tasks-'));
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
  proc?.kill();
});

test('telegram inbound creates task on board', async ({ page }) => {
  await fetch(`http://127.0.0.1:${port}/api/channels/telegram/mock-inbound`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ chatId: '123', text: 'Need to schedule shipment' }),
  });

  await page.goto(`http://127.0.0.1:${port}/tasks?token=${token}`);
  await expect(page.locator('#tasksInbox')).toContainText('Need to schedule shipment');
});

test('automation builder approval gate then run', async ({ page }) => {
  await page.goto(`http://127.0.0.1:${port}/automations/new?token=${token}`);
  await page.fill('#autoName', 'High risk automation');
  await page.fill('#autoCron', '*/5 * * * *');
  await page.fill('#autoTimezone', 'UTC');
  await page.fill('#autoNL', 'Run a command.');
  await page.fill('#autoScopes', 'exec.run');
  await page.selectOption('#autoPolicy', 'never_ask');
  await page.click('#autoCreate');
  await page.waitForURL(/\/automations\//);
  const detailUrl = page.url();

  await page.goto(`http://127.0.0.1:${port}/approvals?token=${token}`);
  await page.click('#tabOther');
  await page.click('button[data-action="approve-automation"]');

  await page.goto(detailUrl);
  await page.click('#autoRun');
  await expect(page.locator('#autoRuns')).toContainText('succeeded');
});
