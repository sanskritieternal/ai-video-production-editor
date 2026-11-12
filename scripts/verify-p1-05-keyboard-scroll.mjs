#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), process.env.P1_05_KEYBOARD_OUT || 'docs/ui-audit/results/p1-05-responsive/keyboard-scroll-final');
const TARGETS = ['team', 'nodes', 'set_design', 'scene_map', 'edit', 'photo', 'compositing', 'post', 'export'];
const SCENARIOS = [
  { id: 'minimum-window', viewport: { width: 1024, height: 700 } },
  { id: 'minimum-150', viewport: { width: 683, height: 467 } },
];
const THEMES = ['light', 'dark'];
const INTERACTIVE = 'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [role="button"]:not([aria-disabled="true"]), [role="tab"]:not([aria-disabled="true"])';

mkdirSync(OUT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const checks = [];

for (const scenario of SCENARIOS) {
  for (const theme of THEMES) {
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
      const action = page.locator(`[data-studio-action="workspace:${workspace}"]`).first();
      if (await action.count() === 0) continue;
      await action.evaluate((element) => element.click());
      await page.waitForTimeout(250);

      const controls = page.locator(`.app-main-surface ${INTERACTIVE}:visible`);
      const controlCount = await controls.count();
      let keyboardFocus = false;
      let focusedBefore = '';
      let focusedAfter = '';
      if (controlCount > 0) {
        await controls.first().focus();
        focusedBefore = await page.evaluate(() => String(document.activeElement?.getAttribute('aria-label') || document.activeElement?.getAttribute('title') || document.activeElement?.textContent || document.activeElement?.tagName || '').replace(/\s+/g, ' ').trim().slice(0, 100));
        await page.keyboard.press('Tab');
        const focusResult = await page.evaluate(() => {
          const element = document.activeElement;
          if (!element || element === document.body) return { label: '', visible: false };
          const style = getComputedStyle(element);
          const box = element.getBoundingClientRect();
          return {
            label: String(element.getAttribute('aria-label') || element.getAttribute('title') || element.textContent || element.tagName).replace(/\s+/g, ' ').trim().slice(0, 100),
            visible: style.display !== 'none' && style.visibility !== 'hidden' && box.width > 1 && box.height > 1,
          };
        });
        focusedAfter = focusResult.label;
        keyboardFocus = focusResult.visible && focusedAfter !== focusedBefore;
      }

      const scrolling = await page.evaluate(() => {
        const root = document.querySelector('.app-main-surface');
        if (!root) return { candidates: 0, exercised: false };
        const candidates = [...root.querySelectorAll('*')].filter((element) => {
          const style = getComputedStyle(element);
          const vertical = /(auto|scroll)/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 4;
          const horizontal = /(auto|scroll)/.test(style.overflowX) && element.scrollWidth > element.clientWidth + 4;
          return vertical || horizontal;
        });
        for (const element of candidates) {
          const oldTop = element.scrollTop;
          const oldLeft = element.scrollLeft;
          if (element.scrollHeight > element.clientHeight + 4) element.scrollTop = Math.min(24, element.scrollHeight - element.clientHeight);
          if (element.scrollWidth > element.clientWidth + 4) element.scrollLeft = Math.min(24, element.scrollWidth - element.clientWidth);
          const exercised = element.scrollTop !== oldTop || element.scrollLeft !== oldLeft;
          element.scrollTop = oldTop;
          element.scrollLeft = oldLeft;
          if (exercised) return { candidates: candidates.length, exercised: true };
        }
        return { candidates: candidates.length, exercised: candidates.length === 0 };
      });

      checks.push({ scenario: scenario.id, theme, workspace, controlCount, keyboardFocus, focusedBefore, focusedAfter, ...scrolling });
    }
    await context.close();
  }
}

await browser.close();
const failures = checks.filter((entry) => !entry.keyboardFocus || !entry.exercised);
const report = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  summary: { checks: checks.length, failedChecks: failures.length, keyboardPassed: checks.filter((entry) => entry.keyboardFocus).length, scrollingPassed: checks.filter((entry) => entry.exercised).length },
  failures,
  checks,
};
writeFileSync(resolve(OUT_DIR, 'keyboard-scroll-verification.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-05 keyboard/scroll verification: ${checks.length} checks, ${failures.length} failures`);
if (failures.length) process.exitCode = 1;
