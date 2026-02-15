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

async function authedFetch(pathname: string, init: RequestInit = {}) {
  return fetch(`http://127.0.0.1:${port}${pathname}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });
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

test('Telegram inbound → task appears in Inbox', async ({ page }) => {
  const first = await authedFetch('/api/channels/telegram/mock-inbound', {
    method: 'POST',
    body: JSON.stringify({ chatId: '123', text: 'Need to schedule shipment' }),
  });
  expect(first.status).toBe(403);
  const blocked = await first.json();

  const approve = await authedFetch('/api/channels/telegram/approve', {
    method: 'POST',
    body: JSON.stringify({ code: blocked.request.code }),
  });
  expect(approve.status).toBe(200);

  const second = await authedFetch('/api/channels/telegram/mock-inbound', {
    method: 'POST',
    body: JSON.stringify({ chatId: '123', text: 'Need to schedule shipment' }),
  });
  expect(second.status).toBe(200);

  await page.goto(`http://127.0.0.1:${port}/tasks?token=${token}`);
  await expect(page.locator('#tasksInbox')).toContainText('Need to schedule shipment');
});

test('Automation create → approval gate → schedule + run history', async ({ page }) => {
  await page.goto(`http://127.0.0.1:${port}/automations/new?token=${token}`);
  await page.fill('#autoName', 'High risk automation');
  await page.fill('#autoCron', '*/5 * * * *');
  await page.fill('#autoTimezone', 'UTC');
  await page.fill('#autoNL', 'Run a command.');
  await page.fill('#autoScopes', 'exec.run');
  await page.selectOption('#autoPolicy', 'never_ask');
  await page.click('#autoCreate');
  await page.waitForURL((url) => /\/automations\/(?!new(?:\?|$))/.test(url.pathname + url.search));
  const detailUrl = page.url();

  await expect(page.locator('#autoMeta')).toContainText('disabled');

  await page.goto(`http://127.0.0.1:${port}/approvals?token=${token}`);
  await page.click('#tabOther');
  await page.click('button[data-action="approve-automation"]');

  await page.goto(detailUrl);
  await page.click('#autoEnable');
  await expect(page.locator('#autoMeta')).toContainText('next:');

  await page.click('#autoRun');
  await expect(page.locator('#autoRuns')).toContainText('succeeded');
});

test('Webhook trigger idempotency replay creates a single run', async () => {
  const create = await authedFetch('/api/automations', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Webhook idem automation',
      enabled: true,
      trigger: { kind: 'webhook', path: '/hooks/automations/e2e-idem', secretRef: 'secret:e2e', rateLimit: '10/min' },
      actionPlan: { summary: 'demo', steps: ['one'], requestedScopes: [] },
      approvalPolicy: 'never_ask',
    }),
  });
  expect(create.status).toBe(200);
  const created = await create.json();

  const first = await fetch(`http://127.0.0.1:${port}/hooks/automations/e2e-idem`, {
    method: 'POST',
    headers: { 'x-openclaw-token': 'e2e', 'Idempotency-Key': 'replay-me' },
  });
  expect(first.status).toBe(200);

  const replay = await fetch(`http://127.0.0.1:${port}/hooks/automations/e2e-idem`, {
    method: 'POST',
    headers: { 'x-openclaw-token': 'e2e', 'Idempotency-Key': 'replay-me' },
  });
  expect(replay.status).toBe(200);

  const runs = await authedFetch(`/api/automations/${created.automation.id}/runs`);
  expect(runs.status).toBe(200);
  const runsPayload = await runs.json();
  expect((runsPayload.runs || []).length).toBe(1);
});

