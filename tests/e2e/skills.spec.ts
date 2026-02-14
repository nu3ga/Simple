import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const port = 20000 + Math.floor(Math.random() * 10000);
const token = 'skill-token';

let proc: ReturnType<typeof spawn>;
let stateDir: string;
let skillDir: string;

async function waitForHealth() {
  for (let i = 0; i < 20; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('gateway_not_ready');
}

test.beforeAll(async () => {
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclaw-e2e-'));
  skillDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-'));
  fs.writeFileSync(
    path.join(skillDir, 'skill.json'),
    JSON.stringify({
      name: 'Scan Skill',
      description: 'Skill used for E2E',
      scopes: [
        { scope: 'fs.read', rationale: 'Reads files', risk: 'low' },
        { scope: 'net.connect', rationale: 'Calls APIs', risk: 'medium' },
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

test.afterAll(async () => {
  proc.kill();
});

test('scan -> permissions -> sandbox -> install -> disable/remove -> audit', async ({ page }) => {
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.fill('#token', token);
  await page.click('#check');

  await page.selectOption('#skillSourceType', 'local');
  await page.fill('#skillSource', skillDir);
  await page.fill('#skillVersion', '1.0.0');
  await page.click('#scanSkill');

  await expect(page.locator('#riskCard')).toContainText('Security check');
  await expect(page.locator('#permissionPrompt')).toContainText('Permission request');
  await expect(page.locator('#effectivePolicy')).toContainText('Effective access');

  await page.check('input[data-scope="exec.run"]');
  await expect(page.locator('#highImpactConfirm')).toContainText('high-impact');
  await page.check('#highConfirm');
  await expect(page.locator('#effectiveResult')).toContainText('Allowed');
  await page.click('#grantAllow');
  await page.selectOption('#sandbox', 'strict');
  await page.click('#installSkill');

  await expect(page.locator('#skillsList')).toContainText('installed');

  await page.click('#disableSkill');
  await expect(page.locator('#skillsList')).toContainText('disabled');

  await page.click('#removeSkill');
  await expect(page.locator('#skillsList')).toContainText('removed');

  await expect(page.locator('#auditList')).toContainText('skills.scan');
  await expect(page.locator('#auditList')).toContainText('skills.install');

  await page.click('.auditRow');
  await expect(page.locator('#auditDrawer')).toContainText('Trace timeline');
});
