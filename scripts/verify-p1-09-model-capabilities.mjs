#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), 'docs/ui-audit/results/p1-09-model-capabilities');
const SHOT_DIR = resolve(process.cwd(), 'docs/ui-audit/screenshots/p1-09-model-capabilities');
const CASES = [
  { id: 'desktop-light', viewport: { width: 1600, height: 1000 }, theme: 'light' },
  { id: 'desktop-dark', viewport: { width: 1600, height: 1000 }, theme: 'dark' },
  { id: 'minimum-light', viewport: { width: 683, height: 467 }, theme: 'light' },
  { id: 'minimum-dark', viewport: { width: 683, height: 467 }, theme: 'dark' },
];

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(SHOT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];

for (const testCase of CASES) {
  const context = await browser.newContext({ viewport: testCase.viewport, colorScheme: testCase.theme });
  const page = await context.newPage();
  await page.addInitScript((theme) => {
    localStorage.setItem('ui_theme_v1', theme);
    localStorage.setItem('ui_mode_v1', 'pro');
    localStorage.setItem('studio_onboarding_completed_v1', 'true');
    localStorage.setItem('assistant_intro_v1', 'true');
    localStorage.setItem('assistant_coach_enabled_v1', 'false');
    localStorage.setItem('startup_preferences_v1', JSON.stringify({ startupWorkspace: 'IMAGES', openLastProject: false }));
  }, testCase.theme);
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const sidebar = page.locator('.app-sidebar, .vside');
  await page.locator('[data-studio-action="workspace:image_gen"]').waitFor({ timeout: 60_000 });

  await page.locator('[data-studio-action="workspace:image_gen"]').click();
  const creativeLabel = page.getByText('Creative Engine', { exact: true });
  await creativeLabel.waitFor({ timeout: 30_000 });
  await creativeLabel.locator('..').locator('.app-input').click();
  const imageStatusCount = await creativeLabel.locator('..').locator('.model-capability-status').count();
  const imageUnverifiedVisible = await creativeLabel.locator('..').getByText('Output not yet verified', { exact: true }).count();

  await page.locator('[data-studio-action="workspace:video_gen"]').click();
  const videoLabel = page.getByText('Video Engine', { exact: true });
  await videoLabel.waitFor({ timeout: 30_000 });
  const videoSelect = videoLabel.locator('..').locator('select');
  const videoOptions = await videoSelect.locator('option').evaluateAll((options) => options.map((option) => ({ value: option.value, text: option.textContent })));
  const videoStatus = await page.locator('.video-model-summary .model-capability-status').textContent();

  // Load the Project Hub and Nodes declarations before opening the consolidated record.
  await page.locator('[data-studio-action="workspace:project"]').first().click();
  await page.waitForTimeout(500);
  await page.locator('[data-studio-action="workspace:nodes"]').click();
  await page.waitForTimeout(500);
  await page.locator('[data-studio-action="workspace:avatar"]').click();
  await page.waitForTimeout(500);
  await sidebar.getByText('Settings', { exact: true }).evaluate((element) => element.closest('button')?.click());
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await dialog.waitFor({ timeout: 20_000 });
  const capabilityDetails = dialog.locator('.model-capability-panel');
  await capabilityDetails.locator('summary').click();
  const rows = capabilityDetails.locator('.model-capability-row');
  const rowCount = await rows.count();
  const projectHubRows = await rows.filter({ hasText: 'project-hub' }).count();
  const nodeRows = await rows.filter({ hasText: 'nodes' }).count();
  const avatarRows = await rows.filter({ hasText: 'avatar-workspace' }).count();
  const statusRows = await rows.locator('.model-capability-status').count();
  const statusStyle = await rows.locator('.model-capability-status').first().evaluate((element) => {
    const style = getComputedStyle(element);
    return { color: style.color, background: style.backgroundColor, display: style.display };
  });
  const layout = await dialog.evaluate((element) => ({ overflowX: element.scrollWidth - element.clientWidth, width: element.getBoundingClientRect().width }));
  await page.screenshot({ path: resolve(SHOT_DIR, `${testCase.id}.png`), fullPage: false });

  const findings = [];
  if (imageStatusCount < 40 || !imageUnverifiedVisible) findings.push('Image catalog does not expose verification state for its choices.');
  if (videoOptions.length < 40) findings.push(`Video selector exposes only ${videoOptions.length} choices.`);
  if (!videoOptions.some((option) => option.value === 'machgen-minimax-h3') || !videoOptions.some((option) => option.value === 'flux-3-t2v-fal')) findings.push('Video selector is missing registered MachGen or FAL models.');
  if (videoStatus !== 'Output not yet verified') findings.push('Selected video model verification state is not visible.');
  if (rowCount < 70 || statusRows !== rowCount) findings.push(`Consolidated record is incomplete (${rowCount} rows, ${statusRows} statuses).`);
  if (!projectHubRows || !nodeRows || !avatarRows) findings.push('Project Hub, Nodes, or Avatar is absent from the shared entry-point record.');
  if (layout.overflowX > 1) findings.push(`Settings capability panel overflows horizontally by ${layout.overflowX}px.`);
  if (statusStyle.display === 'none' || statusStyle.color === statusStyle.background) findings.push('Capability status is not visibly styled.');
  results.push({ case: testCase.id, imageStatusCount, imageUnverifiedVisible, videoOptionCount: videoOptions.length, videoStatus, rowCount, projectHubRows, nodeRows, avatarRows, statusRows, statusStyle, layout, findings });
  await context.close();
}

await browser.close();
const failedChecks = results.filter((entry) => entry.findings.length).length;
const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, summary: { checks: results.length, failedChecks }, results };
writeFileSync(resolve(OUT_DIR, 'model-capabilities.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-09 model capabilities: ${results.length} checks, ${failedChecks} failures`);
if (failedChecks) process.exitCode = 1;
