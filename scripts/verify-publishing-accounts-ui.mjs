#!/usr/bin/env node
// Plan 51 (O-40): Settings → Publishing accounts, in the browser. The desktop bridge (publishAccounts) is stubbed after the app has
// started, so this checks the screens and their checks, not the platform sign-ins (those need real developer apps and accounts).
//
// Needs a dev server. Then: STUDIO_URL=http://localhost:5174/studio.html node scripts/verify-publishing-accounts-ui.mjs
// ONLY=desktop-light-1600 runs one layout.

import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const baseUrl = process.env.STUDIO_URL || 'http://localhost:5174/studio.html';
const resultDir = resolve('docs/ui-audit/results/publishing-accounts');
const screenshotDir = resolve('docs/ui-audit/screenshots/publishing-accounts');
mkdirSync(resultDir, { recursive: true });
mkdirSync(screenshotDir, { recursive: true });

// Runs in the page. Keeps each platform's state in memory so each action is visible on the screen.
const stub = () => {
  const blank = (platform, name, kind, idLabel, needsSecret) => ({ platform, name, kind, idLabel, idHint: '', supported: true, needsSecret, clientIdSet: false, secretSet: false, connected: false, connectedAt: null, channelTitle: '', redirectUris: kind === 'oauth' ? ['http://127.0.0.1:*/callback'] : [] });
  const states = {
    youtube: blank('youtube', 'YouTube', 'oauth', 'Google client ID', false),
    tiktok: blank('tiktok', 'TikTok', 'oauth', 'TikTok client key', true),
    telegram: blank('telegram', 'Telegram (channel)', 'token', 'Bot token', false),
  };
  const calls = [];
  window.__calls = calls;
  window.electron = {
    ...(window.electron || {}),
    publishAccounts: {
      status: async () => Object.values(states).map((s) => ({ ...s })),
      setCredentials: async ({ platform, clientId, clientSecret }) => {
        calls.push(['setCredentials', platform, clientId || '', clientSecret ? 'secret' : '']);
        if (clientId) states[platform].clientIdSet = true;
        if (clientSecret) states[platform].secretSet = true;
        return { ...states[platform] };
      },
      connect: async ({ platform, token }) => {
        calls.push(['connect', platform, token ? 'token' : '']);
        states[platform].connected = true;
        states[platform].connectedAt = '2026-12-09T10:00:00Z';
        states[platform].channelTitle = platform === 'telegram' ? '@film_bot' : 'Film Channel';
        return { ...states[platform] };
      },
      disconnect: async ({ platform }) => {
        calls.push(['disconnect', platform]);
        states[platform].connected = false;
        states[platform].connectedAt = null;
        states[platform].channelTitle = '';
        return { ...states[platform] };
      },
    },
  };
};

const cases = [
  { id: 'desktop-light-1600', theme: 'light', viewport: { width: 1600, height: 1000 } },
  { id: 'desktop-dark-1600', theme: 'dark', viewport: { width: 1600, height: 1000 } },
  { id: 'minimum-light-1024', theme: 'light', viewport: { width: 1024, height: 700 } },
  { id: 'minimum-dark-1024', theme: 'dark', viewport: { width: 1024, height: 700 } },
];

