#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const baseUrl = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const outputDir = resolve(process.cwd(), 'docs/ui-audit/results/p1-14-video');
const screenshotDir = resolve(process.cwd(), 'docs/ui-audit/screenshots/p1-14-video');
mkdirSync(outputDir, { recursive: true });
mkdirSync(screenshotDir, { recursive: true });

const cases = [
  { id: 'desktop-light', theme: 'light', viewport: { width: 1440, height: 900 } },
  { id: 'minimum-dark', theme: 'dark', viewport: { width: 1024, height: 700 } },
  { id: 'compact-light-150', theme: 'light', viewport: { width: 683, height: 467 } },
];
const routeExpectations = [
  { model: 'seedance-25-t2v-fal', aspect: true, start: false, end: false, summary: ['5s', '720p'] },
  { model: 'seedance-25-i2v-fal', aspect: false, start: true, end: true, summary: ['source/provider controlled', '720p'] },
  { model: 'happy-horse-i2v-fal', aspect: false, start: true, end: false, summary: ['source/provider controlled', '1080p'] },
  { model: 'kling-v3-pro-t2v-fal', aspect: true, start: false, end: false, summary: ['16:9'] },
  { model: 'aurora-fal', aspect: false, start: true, end: false, summary: ['source/provider controlled', '720p'] },
  { model: 'ltx-23-pro', aspect: true, start: true, end: true, summary: ['16:9', '1080p', '24 fps'] },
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
      localStorage.setItem('recent_projects_v1', '[]');
    }, testCase.theme);
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.locator('[data-studio-action="workspace:video_gen"]').evaluate((element) => element.click());
    await page.getByText('Video Engine', { exact: true }).waitFor({ timeout: 30_000 });
    const select = page.getByText('Video Engine', { exact: true }).locator('..').locator('select');
    const routeResults = [];
    for (const expectation of routeExpectations) {
      await select.selectOption(expectation.model);
      await page.waitForTimeout(100);
      const details = page.locator('details.guides-disclosure');
      if (!(await details.getAttribute('open'))) await details.locator('summary').click();
      const summary = (await page.getByTestId('video-request-summary').innerText()).replace(/\s+/g, ' ');
      const actual = {
        aspect: await page.getByTestId('video-aspect-ratio-controls').count() === 1,
        controlled: await page.getByTestId('video-aspect-ratio-controlled').count() === 1,
        start: await page.getByText('Upload start frame', { exact: true }).count() === 1,
        end: await page.getByText('Upload end frame', { exact: true }).count() === 1,
        summary,
      };
      const failures = [];
      if (actual.aspect !== expectation.aspect) failures.push(`aspect selector ${actual.aspect}, expected ${expectation.aspect}`);
      if (actual.controlled !== !expectation.aspect) failures.push('source/provider-controlled format state is wrong');
      if (actual.start !== expectation.start) failures.push(`start-frame control ${actual.start}, expected ${expectation.start}`);
      if (actual.end !== expectation.end) failures.push(`end-frame control ${actual.end}, expected ${expectation.end}`);
      for (const value of expectation.summary) if (!summary.includes(value)) failures.push(`summary missing ${value}`);
      routeResults.push({ ...expectation, actual, failures });
    }
    const layout = await page.evaluate(() => {
      const root = document.documentElement;
      const workspace = document.querySelector('.studio-workspace');
      const action = document.querySelector('.generation-action-bar');
      const rect = action?.getBoundingClientRect();
      return {
        documentOverflowX: root.scrollWidth - innerWidth,
        workspaceScrolls: workspace ? workspace.scrollHeight > workspace.clientHeight : false,
        actionWidth: rect?.width || 0,
        actionWithinHorizontalViewport: Boolean(rect && rect.left >= -1 && rect.right <= innerWidth + 1),
      };
    });
    await page.screenshot({ path: resolve(screenshotDir, `${testCase.id}.png`), fullPage: false });
    const failures = routeResults.flatMap((entry) => entry.failures.map((failure) => `${entry.model}: ${failure}`));
    if (layout.documentOverflowX > 2) failures.push(`document overflows horizontally by ${layout.documentOverflowX}px`);
    if (!layout.actionWithinHorizontalViewport || layout.actionWidth < 100) failures.push('generation action area is not reachable');
    results.push({ ...testCase, layout, routeResults, failures });
    await context.close();
  }
} finally {
  await browser.close();
}

const report = {
  generatedAt: new Date().toISOString(),
  baseUrl,
  summary: { checks: results.length, routes: results.length * routeExpectations.length, failedChecks: results.filter((entry) => entry.failures.length).length },
  results,
};
writeFileSync(resolve(outputDir, 'video-ui.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-14 video UI: ${report.summary.checks} layouts, ${report.summary.routes} routes, ${report.summary.failedChecks} failed layouts.`);
if (report.summary.failedChecks) {
  for (const result of results.filter((entry) => entry.failures.length)) console.error(result.id, result.failures);
  process.exitCode = 1;
}
