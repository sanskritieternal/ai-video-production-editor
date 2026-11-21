#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const baseUrl = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const resultDir = resolve('docs/ui-audit/results/p1-22-interchange');
const screenshotDir = resolve('docs/ui-audit/screenshots/p1-22-interchange');
mkdirSync(resultDir, { recursive: true });
mkdirSync(screenshotDir, { recursive: true });
const cases = [
  { id: 'desktop-light', theme: 'light', viewport: { width: 1440, height: 900 } },
  { id: 'desktop-dark', theme: 'dark', viewport: { width: 1440, height: 900 } },
  { id: 'minimum-light', theme: 'light', viewport: { width: 1024, height: 700 } },
  { id: 'compact-dark-150', theme: 'dark', viewport: { width: 683, height: 467 } },
];
const forbidden = ['Ziele', 'Dateiname und Speicherort', 'Vorgabe', 'Benutzerdefiniert', 'Formate', 'Warteschlange', 'Metadaten', 'Allgemein'];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  for (const testCase of cases) {
    const context = await browser.newContext({ viewport: testCase.viewport, colorScheme: testCase.theme });
    const page = await context.newPage();
    await page.addInitScript((theme) => {
      localStorage.setItem('ui_theme_v1', theme);
      localStorage.setItem('ui_mode_v1', 'pro');
      localStorage.setItem('studio_onboarding_completed_v1', 'true');
      localStorage.setItem('assistant_intro_v1', 'true');
      localStorage.setItem('assistant_coach_enabled_v1', 'false');
      localStorage.setItem('startup_preferences_v1', JSON.stringify({ startupWorkspace: 'EXPORT', openLastProject: false }));
      localStorage.setItem('recent_projects_v1', '[]');
    }, testCase.theme);
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-studio-action="workspace:export"]').first().waitFor({ timeout: 30_000 });
    await page.locator('[data-studio-action="workspace:export"]').first().click();
    await page.locator('[data-automation-id="export.destination.select.interchange"]').waitFor({ timeout: 20_000 });
    await page.locator('[data-automation-id="export.destination.select.interchange"]').click();
    const failures = [];
    const bodyText = await page.locator('body').innerText();
    for (const expected of ['FCPXML 1.10 (Final Cut Pro, Resolve)', 'OpenTimelineIO', 'not Premiere Pro', 'target-app import remains unverified']) {
      if (!bodyText.toLowerCase().includes(expected.toLowerCase())) failures.push(`missing ${expected}`);
    }
    for (const text of forbidden) if (bodyText.includes(text)) failures.push(`non-English copy remains: ${text}`);
    const destination = page.locator('[data-automation-id="export.destination.select.interchange"]');
    await destination.focus();
    await page.keyboard.press('Enter');
    if ((await destination.getAttribute('aria-selected')) !== 'true') failures.push('keyboard destination selection failed');
    const layout = await page.evaluate(() => {
      const panels = [...document.querySelectorAll('.xp-panel__scroll')].map((node) => {
        if (!(node instanceof HTMLElement)) return { required: false, moved: true };
        const required = node.scrollHeight > node.clientHeight + 2;
        if (required) node.scrollTop = node.scrollHeight;
        return { required, moved: !required || node.scrollTop > 0 };
      });
      return { theme: document.body.dataset.theme || null, overflowX: document.documentElement.scrollWidth - innerWidth, panels };
    });
    if (layout.theme !== testCase.theme) failures.push(`theme mismatch ${layout.theme}`);
    if (layout.overflowX > 2) failures.push(`horizontal overflow ${layout.overflowX}px`);
    if (layout.panels.some((entry) => entry.required && !entry.moved)) failures.push('required panel cannot scroll');
    await page.screenshot({ path: resolve(screenshotDir, `${testCase.id}.png`) });
    results.push({ ...testCase, layout, failures });
    await context.close();
  }
} finally {
  await browser.close();
}
const report = { generatedAt: new Date().toISOString(), summary: { checks: results.length, failures: results.filter((entry) => entry.failures.length).length }, results };
writeFileSync(resolve(resultDir, 'interchange-ui.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-22 interchange UI: ${results.length} layouts, ${report.summary.failures} failures.`);
for (const result of results.filter((entry) => entry.failures.length)) console.error(result.id, result.failures);
if (report.summary.failures) process.exitCode = 1;
