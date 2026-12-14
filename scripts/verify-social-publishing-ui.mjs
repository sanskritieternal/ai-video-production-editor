#!/usr/bin/env node
// Plan 51 (APP-467): the Publishing step's platform and schedule panel, and the Distribution page, in the browser.
// The desktop file calls (project load, the package writes, the video picker, the video probe) are stubbed in the page, so this
// checks the screens and their wiring, not the disk. The unit tests cover the disk side (electron/publish-files.test.js).
//
// Needs a dev server: `npx vite --port 5173 --strictPort`. Then:
//   STUDIO_URL=http://localhost:5173/studio.html node scripts/verify-social-publishing-ui.mjs
// Set ONLY=desktop-light-1600 to run one layout.

import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const baseUrl = process.env.STUDIO_URL || 'http://localhost:5173/studio.html';
const resultDir = resolve('docs/ui-audit/results/social-publishing');
const screenshotDir = resolve('docs/ui-audit/screenshots/social-publishing');
mkdirSync(resultDir, { recursive: true });
mkdirSync(screenshotDir, { recursive: true });

const now = Date.now();
// Schedules are set relative to today, so the "overdue" counts do not go stale as the calendar moves on.
const at = (days, hh) => { const d = new Date(now + days * 86_400_000); const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${hh}`; };
const ALPHA = 'C:/films/alpha';
const BETA = 'C:/films/beta';

const storyFor = (path) => {
  if (path === ALPHA) {
    return {
      title: 'Alpha',
      publishDetails: { titles: [], description: 'Most people think Ayurveda is just herbal remedies.', tags: ['ayurveda', 'doshas'], settings: {} },
      publishPlan: {
        platforms: {
          youtube: { chosen: true, scheduledAt: at(3, '18:00'), videoPath: 'C:/films/alpha/final.mp4', video: { seconds: 60, format: 'horizontal', megabytes: 80 } },
          tiktok: { chosen: true, scheduledAt: at(4, '09:00'), videoPath: 'C:/films/alpha/final.mp4', video: { seconds: 30, format: 'vertical', megabytes: 40 } },
        },
      },
    };
  }
  if (path === BETA) {
    return {
      title: 'Beta',
      publishDetails: { titles: [], description: '', tags: [], settings: {} },
      publishPlan: {
        platforms: {
          youtube: { chosen: true, scheduledAt: at(3, '18:00') },
          instagram: { chosen: true, scheduledAt: at(-30, '09:00') },
        },
      },
    };
  }
  return null;
};

// Runs in the page after the app has started. It defines window.electron for the file calls the two screens make.
const stub = ({ alpha, beta, nowMs, storyAlpha, storyBeta }) => {
  const enc = (value) => new TextEncoder().encode(JSON.stringify(value));
  const stories = { [alpha]: storyAlpha, [beta]: storyBeta };
  const writes = [];
  const copies = [];
  window.__writes = writes;
  window.__copies = copies;
  window.electron = {
    project: {
    readProjectFile: async ({ folderPath, relativePath }) => {
      if (relativePath !== 'project.json') return null;
      const story = stories[folderPath];
      return story ? enc({ version: 1, storyBible: story }) : null;
    },
    writeProjectFile: async (payload) => { writes.push(payload.relativePath); return { ok: true }; },
    loadProject: async ({ folderPath }) => {
      const story = stories[folderPath];
      if (!story) throw new Error('not in the stub');
      return { project: { version: 1, storyBible: story, mediaItems: [], references: [], shotPrompts: [] }, recoveredFromBackup: false };
    },
    probeFolder: async () => ({ exists: true }),
    statProject: async () => ({ exists: true, mtimeMs: nowMs, size: 10 }),
    },
    publishFiles: {
      pickVideo: async () => ({ path: `${alpha}/final.mp4`, name: 'final.mp4', bytes: 80_000_000 }),
      copyIntoProject: async (payload) => { copies.push(payload.relativePath); return { ok: true, bytes: 80_000_000 }; },
      writePackage: async (payload) => {
        for (const file of payload.files) writes.push(payload.folder + '/' + file.name);
        if (payload.video) copies.push(payload.folder + '/' + payload.video.name);
        return { ok: true, folder: payload.folder, revision: 1, files: payload.files.map((file) => ({ name: file.name, bytes: file.text.length, sha256: 'x' })), video: payload.video ? { name: payload.video.name, bytes: 80_000_000, mtimeMs: 1, sha256: 'y' } : null, kept: [] };
      },
    },
    analysisTools: {
      probeVideo: async () => ({ ok: true, duration: 60, width: 1920, height: 1080, fps: 25 }),
    },
  };
};

// A button by its visible text. The step buttons carry a description after their name, so a name matches at the start;
// `exact` is for buttons whose whole text is the name.
const btn = (scope, text, exact = false) => scope.locator('button').filter({ hasText: new RegExp(exact ? '^\\s*' + text + '\\s*$' : text) }).first();

const cases = [
  { id: 'desktop-light-1600', theme: 'light', viewport: { width: 1600, height: 1000 } },
  { id: 'desktop-dark-1600', theme: 'dark', viewport: { width: 1600, height: 1000 } },
  { id: 'minimum-light-1024', theme: 'light', viewport: { width: 1024, height: 700 } },
  { id: 'minimum-dark-1024', theme: 'dark', viewport: { width: 1024, height: 700 } },
];

const check = async (report, name, fn) => {
  try {
    await fn();
    report.checks.push({ name, ok: true });
  } catch (error) {
    report.checks.push({ name, ok: false, error: error instanceof Error ? error.message.split('\n')[0] : String(error) });
  }
};

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];

try {
  for (const testCase of cases.filter((entry) => !process.env.ONLY || entry.id === process.env.ONLY)) {
    const context = await browser.newContext({ viewport: testCase.viewport, colorScheme: testCase.theme });
    const page = await context.newPage();
    const report = { ...testCase, checks: [] };
    await page.addInitScript(({ theme, recent }) => {
      sessionStorage.setItem('avpe.splash.played', '1');
      localStorage.setItem('ui_theme_v1', theme);
      localStorage.setItem('ui_mode_v1', 'pro');
      localStorage.setItem('studio_onboarding_completed_v1', 'true');
      localStorage.setItem('assistant_intro_v1', 'true');
      localStorage.setItem('recent_projects_v1', JSON.stringify(recent));
    }, {
      theme: testCase.theme,
      recent: [
        { path: ALPHA, name: 'Alpha', lastOpened: new Date(now).toISOString() },
        { path: BETA, name: 'Beta', lastOpened: new Date(now - 60_000).toISOString() },
      ],
    });
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 200000 });
    await btn(page, 'Distribution').waitFor({ timeout: 60000 });
    // The stub is added once the app has started; each screen reads it when it acts.
    await page.evaluate(stub, { alpha: ALPHA, beta: BETA, nowMs: now, storyAlpha: storyFor(ALPHA), storyBeta: storyFor(BETA) });

    // Part B: the Distribution page, from the sidebar.
    await check(report, 'Distribution opens from the sidebar', async () => {
      await btn(page, 'Distribution').click({ timeout: 10000 });
      await page.locator('[data-distribution]').waitFor({ timeout: 10000 });
    });
    await check(report, 'Distribution lists the chosen platforms of both projects', async () => {
      await page.locator('[data-queue-item]').first().waitFor({ timeout: 10000 });
      const rows = await page.locator('[data-queue-item]').count();
      if (rows !== 4) throw new Error(`expected 4 queue rows, found ${rows}`);
    });
    await check(report, 'Distribution counts the overdue item and the not-ready item', async () => {
      const summary = await page.getByLabel('Queue summary').innerText();
      if (!/1 overdue/.test(summary)) throw new Error(`summary: ${summary}`);
      if (!/1 not ready/.test(summary)) throw new Error(`summary: ${summary}`);
    });
    await check(report, 'Two projects on one platform at one time are flagged', async () => {
      const text = await page.locator('[data-distribution]').innerText();
      if (!/same time as another item/.test(text)) throw new Error('no conflict note');
    });
    await page.screenshot({ path: resolve(screenshotDir, `${testCase.id}-distribution.png`) }).catch(() => {});
    report.distributionOverflowX = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (report.distributionOverflowX > 2) report.checks.push({ name: 'no horizontal overflow on Distribution', ok: false, error: `${report.distributionOverflowX}px` });

    // Part A: open Alpha from the Projects list and go to its Publishing step.
    await check(report, 'Alpha opens from the Projects list', async () => {
      await btn(page, 'Projects').click({ timeout: 10000 });
      await btn(page, 'Open', true).click({ timeout: 10000 });
    });
    await check(report, 'Publishing step shows the platforms panel', async () => {
      await btn(page, 'Publishing').click({ timeout: 10000 });
      await page.locator('[data-publish-plan]').waitFor({ timeout: 10000 });
    });
    await check(report, 'The saved YouTube choice is ticked and shows its checklist', async () => {
      if (!(await page.getByLabel('Post to YouTube').isChecked())) throw new Error('YouTube not ticked');
      const text = await page.getByLabel('YouTube checklist').innerText();
      if (!/Video chosen/.test(text) || !/Time set/.test(text)) throw new Error(`checklist: ${text}`);
    });
    await check(report, 'Choosing a video reads its length and shape', async () => {
      await page.getByLabel('Post to Instagram (Reels)').check();
      await btn(page.locator('[data-platform="instagram"]'), 'Choose video').click();
      await page.locator('[data-platform="instagram"]').getByText('final.mp4').first().waitFor({ timeout: 10000 });
      const text = await page.locator('[data-platform="instagram"]').innerText();
      if (!/60 s/.test(text) || !/horizontal/.test(text)) throw new Error(`video facts not shown: ${text}`);
    });
    await check(report, 'Instagram says it works best vertical', async () => {
      const text = await page.locator('[data-platform="instagram"]').innerText();
      if (!/works best vertical/.test(text)) throw new Error(`no shape warning: ${text}`);
    });
    await check(report, 'Export writes the readme and the video into Export/youtube', async () => {
      await btn(page.locator('[data-platform="youtube"]'), 'Export package').click();
      await page.waitForFunction(() => (window.__writes || []).includes('Export/youtube/readme.md'), null, { timeout: 10000 });
      const writes = await page.evaluate(() => window.__writes);
      if (!writes.includes('Export/youtube/caption.txt')) throw new Error(`writes: ${writes.join(', ')}`);
      const copies = await page.evaluate(() => window.__copies);
      if (!copies.some((path) => path.startsWith('Export/youtube/'))) throw new Error(`copies: ${copies.join(', ')}`);
    });
    await check(report, 'Mark uploaded and undo it', async () => {
      const row = page.locator('[data-platform="tiktok"]');
      await btn(row, 'Mark uploaded').click();
      await btn(row, 'Not uploaded yet').waitFor({ timeout: 5000 });
      await btn(row, 'Not uploaded yet').click();
      await btn(row, 'Mark uploaded').waitFor({ timeout: 5000 });
    });
    await page.locator('[data-publish-plan]').screenshot({ path: resolve(screenshotDir, `${testCase.id}-publishing.png`), timeout: 5000 }).catch(() => {});
    report.publishingOverflowX = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (report.publishingOverflowX > 2) report.checks.push({ name: 'no horizontal overflow on Publishing', ok: false, error: `${report.publishingOverflowX}px` });

    report.failures = report.checks.filter((entry) => !entry.ok).length;
    for (const entry of report.checks) console.log(`${entry.ok ? 'ok  ' : 'FAIL'} ${testCase.id}: ${entry.name}${entry.ok ? '' : ' - ' + entry.error}`);
    results.push(report);
    await context.close();
  }
} finally {
  await browser.close();
}

const summary = {
  generatedAt: new Date().toISOString(),
  cases: results.length,
  checks: results.reduce((total, report) => total + report.checks.length, 0),
  failures: results.reduce((total, report) => total + report.failures, 0),
};
writeFileSync(resolve(resultDir, 'social-publishing-ui.json'), `${JSON.stringify({ summary, results }, null, 2)}\n`);
console.log(`Plan 51 social publishing UI: ${summary.cases} layouts, ${summary.checks} checks, ${summary.failures} failures.`);
if (summary.failures) process.exitCode = 1;
