import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const port = 20000 + Math.floor(Math.random() * 10000);
const token = 'approvals-token';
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
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclaw-e2e-approvals-'));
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

test('home link -> approvals -> allow once + expiry + pairing approve', async ({ page, request }) => {
  const permissionReq = await request.post(`http://127.0.0.1:${port}/api/permissions/request`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      subject: { kind: 'skill', skillId: 'demo', version: '1.0.0' },
      scopes: [{ scope: 'fs.read', risk: 'low', rationale: 'Read files' }],
      action: 'Install skill',
      rationale: 'Need access',
    },
  });
  await permissionReq.json();

  const pairRes = await request.post(`http://127.0.0.1:${port}/api/channels/telegram/pair`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { chatId: '777' },
  });
  const pairPayload = await pairRes.json();

  await page.goto(`http://127.0.0.1:${port}/?token=${token}`);
  await page.click('text=View all approvals');
  await page.waitForURL('**/approvals**');

  await page.click('#tabPairing');
  await page.click(`button[data-code="${pairPayload.request.code}"]`);

  await page.click('#tabPermissions');
  await page.click('button[data-action="allow_once"]');

  await request.post(`http://127.0.0.1:${port}/api/permissions/request`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      subject: { kind: 'skill', skillId: 'demo', version: '1.0.0' },
      scopes: [{ scope: 'exec.run', risk: 'high', rationale: 'Run commands' }],
      action: 'Install skill',
      rationale: 'Need exec',
    },
  });

  await page.reload();
  await page.click('#tabPermissions');
  await page.click('button[data-action="expiry"]');

  await page.goto(`http://127.0.0.1:${port}/?token=${token}`);
  await page.fill('#auditSearch', 'permissions.');
  await expect(page.locator('#auditList')).toContainText('permissions.');
});
