import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const port = 19003;
const token = 'skill-token';

let proc: ReturnType<typeof spawn>;
let stateDir: string;
let skillDir: string;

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
        { scope: 'net.http', rationale: 'Calls APIs', risk: 'medium' },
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
  await new Promise((r) => setTimeout(r, 800));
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
  await expect(page.locator('#permissionPrompt')).toContainText('Review permissions');

  await page.click('#grantAllow');
  await page.selectOption('#sandbox', 'strict');
  await page.click('#installSkill');

  await expect(page.locator('#skillsList')).toContainText('installed');

  await page.click('#disableSkill');
  await expect(page.locator('#skillsList')).toContainText('disabled');

  await page.click('#removeSkill');
  await expect(page.locator('#skillsList')).toContainText('removed');

  await expect(page.locator('#audit')).toContainText('skills.scan');
  await expect(page.locator('#audit')).toContainText('skills.install');
  await expect(page.locator('#audit')).toContainText('skills.remove');
});
