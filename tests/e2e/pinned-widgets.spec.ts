import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const port = 20000 + Math.floor(Math.random() * 10000);
const token = 'pinned-token';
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
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclaw-e2e-pinned-'));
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

test('pin -> home widget -> open canvas -> unpin', async ({ page, request }) => {
  const renderRes = await request.post(`http://127.0.0.1:${port}/api/canvas/render`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      schemaVersion: 1,
      title: 'Pinned Widget Demo',
      pinned: true,
      source: { kind: 'manual', id: 'demo' },
      blocks: [
        { type: 'notice', data: { variant: 'info', title: 'Summary', body: 'Pinned summary' }, meta: { id: 'b1', order: 1 } },
        { type: 'markdown', data: { text: 'Second block', allowHtml: false }, meta: { id: 'b2', order: 2 } },
      ],
    },
  });
  const renderPayload = await renderRes.json();
  const canvasId = renderPayload.doc.id;

  await page.goto(`http://127.0.0.1:${port}/?token=${token}`);
  await page.waitForTimeout(500);
  await expect(page.locator('#homePinnedWidgets')).toContainText('Pinned Widget Demo', { timeout: 10000 });

  await page.locator('#homePinnedWidgets .widgetCard').first().click();
  await page.waitForURL(`**/canvas/${canvasId}*`);

  await page.goto(`http://127.0.0.1:${port}/?token=${token}`);
  await page.locator('#homePinnedWidgets .widgetAction').first().click();
  await page.click('#confirmUnpin');
  await expect(page.locator('#homePinnedWidgets')).not.toContainText('Pinned Widget Demo');

  await page.click('#auditSearch');
  await page.fill('#auditSearch', 'canvas.unpinned');
  await expect(page.locator('#auditList')).toContainText('canvas.unpinned');
});
