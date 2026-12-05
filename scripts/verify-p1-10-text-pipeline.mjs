#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), 'docs/ui-audit/results/p1-10-text-pipeline');
const SHOT_DIR = resolve(process.cwd(), 'docs/ui-audit/screenshots/p1-10-text-pipeline');
const CASES = [
  { id: 'desktop-light', viewport: { width: 1600, height: 1000 }, theme: 'light' },
  { id: 'desktop-dark', viewport: { width: 1600, height: 1000 }, theme: 'dark' },
  { id: 'minimum-light', viewport: { width: 683, height: 467 }, theme: 'light' },
  { id: 'minimum-dark', viewport: { width: 683, height: 467 }, theme: 'dark' },
];
const fixture = JSON.stringify({ analysis: { mood: 'Tense', visualTheme: 'Natural', pacing: 'Measured', keySymbols: ['gate'] }, shots: [{ shotNumber: 1, sceneNumber: 1, sceneShotNumber: 1, description: 'Hero enters the gate', prompt: 'Wide natural-light view of hero entering the gate', characters: ['Hero'] }] });

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(SHOT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];

for (const testCase of CASES) {
  const context = await browser.newContext({ viewport: testCase.viewport, colorScheme: testCase.theme });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  await page.addInitScript((theme) => {
    localStorage.setItem('ui_theme_v1', theme);
    localStorage.setItem('ui_mode_v1', 'pro');
    localStorage.setItem('studio_onboarding_completed_v1', 'true');
    localStorage.setItem('assistant_intro_v1', 'true');
    localStorage.setItem('assistant_coach_enabled_v1', 'false');
    localStorage.setItem('pipeline_text_provider_v2', JSON.stringify({ providerId: 'gemini-api' }));
  }, testCase.theme);
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByText('Text: Global', { exact: true }).waitFor({ timeout: 60_000 });
  await page.getByText('Text: Global', { exact: true }).click();
  const projectSelect = page.getByLabel('Project text provider');
  const projectOptions = await projectSelect.locator('option').allTextContents();
  await projectSelect.selectOption('local-server');
  const projectStatus = await projectSelect.locator('..').locator('.model-capability-status').textContent();
  const projectHint = await projectSelect.locator('..').innerText();

  const sidebar = page.locator('.app-sidebar, .vside');
  await sidebar.getByText('Settings', { exact: true }).evaluate((element) => element.closest('button')?.click());
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await dialog.waitFor({ timeout: 20_000 });
  await dialog.getByText('Local agents', { exact: true }).first().click();
  const globalSelect = dialog.getByLabel('Pipeline text provider');
  await globalSelect.waitFor({ timeout: 20_000 });
  const globalOptions = await globalSelect.locator('option').allTextContents();
  const globalStatus = await globalSelect.locator('..').locator('.model-capability-status').textContent();
  const settingsLayout = await dialog.evaluate((element) => ({ overflowX: element.scrollWidth - element.clientWidth, width: element.getBoundingClientRect().width }));
  const close = dialog.getByRole('button', { name: /close/i }).first();
  if (await close.count()) await close.click(); else await page.keyboard.press('Escape');

  await page.getByText('Storyboard', { exact: true }).first().click();
  const directorButton = page.getByText('Director', { exact: true }).last();
  if (await directorButton.count()) await directorButton.click();
  const fileInput = page.locator('input[accept*="application/json"]');
  const hasFileInput = (await fileInput.count()) > 0;
  if (hasFileInput) {
    await fileInput.setInputFiles({ name: 'qa-shot-plan.json', mimeType: 'application/json', buffer: Buffer.from(fixture) });
    await page.getByRole('button', { name: /Apply to Storyboard|Apply to .*scene/i }).click();
  }
  const preview = page.getByRole('dialog', { name: 'Review shot-plan changes' });
  const previewVisible = await preview.isVisible().catch(() => false);
  const previewText = previewVisible ? await preview.innerText() : '';
  const bodyLayout = await page.locator('body').evaluate((element) => ({ overflowX: element.scrollWidth - element.clientWidth }));
  await page.screenshot({ path: resolve(SHOT_DIR, `${testCase.id}.png`), fullPage: false });

  const findings = [];
  if (projectOptions.length !== 4 || !projectOptions.some((text) => text.includes('Codex CLI')) || !projectOptions.some((text) => text.includes('Local'))) findings.push('Project selector does not expose global, API, local and agent choices.');
  if (!projectStatus?.includes('Local') || !projectHint.includes('No automatic paid fallback')) findings.push('Project route identity or no-fallback promise is not visible.');
  if (globalOptions.length !== 3 || !globalOptions.some((text) => text.includes('subscription-agent'))) findings.push('Global selector does not expose three labeled connection types.');
  if (!globalStatus?.includes('Gemini API')) findings.push('Global provider/model identity is not visible.');
  if (settingsLayout.overflowX > 1 || bodyLayout.overflowX > 1) findings.push(`Horizontal overflow detected (${settingsLayout.overflowX}/${bodyLayout.overflowX}px).`);
  if (!hasFileInput) findings.push('Director manual shot-plan import is not reachable.');
  if (hasFileInput && !previewVisible) findings.push('Validated manual plan preview did not open.');
  if (previewVisible && (!previewText.includes('Nothing changes until') || !previewText.includes('Apply validated plan'))) findings.push('Preview does not clearly defer mutation until confirmation.');
  if (consoleErrors.some((message) => /same key|uncaught|typeerror/i.test(message))) findings.push(`Console error: ${consoleErrors.join(' | ')}`);
  results.push({ case: testCase.id, projectOptions, projectStatus, globalOptions, globalStatus, settingsLayout, bodyLayout, previewVisible, findings });
  await context.close();
}

await browser.close();
const failedChecks = results.filter((entry) => entry.findings.length).length;
const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, summary: { checks: results.length, failedChecks }, results };
writeFileSync(resolve(OUT_DIR, 'text-pipeline.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-10 text pipeline: ${results.length} checks, ${failedChecks} failures`);
if (failedChecks) process.exitCode = 1;
