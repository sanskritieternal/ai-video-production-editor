#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const baseUrl = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const resultDir = resolve('docs/ui-audit/results/p1-19-scribe');
const screenshotDir = resolve('docs/ui-audit/screenshots/p1-19-scribe');
mkdirSync(resultDir, { recursive: true }); mkdirSync(screenshotDir, { recursive: true });
const tempScreenshotDir = mkdtempSync(join(tmpdir(), 'p1-19-ui-'));
const cases = [
  { id: 'desktop-light', theme: 'light', viewport: { width: 1440, height: 900 } },
  { id: 'desktop-dark', theme: 'dark', viewport: { width: 1440, height: 900 } },
  { id: 'minimum-light', theme: 'light', viewport: { width: 1024, height: 700 } },
  { id: 'compact-dark-150', theme: 'dark', viewport: { width: 683, height: 467 } },
];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  for (const c of cases) {
    const context = await browser.newContext({ viewport: c.viewport, colorScheme: c.theme });
    const page = await context.newPage();
    await page.addInitScript(({ theme }) => {
      localStorage.setItem('ui_theme_v1', theme); localStorage.setItem('ui_mode_v1', 'pro');
      localStorage.setItem('studio_onboarding_completed_v1', 'true'); localStorage.setItem('assistant_intro_v1', 'true');
      localStorage.setItem('elevenlabs_api_key', 'qa-secret-not-visible'); localStorage.setItem('transcription_provider_v1', 'elevenlabs-scribe-v3');
    }, c);
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    const failures = [];
    const settings = page.locator('button[title="Settings & API keys"]');
    await settings.waitFor({ timeout: 45000 }).catch(() => undefined);
    if (!(await settings.count())) failures.push('Settings control missing'); else await settings.evaluate((element) => element.click());
    await page.locator('[data-automation-id="settings.ai.tab.defaults"]').click({ timeout: 30000 });
    const field = page.getByTestId('transcription-provider-setting');
    await field.waitFor({ timeout: 30000 }).catch(() => failures.push('transcription setting missing'));
    if (await field.count()) {
      if ((await field.locator('select').inputValue()) !== 'elevenlabs-scribe-v3') failures.push('saved Scribe selection missing');
      const text = await field.innerText();
      if (!text.includes('Configured for release-gate evaluation') || !text.includes('output not yet live verified')) failures.push('evaluation readiness not visible');
      if (text.includes('qa-secret-not-visible')) failures.push('credential leaked');
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 2) failures.push(`horizontal overflow ${overflow}px`);
    const scrollable = await page.evaluate(() => { const el = document.querySelector('.settings__scroll'); if (!(el instanceof HTMLElement)) return false; el.scrollTo({ top: el.scrollHeight, behavior: 'instant' }); return el.scrollHeight <= el.clientHeight + 2 || el.scrollTop > 0; });
    if (!scrollable) failures.push('Settings cannot scroll');
    await page.screenshot({ path: resolve(tempScreenshotDir, `${c.id}.png`) });
    if (await field.count()) await field.screenshot({ path: resolve(tempScreenshotDir, `${c.id}-transcription-setting.png`) });
    results.push({ ...c, overflow, failures }); await context.close();
  }
} finally { await browser.close(); }
for (const c of cases) {
  copyFileSync(resolve(tempScreenshotDir, `${c.id}.png`), resolve(screenshotDir, `${c.id}.png`));
  if (results.find((result) => result.id === c.id && !result.failures.includes('transcription setting missing'))) copyFileSync(resolve(tempScreenshotDir, `${c.id}-transcription-setting.png`), resolve(screenshotDir, `${c.id}-transcription-setting.png`));
}
rmSync(tempScreenshotDir, { recursive: true, force: true });
const report = { generatedAt: new Date().toISOString(), summary: { checks: results.length, failures: results.filter((item) => item.failures.length).length }, results };
writeFileSync(resolve(resultDir, 'model-ui.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`P1-19 Scribe UI: ${results.length} layouts, ${report.summary.failures} failures.`);
for (const result of results.filter((item) => item.failures.length)) console.error(result.id, result.failures);
if (report.summary.failures) process.exitCode = 1;
