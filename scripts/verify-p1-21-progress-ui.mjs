#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const baseUrl = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const resultDir = resolve('docs/ui-audit/results/p1-21-progress');
const screenshotDir = resolve('docs/ui-audit/screenshots/p1-21-progress');
mkdirSync(resultDir, { recursive: true });
mkdirSync(screenshotDir, { recursive: true });
const cases = [
  { id: 'desktop-light', theme: 'light', viewport: { width: 1440, height: 900 } },
  { id: 'desktop-dark', theme: 'dark', viewport: { width: 1440, height: 900 } },
  { id: 'minimum-light', theme: 'light', viewport: { width: 1024, height: 700 } },
  { id: 'compact-dark-150', theme: 'dark', viewport: { width: 683, height: 467 } },
];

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
      localStorage.setItem('startup_preferences_v1', JSON.stringify({ startupWorkspace: 'PROJECT', openLastProject: false }));
      localStorage.setItem('recent_projects_v1', '[]');
    }, testCase.theme);
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    const grid = page.locator('.project-hub__progress-grid');
    await grid.waitFor({ timeout: 30_000 });
    // The splash intentionally remains above the already-mounted Studio briefly.
    // Test keyboard behavior only after that real startup boundary has yielded.
    await page.waitForTimeout(2500);
    const failures = [];
    const cards = grid.locator('.project-hub__progress-card');
    if (await cards.count() !== 3) failures.push(`expected 3 progress cards, found ${await cards.count()}`);
    const text = await grid.innerText();
    for (const expected of ['Setup', 'Setup in progress', 'Production', 'Production not measurable', 'Delivery', 'Delivery not applicable yet']) {
      if (!text.includes(expected)) failures.push(`missing ${expected}`);
    }
    if (/100%.*complete/i.test(text)) failures.push('empty project falsely claims completion');
    await cards.filter({ hasText: 'Setup' }).focus();
    await page.keyboard.press('Enter');
    if (!(await page.locator('[data-studio-action="project-phase:concept"]').getAttribute('class'))?.includes('active')) failures.push('Setup keyboard drill-down did not open Concept');
    await cards.filter({ hasText: 'Production' }).focus();
    await page.keyboard.press('Space');
    if (!(await page.locator('[data-studio-action="project-phase:filming"]').getAttribute('class'))?.includes('active')) failures.push('Production keyboard drill-down did not open Filming');
    await cards.filter({ hasText: 'Delivery' }).focus();
    await page.keyboard.press('Enter');
    await page.locator('[data-studio-action="workspace:export"][aria-current="page"]').waitFor({ timeout: 10_000 }).catch(() => failures.push('Delivery drill-down did not open Export'));
    await page.locator('[data-studio-action="workspace:project"]').click();
    await grid.waitFor();
    const layout = await page.evaluate(() => {
      const scroll = document.querySelector('.project-hub__scroll');
      if (scroll instanceof HTMLElement) scroll.scrollTop = Math.min(300, scroll.scrollHeight - scroll.clientHeight);
      return {
        theme: document.body.dataset.theme || null,
        overflowX: document.documentElement.scrollWidth - innerWidth,
        pageScrollable: scroll instanceof HTMLElement ? scroll.scrollHeight <= scroll.clientHeight + 2 || scroll.scrollTop > 0 : false,
      };
    });
    if (layout.theme !== testCase.theme) failures.push(`theme mismatch: ${layout.theme}`);
    if (layout.overflowX > 2) failures.push(`horizontal overflow ${layout.overflowX}px`);
    if (!layout.pageScrollable) failures.push('Project Hub cannot scroll at this layout');
    await page.screenshot({ path: resolve(screenshotDir, `${testCase.id}.png`), fullPage: false });
    results.push({ ...testCase, layout, failures });
    await context.close();
  }
} finally {
  await browser.close();
}
const report = { generatedAt: new Date().toISOString(), summary: { checks: results.length, failures: results.filter((entry) => entry.failures.length).length }, results };
writeFileSync(resolve(resultDir, 'progress-ui.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-21 progress UI: ${results.length} layouts, ${report.summary.failures} failures.`);
for (const result of results.filter((entry) => entry.failures.length)) console.error(result.id, result.failures);
if (report.summary.failures) process.exitCode = 1;
