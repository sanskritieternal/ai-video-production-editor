#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), process.env.P1_05_INTERACTION_OUT || 'docs/ui-audit/results/p1-05-responsive/interactions');
const ALL_TARGETS = ['project', 'microdrama', 'notebooklm', 'sound', 'edit', 'photo', 'compositing', 'post', 'export'];
const targetFilter = (process.env.P1_05_INTERACTION_ONLY || '').split(',').map((value) => value.trim()).filter(Boolean);
const TARGETS = targetFilter.length ? ALL_TARGETS.filter((value) => targetFilter.includes(value)) : ALL_TARGETS;
const ALL_SCENARIOS = [
  { id: 'minimum-window', viewport: { width: 1024, height: 700 } },
  { id: 'minimum-150', viewport: { width: 683, height: 467 } },
];
const scenarioFilter = (process.env.P1_05_INTERACTION_SCENARIOS || '').split(',').map((value) => value.trim()).filter(Boolean);
const SCENARIOS = scenarioFilter.length ? ALL_SCENARIOS.filter((value) => scenarioFilter.includes(value.id)) : ALL_SCENARIOS;
const themeFilter = (process.env.P1_05_INTERACTION_THEMES || 'light,dark').split(',').map((value) => value.trim()).filter(Boolean);
mkdirSync(OUT_DIR, { recursive: true });

const inspect = async (page, scopeSelector = 'body') => page.evaluate((selector) => {
  const root = document.querySelector(selector) || document.body;
  const controls = [...root.querySelectorAll('button, input, textarea, select, a[href], [role="button"], [role="tab"], [role="checkbox"], [role="switch"]')];
  const visible = (element) => {
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.05 && box.width > 1 && box.height > 1;
  };
  const hasScrollOwner = (element, axis) => {
    let node = element.parentElement;
    while (node && node !== document.body) {
      const style = getComputedStyle(node);
      const value = axis === 'x' ? style.overflowX : style.overflowY;
      if (/(auto|scroll)/.test(value)) return true;
      node = node.parentElement;
    }
    return false;
  };
  const failures = controls.filter(visible).flatMap((element) => {
    const box = element.getBoundingClientRect();
    const outsideX = box.left < -2 || box.right > innerWidth + 2;
    const outsideY = box.top < -2 || box.bottom > innerHeight + 2;
    if ((!outsideX || hasScrollOwner(element, 'x')) && (!outsideY || hasScrollOwner(element, 'y'))) return [];
    return [{ label: String(element.getAttribute('aria-label') || element.getAttribute('title') || element.textContent || element.tagName).replace(/\s+/g, ' ').trim().slice(0, 100), left: Math.round(box.left), top: Math.round(box.top), right: Math.round(box.right), bottom: Math.round(box.bottom) }];
  });
  return { controlCount: controls.filter(visible).length, failures };
}, scopeSelector);

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const checks = [];
const resetSharedScroll = (page) => page.evaluate(() => {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  document.getElementById('root')?.scrollTo(0, 0);
  document.querySelector('.app-shell')?.scrollTo(0, 0);
  document.querySelector('.app-frame')?.scrollTo(0, 0);
  document.querySelector('.app-main-surface')?.scrollTo(0, 0);
});
for (const scenario of SCENARIOS) {
  for (const theme of ['light', 'dark'].filter((value) => themeFilter.includes(value))) {
    const context = await browser.newContext({ viewport: scenario.viewport, colorScheme: theme });
    const page = await context.newPage();
    await page.addInitScript((selectedTheme) => {
      localStorage.setItem('ui_theme_v1', selectedTheme);
      localStorage.setItem('studio_onboarding_completed_v1', 'true');
      localStorage.setItem('ui_mode_v1', 'pro');
      localStorage.setItem('studio_sidebar_collapsed_v1', 'false');
      localStorage.setItem('recent_projects_v1', '[]');
    }, theme);
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.locator('[data-studio-action^="workspace:"]').first().waitFor({ timeout: 20_000 });

    for (const workspace of TARGETS) {
      let action = page.locator(`[data-studio-action="workspace:${workspace}"]`).first();
      if (await action.count() === 0) continue;
      await action.evaluate((element) => element.click());
      await page.waitForTimeout(250);
      await resetSharedScroll(page);
      const tabs = page.locator('.app-main-surface [role="tab"]:visible:not(:disabled)');
      const handles = await tabs.elementHandles();
      const reachable = [];
      for (const handle of handles) {
        const inViewport = await handle.evaluate((element) => {
          const box = element.getBoundingClientRect();
          return box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth;
        }).catch(() => false);
        if (inViewport) reachable.push(handle);
      }
      const count = Math.min(reachable.length, 16);
      if (!count) checks.push({ scenario: scenario.id, theme, workspace, state: 'default', ...(await inspect(page)) });
      for (let index = 0; index < count; index += 1) {
        const tab = reachable[index];
        const label = String(await tab.getAttribute('aria-label') || await tab.textContent() || `tab-${index}`).replace(/\s+/g, ' ').trim().slice(0, 80);
        // Dispatch through the DOM so the verifier does not introduce a false
        // layout shift by auto-scrolling nested editor panes before clicking.
        await tab.evaluate((element) => element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }))).catch(() => {});
        await page.waitForTimeout(120);
        await resetSharedScroll(page);
        checks.push({ scenario: scenario.id, theme, workspace, state: `tab:${label}`, ...(await inspect(page)) });
      }
    }

    const settings = page.locator('.app-sidebar__item--utility, .vside [title="Settings & API keys"]').first();
    if (await settings.count()) {
      await settings.evaluate((element) => element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })));
      await page.waitForTimeout(250);
      await resetSharedScroll(page);
      const settingsRoot = page.locator('.settings').first();
      if (await settingsRoot.count()) {
        const sections = page.locator('.settings__list button:visible:not(:disabled)');
        const sectionCount = Math.min(await sections.count(), 12);
        for (let index = 0; index < sectionCount; index += 1) {
          const current = page.locator('.settings__list button:visible:not(:disabled)').nth(index);
          const label = String(await current.textContent() || `section-${index}`).replace(/\s+/g, ' ').trim().slice(0, 80);
          await current.evaluate((element) => element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })));
          await page.waitForTimeout(100);
          await resetSharedScroll(page);
          checks.push({ scenario: scenario.id, theme, workspace: 'settings', state: `section:${label}`, ...(await inspect(page, '.settings')) });
        }
        const close = page.getByRole('button', { name: /close settings/i }).first();
        if (await close.count()) await close.evaluate((element) => element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })));
      }
    }
    await context.close();
  }
}
await browser.close();

const failures = checks.filter((entry) => entry.failures.length);
const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, checks, summary: { checks: checks.length, failedChecks: failures.length, controlsInspected: checks.reduce((sum, entry) => sum + entry.controlCount, 0) } };
writeFileSync(resolve(OUT_DIR, 'interaction-verification.json'), `${JSON.stringify(report, null, 2)}\n`);
writeFileSync(resolve(OUT_DIR, 'interaction-failures.json'), `${JSON.stringify(failures, null, 2)}\n`);
console.log(`P1-05 interaction verification: ${JSON.stringify(report.summary)}`);
if (failures.length) process.exitCode = 1;