test('Dry-run → Canvas generated with diff block and pinned=true', async () => {
  const create = await authedFetch('/api/automations', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Dry run e2e',
      enabled: true,
      trigger: { kind: 'schedule', cron: '*/5 * * * *', timezone: 'UTC' },
      actionPlan: { summary: 'simulate', steps: ['compare'], requestedScopes: ['exec.run'] },
      approvalPolicy: 'always_ask',
    }),
  });
  expect(create.status).toBe(200);
  const created = await create.json();

  const approvals = await authedFetch('/api/approvals');
  const approvalsPayload = await approvals.json();
  const pending = (approvalsPayload.approvals || []).find((a: any) => a.subject?.automationId === created.automation.id && a.status === 'pending');
  if (pending) {
    const decide = await authedFetch(`/api/approvals/${pending.id}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision: 'approved' }),
    });
    expect(decide.status).toBe(200);
  }

  const dry = await authedFetch(`/api/automations/${created.automation.id}/dry-run`, { method: 'POST' });
  expect(dry.status).toBe(200);
  const payload = await dry.json();
  expect(payload.canvasId).toBeTruthy();

  const canvas = await authedFetch(`/api/canvas/${payload.canvasId}`);
  expect(canvas.status).toBe(200);
  const canvasPayload = await canvas.json();
  expect(canvasPayload.doc.pinned).toBe(true);
  expect(canvasPayload.doc.blocks.some((b: any) => b.type === 'diff')).toBe(true);
});

test('Webhook alias (/hooks/wake) → approval gate + run + audit visibility', async () => {
  const create = await authedFetch('/api/automations', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Alias e2e',
      enabled: true,
      trigger: { kind: 'webhook', path: '/hooks/automations/alias-e2e', secretRef: 'secret:alias-e2e', rateLimit: '10/min' },
      actionPlan: { summary: 'do high-risk thing', steps: ['run'], requestedScopes: ['exec.run'] },
      approvalPolicy: 'always_ask',
    }),
  });
  expect(create.status).toBe(200);
  const created = await create.json();

  const blocked = await fetch(`http://127.0.0.1:${port}/hooks/wake`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-openclaw-token': 'alias-e2e' },
    body: JSON.stringify({ automationId: created.automation.id }),
  });
  expect(blocked.status).toBe(403);

  const approvals = await authedFetch('/api/approvals');
  const approvalsPayload = await approvals.json();
  const pending = (approvalsPayload.approvals || []).find((a: any) => a.subject?.automationId === created.automation.id && a.status === 'pending');
  expect(Boolean(pending)).toBe(true);

  const decided = await authedFetch(`/api/approvals/${pending.id}/decide`, {
    method: 'POST',
    body: JSON.stringify({ decision: 'approved' }),
  });
  expect(decided.status).toBe(200);

  const run = await fetch(`http://127.0.0.1:${port}/hooks/wake`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-openclaw-token': 'alias-e2e' },
    body: JSON.stringify({ automationId: created.automation.id }),
  });
  expect(run.status).toBe(200);

  const runs = await authedFetch(`/api/automations/${created.automation.id}/runs`);
  const runsPayload = await runs.json();
  expect((runsPayload.runs || []).length).toBe(1);

  const audit = await authedFetch('/api/audit?actionPrefix=automations.webhook_alias_');
  const auditPayload = await audit.json();
  expect((auditPayload.events || []).some((evt: any) => evt.action === 'automations.webhook_alias_invoked')).toBe(true);
});

test('Schedule kind at (near future) → run created → audit visible', async () => {
  const at = new Date(Date.now() + 2000).toISOString();
  const create = await authedFetch('/api/automations', {
    method: 'POST',
    body: JSON.stringify({
      name: 'At e2e',
      enabled: true,
      trigger: { kind: 'at', at, timezone: 'UTC' },
      actionPlan: { summary: 'single run', steps: ['once'], requestedScopes: [] },
      approvalPolicy: 'never_ask',
    }),
  });
  expect(create.status).toBe(200);
  const created = await create.json();

  const start = Date.now();
  let runsCount = 0;
  while (Date.now() - start < 25000) {
    const runs = await authedFetch(`/api/automations/${created.automation.id}/runs`);
    const payload = await runs.json();
    runsCount = (payload.runs || []).length;
    if (runsCount > 0) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  expect(runsCount).toBeGreaterThan(0);

  const audit = await authedFetch(`/api/audit?actionPrefix=automations.run_&target=${encodeURIComponent(created.automation.id)}`);
  const auditPayload = await audit.json();
  expect((auditPayload.events || []).some((evt: any) => evt.action === 'automations.run_started')).toBe(true);
});