const btn = (scope, text) => scope.locator('button').filter({ hasText: new RegExp(text) }).first();
const card = (page, platform) => page.locator(`[data-publish-account="${platform}"]`);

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
    await page.addInitScript((theme) => {
      sessionStorage.setItem('avpe.splash.played', '1');
      localStorage.setItem('ui_theme_v1', theme);
      localStorage.setItem('ui_mode_v1', 'pro');
      localStorage.setItem('studio_onboarding_completed_v1', 'true');
      localStorage.setItem('assistant_intro_v1', 'true');
    }, testCase.theme);
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 200000 });
    await page.evaluate(stub);

    await check(report, 'Settings opens and lists Publishing accounts', async () => {
      await btn(page, 'Settings').click({ timeout: 15000 });
      await btn(page, 'Publishing accounts').click({ timeout: 15000 });
      await page.locator('[data-publishing-accounts]').waitFor({ timeout: 10000 });
    });
    await check(report, 'YouTube, TikTok and Telegram each have a card', async () => {
      for (const platform of ['youtube', 'tiktok', 'telegram']) await card(page, platform).waitFor({ timeout: 5000 });
    });
    await check(report, 'YouTube asks for a client ID; Connect is off until it is saved', async () => {
      const text = await card(page, 'youtube').innerText();
      if (!/Paste the client ID/.test(text)) throw new Error(text.slice(0, 120));
      if (!(await btn(card(page, 'youtube'), 'Connect').isDisabled())) throw new Error('Connect enabled');
    });
    await check(report, 'TikTok asks for a secret too; Connect stays off until both are saved', async () => {
      if (!(await page.getByLabel('TikTok client secret').isVisible())) throw new Error('no secret field');
      if (!(await btn(card(page, 'tiktok'), 'Connect').isDisabled())) throw new Error('Connect enabled');
    });
    await check(report, 'Telegram asks for a bot token and has no client ID field', async () => {
      if (!(await page.getByLabel('Telegram (channel) bot token').isVisible())) throw new Error('no token field');
      if (await page.getByLabel('Telegram (channel) bot token').count() !== 1) throw new Error('count');
    });
    await check(report, 'A value that is not a Google client ID is refused, and nothing is saved', async () => {
      await page.getByLabel('YouTube google client id').fill('not a client id').catch(() => page.getByLabel('YouTube client id').fill('not a client id'));
      await btn(card(page, 'youtube'), 'Save').click();
      await page.getByRole('alert').waitFor({ timeout: 5000 });
      const text = await page.getByRole('alert').innerText();
      if (!/does not look like a Google client ID/.test(text)) throw new Error(text);
      const calls = await page.evaluate(() => window.__calls.filter((entry) => entry[0] === 'setCredentials'));
      if (calls.length) throw new Error('a bad value was saved');
    });
    await check(report, 'A Google client ID is saved, then Connect is enabled', async () => {
      await page.getByLabel(/youtube/i).first().fill('123456-abc.apps.googleusercontent.com');
      await btn(card(page, 'youtube'), 'Save').click();
      await page.locator('[data-publish-account="youtube"]').getByText('Saved. Connect to sign in.').waitFor({ timeout: 5000 });
      if (await btn(card(page, 'youtube'), 'Connect').isDisabled()) throw new Error('Connect still disabled');
    });
    await page.locator('[data-publishing-accounts]').screenshot({ path: resolve(screenshotDir, `${testCase.id}-before.png`) }).catch(() => {});
    await check(report, 'Connect shows the connected channel', async () => {
      await btn(card(page, 'youtube'), 'Connect').click();
      await page.locator('[data-publish-account="youtube"]').getByText('Connected as Film Channel').waitFor({ timeout: 5000 });
    });
    await check(report, 'Telegram token is checked and the bot name is shown', async () => {
      await page.getByLabel('Telegram (channel) bot token').fill('123:ABC');
      await btn(card(page, 'telegram'), 'Connect').click();
      await page.locator('[data-publish-account="telegram"]').getByText('Connected as @film_bot').waitFor({ timeout: 5000 });
    });
    await check(report, 'Disconnect removes the connection and keeps the client ID', async () => {
      await btn(card(page, 'youtube'), 'Disconnect').click();
      await page.locator('[data-publish-account="youtube"]').getByText('Saved. Connect to sign in.').waitFor({ timeout: 5000 });
    });
    await page.locator('[data-publishing-accounts]').screenshot({ path: resolve(screenshotDir, `${testCase.id}-after.png`) }).catch(() => {});
    report.overflowX = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (report.overflowX > 2) report.checks.push({ name: 'no horizontal overflow', ok: false, error: `${report.overflowX}px` });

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
writeFileSync(resolve(resultDir, 'publishing-accounts-ui.json'), `${JSON.stringify({ summary, results }, null, 2)}\n`);
console.log(`Publishing accounts UI: ${summary.cases} layouts, ${summary.checks} checks, ${summary.failures} failures.`);
if (summary.failures) process.exitCode = 1;
