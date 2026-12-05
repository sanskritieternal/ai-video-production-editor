#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const baseUrl = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const outputDir = resolve(process.cwd(), 'docs/ui-audit/results/p1-11-provider-output');
const screenshotDir = resolve(process.cwd(), 'docs/ui-audit/screenshots/p1-11-provider-output');
const cases = [
  { id: 'desktop-light', width: 1600, height: 1000, theme: 'light' },
  { id: 'desktop-dark', width: 1600, height: 1000, theme: 'dark' },
  { id: 'minimum-light', width: 683, height: 467, theme: 'light' },
  { id: 'minimum-dark', width: 683, height: 467, theme: 'dark' },
];
const allowed = new Set(['live-output-verified', 'fixture-tested', 'integrated-unverified', 'blocked-provider-configuration', 'blocked-local-setup', 'unsupported']);
mkdirSync(outputDir, { recursive: true });
mkdirSync(screenshotDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
let inventory = [];

for (const testCase of cases) {
  const context = await browser.newContext({ viewport: { width: testCase.width, height: testCase.height }, colorScheme: testCase.theme });
  const page = await context.newPage();
  await page.addInitScript((theme) => {
    localStorage.setItem('ui_theme_v1', theme);
    localStorage.setItem('ui_mode_v1', 'pro');
    localStorage.setItem('studio_onboarding_completed_v1', 'true');
    localStorage.setItem('assistant_intro_v1', 'true');
    localStorage.setItem('assistant_coach_enabled_v1', 'false');
  }, testCase.theme);
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.locator('[data-studio-action="workspace:project"]').first().waitFor({ timeout: 60_000 });
  for (const action of ['workspace:project', 'workspace:image_gen', 'workspace:video_gen', 'workspace:nodes', 'workspace:avatar', 'workspace:world_gen', 'workspace:sound']) {
    const button = page.locator(`[data-studio-action="${action}"]`).first();
    if (await button.count()) { await button.evaluate((element) => element.click()); await page.waitForTimeout(150); }
  }
  await page.locator('.app-sidebar, .vside').getByText('Settings', { exact: true }).evaluate((element) => element.closest('button')?.click());
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  const details = dialog.locator('.model-capability-panel');
  await details.locator('summary').click();
  const rows = details.locator('.model-capability-row');
  const items = await rows.evaluateAll((elements) => elements.map((element) => ({
    key: element.getAttribute('data-model-key'),
    gate: element.getAttribute('data-output-gate'),
    availability: element.getAttribute('data-runtime-availability'),
    hasEvidence: element.getAttribute('data-has-evidence') === 'true',
    text: element.textContent?.replace(/\s+/g, ' ').trim() || '',
  })));
  if (!inventory.length) inventory = items;
  const summaryText = await details.locator('.model-capability-panel__intro').nth(1).textContent();
  const layout = await dialog.evaluate((element) => ({ overflowX: element.scrollWidth - element.clientWidth }));
  const findings = [];
  if (items.length < 70) findings.push(`Only ${items.length} advertised routes were inventoried.`);
  if (new Set(items.map((item) => item.key)).size !== items.length) findings.push('Duplicate capability keys are visible.');
  if (items.some((item) => !allowed.has(item.gate))) findings.push('One or more routes lack a valid output-gate state.');
  if (items.some((item) => !['ready', 'needs-provider-configuration', 'needs-local-setup', 'unavailable'].includes(item.availability))) findings.push('One or more routes lack a runtime configuration state.');
  if (items.some((item) => item.gate === 'live-output-verified' && !item.hasEvidence)) findings.push('A live-output claim has no evidence metadata.');
  if (!items.some((item) => item.gate?.startsWith('blocked-'))) findings.push('Configuration/setup-blocked routes are not distinguished.');
  if (!items.some((item) => item.gate === 'fixture-tested')) findings.push('Fixture-tested routes are not distinguished.');
  if (!items.some((item) => item.gate === 'integrated-unverified')) findings.push('Integrated but unverified routes are not distinguished.');
  if (!summaryText?.includes('live verified') || !summaryText.includes('blocked')) findings.push('Verification summary is missing.');
  if (layout.overflowX > 1) findings.push(`Settings overflows horizontally by ${layout.overflowX}px.`);
  await page.screenshot({ path: resolve(screenshotDir, `${testCase.id}.png`), fullPage: false });
  results.push({ id: testCase.id, rowCount: items.length, summaryText, layout, findings });
  await context.close();
}
await browser.close();
const failedChecks = results.filter((entry) => entry.findings.length).length;
const report = { generatedAt: new Date().toISOString(), baseUrl, summary: { checks: results.length, failedChecks, routes: inventory.length }, results, inventory };
writeFileSync(resolve(outputDir, 'provider-inventory.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-11 provider inventory: ${results.length} checks, ${inventory.length} routes, ${failedChecks} failures`);
if (failedChecks) process.exitCode = 1;
