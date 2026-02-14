import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const port = 21000 + Math.floor(Math.random() * 10000);
const token = 'audit-token';

let proc: ReturnType<typeof spawn>;
let stateDir: string;
let skillDir: string;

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

function resetAuditLog() {
  const auditDir = path.join(stateDir, 'audit');
  const auditFile = path.join(auditDir, 'events.jsonl');
  fs.mkdirSync(auditDir, { recursive: true });
  fs.writeFileSync(auditFile, '');
}

async function seedAuditFlow(page) {
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.fill('#token', token);
  await page.click('#check');

  await page.selectOption('#skillSourceType', 'local');
  await page.fill('#skillSource', skillDir);
  await page.fill('#skillVersion', '1.0.0');
  await page.click('#scanSkill');
  await expect(page.locator('#permissionPrompt')).toContainText('Permission request');

  await page.check('input[data-scope="exec.run"]');
  await page.check('#highConfirm');
  await page.click('#grantAllow');
  await page.selectOption('#sandbox', 'strict');
  await page.click('#installSkill');

  await expect(page.locator('#auditList')).toContainText('skills.scan');
}

test.beforeAll(async () => {
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclaw-e2e-audit-'));
  skillDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-'));
  fs.writeFileSync(
    path.join(skillDir, 'skill.json'),
    JSON.stringify({
      name: 'Audit Skill',
      description: 'Skill used for audit E2E',
      scopes: [
        { scope: 'fs.read', rationale: 'Reads files', risk: 'low' },
        { scope: 'exec.run', rationale: 'Runs commands', risk: 'high' },
      ],
    }),
  );
  fs.writeFileSync(path.join(skillDir, 'index.js'), 'console.log("hi")');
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

test.beforeEach(() => {
  resetAuditLog();
});

test.afterAll(async () => {
  proc.kill();
});

test('audit keyboard open/close drawer', async ({ page }) => {
  await seedAuditFlow(page);

  const firstRow = page.locator('.auditRow').first();
  await firstRow.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#auditDrawer')).toContainText('Audit detail');

  await page.keyboard.press('Escape');
  await expect(page.locator('#auditDrawer')).toBeEmpty();
});

test('group-by-trace toggle and export respects filters', async ({ page }) => {
  await seedAuditFlow(page);

  const baseCount = await page.locator('.auditRow').count();
  await page.evaluate(() => {
    const el = document.querySelector('#auditGroupTrace');
    if (!el) return;
    el.checked = true;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('#auditGroupTrace')).toBeChecked();
  await expect(page.locator('.auditRow')).toHaveCount(1);
  await page.evaluate(() => {
    const el = document.querySelector('#auditGroupTrace');
    if (!el) return;
    el.checked = false;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('#auditGroupTrace')).not.toBeChecked();
  await expect(page.locator('.auditRow')).toHaveCount(baseCount);

  await page.fill('#auditAction', 'skills.');
  await expect(page.locator('#auditList')).toContainText('skills.scan');

  const [downloadUngrouped] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#auditExport'),
  ]);
  const ungroupedPath = await downloadUngrouped.path();
  const ungroupedText = fs.readFileSync(ungroupedPath ?? '', 'utf8');
  const ungrouped = JSON.parse(ungroupedText);
  expect(ungrouped.length).toBeGreaterThan(1);

  await page.evaluate(() => {
    const el = document.querySelector('#auditGroupTrace');
    if (!el) return;
    el.checked = true;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('#auditGroupTrace')).toBeChecked();
  const [downloadGrouped] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#auditExport'),
  ]);
  const groupedPath = await downloadGrouped.path();
  const groupedText = fs.readFileSync(groupedPath ?? '', 'utf8');
  const grouped = JSON.parse(groupedText);
  expect(grouped.length).toBe(1);
});
