#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), process.env.P1_05_OUT || 'docs/ui-audit/results/p1-05-responsive');
const SHOT_DIR = resolve(process.cwd(), process.env.P1_05_SHOTS || 'docs/ui-audit/screenshots/p1-05-responsive');
const ROLE = process.env.P1_05_ROLE || 'artist';
const CAPTURE_ALL = process.env.P1_05_CAPTURE_ALL === '1';
const WORKSPACES = (process.env.P1_05_ONLY || [
  'project', 'microdrama', 'asset_library', 'moodboard', 'notebooklm', 'team', 'plugins', 'local_ai',
  'import', 'design', 'image_gen', 'video_gen', 'nodes', 'set_design', 'scene_map', 'world_gen', 'avatar', 'sound',
  'edit', 'photo', 'upscale', 'compositing', 'trim', 'post', 'analysis', 'ai_assistant', 'review', 'requests', 'export',
].join(',')).split(',').map((value) => value.trim()).filter(Boolean);
const ALL_SCENARIOS = [
  { id: 'desktop', viewport: { width: 1600, height: 1000 }, description: 'Standard desktop window at 100% zoom' },
  { id: 'minimum-window', viewport: { width: 1024, height: 700 }, description: 'Electron minimum window size at 100% zoom' },
  { id: 'desktop-150', viewport: { width: 1067, height: 667 }, description: '1600×1000 desktop window at 150% browser zoom' },
  { id: 'minimum-150', viewport: { width: 683, height: 467 }, description: '1024×700 minimum window at 150% browser zoom' },
];
const scenarioFilter = (process.env.P1_05_SCENARIOS || '').split(',').map((value) => value.trim()).filter(Boolean);
const SCENARIOS = scenarioFilter.length ? ALL_SCENARIOS.filter((entry) => scenarioFilter.includes(entry.id)) : ALL_SCENARIOS;
const themeFilter = (process.env.P1_05_THEMES || 'light,dark').split(',').map((value) => value.trim()).filter(Boolean);
const THEMES = ['light', 'dark'].filter((theme) => themeFilter.includes(theme));

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(SHOT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];

for (const scenario of SCENARIOS) {
  for (const theme of THEMES) {
    const context = await browser.newContext({ viewport: scenario.viewport, colorScheme: theme });
    const page = await context.newPage();
    await page.addInitScript(({ selectedTheme, role }) => {
      localStorage.setItem('ui_theme_v1', selectedTheme);
      localStorage.setItem('studio_onboarding_completed_v1', 'true');
      localStorage.setItem('ui_mode_v1', 'pro');
      localStorage.setItem('studio_sidebar_collapsed_v1', 'false');
      localStorage.setItem('recent_projects_v1', '[]');
      if (role === 'director') {
        localStorage.setItem('user_profiles_v1', JSON.stringify([{ id: 'p1-05-director', name: 'P1-05 Director', role: 'director' }]));
        localStorage.setItem('active_profile_id_v1', 'p1-05-director');
      }
    }, { selectedTheme: theme, role: ROLE });
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.locator('[data-studio-action^="workspace:"]').first().waitFor({ timeout: 20_000 });

    for (const workspace of WORKSPACES) {
      let action = page.locator(`[data-studio-action="workspace:${workspace}"]`).first();
      // A heavyweight canvas must not prevent later pages from being audited.
      // Recover the shell once if a previous workspace removed it unexpectedly.
      if (await action.count() === 0) {
        await page.reload({ waitUntil: 'networkidle' });
        await page.locator('[data-studio-action^="workspace:"]').first().waitFor({ timeout: 20_000 });
        action = page.locator(`[data-studio-action="workspace:${workspace}"]`).first();
      }
      if (await action.count() === 0) {
        results.push({ scenario: scenario.id, theme, workspace, available: false, findings: [] });
        continue;
      }
      await action.evaluate((element) => element.click());
      await page.waitForTimeout(500);
      const audit = await page.evaluate(() => {
        const interactiveSelector = 'button, input, textarea, select, a[href], [role="button"], [role="tab"], [role="checkbox"], [role="switch"]';
        const shown = (element) => {
          const style = getComputedStyle(element);
          const box = element.getBoundingClientRect();
          return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.05 && box.width > 1 && box.height > 1;
        };
        const label = (element) => String(element.getAttribute('aria-label') || element.getAttribute('title') || element.textContent || element.getAttribute('placeholder') || element.tagName).replace(/\s+/g, ' ').trim().slice(0, 100);
        const scrollAncestor = (element, axis, stopAt = null) => {
          let parent = element.parentElement;
          while (parent && parent !== document.body && parent !== stopAt) {
            const style = getComputedStyle(parent);
            const overflow = axis === 'x' ? style.overflowX : style.overflowY;
            if (/(auto|scroll)/.test(overflow)) return parent;
            parent = parent.parentElement;
          }
          return null;
        };
        const clippedControls = [];
        for (const element of document.querySelectorAll(interactiveSelector)) {
          if (!shown(element)) continue;
          const box = element.getBoundingClientRect();
          const outsideX = box.right < 0 || box.left > innerWidth || box.left < -2 || box.right > innerWidth + 2;
          const outsideY = box.bottom < 0 || box.top > innerHeight || box.top < -2 || box.bottom > innerHeight + 2;
          if ((outsideX && !scrollAncestor(element, 'x')) || (outsideY && !scrollAncestor(element, 'y'))) {
            clippedControls.push({ label: label(element), left: Math.round(box.left), top: Math.round(box.top), right: Math.round(box.right), bottom: Math.round(box.bottom) });
          }
        }
        const hiddenOverflowControls = [];
        for (const container of document.querySelectorAll('body *')) {
          if (!shown(container)) continue;
          const style = getComputedStyle(container);
          const clipsX = /(hidden|clip)/.test(style.overflowX) && container.scrollWidth > container.clientWidth + 2;
          const clipsY = /(hidden|clip)/.test(style.overflowY) && container.scrollHeight > container.clientHeight + 2;
          if (!clipsX && !clipsY) continue;
          const controls = [...container.querySelectorAll(interactiveSelector)].filter(shown);
          if (!controls.length) continue;
          const bounds = container.getBoundingClientRect();
          const clipped = controls.filter((control) => {
            const box = control.getBoundingClientRect();
            const clippedX = clipsX && !scrollAncestor(control, 'x', container) && (box.left < bounds.left - 2 || box.right > bounds.right + 2);
            const clippedY = clipsY && !scrollAncestor(control, 'y', container) && (box.top < bounds.top - 2 || box.bottom > bounds.bottom + 2);
            return clippedX || clippedY;
          });
          if (clipped.length) hiddenOverflowControls.push({ container: String(container.className || container.tagName).slice(0, 120), controls: clipped.slice(0, 6).map(label) });
        }
        const documentOverflowX = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth;
        const documentOverflowY = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - innerHeight;
        return {
          documentOverflowX,
          documentOverflowY,
          clippedControls: clippedControls.slice(0, 50),
          hiddenOverflowControls: hiddenOverflowControls.slice(0, 30),
          controlCount: [...document.querySelectorAll(interactiveSelector)].filter(shown).length,
        };
      });
      const findings = [];
      if (audit.documentOverflowX > 2) findings.push(`document horizontal overflow: ${audit.documentOverflowX}px`);
      if (audit.clippedControls.length) findings.push(`${audit.clippedControls.length} unreachable controls outside the viewport`);
      if (audit.hiddenOverflowControls.length) findings.push(`${audit.hiddenOverflowControls.length} clipping containers hide controls`);
      const entry = { scenario: scenario.id, description: scenario.description, viewport: scenario.viewport, theme, workspace, available: true, ...audit, findings };
      if (CAPTURE_ALL || findings.length) {
        const directory = resolve(SHOT_DIR, scenario.id, theme);
        mkdirSync(directory, { recursive: true });
        const screenshot = `${scenario.id}/${theme}/${workspace}.png`;
        await page.screenshot({ path: resolve(SHOT_DIR, screenshot), fullPage: false });
        entry.screenshot = screenshot;
      }
      results.push(entry);
      process.stdout.write(`${scenario.id}/${theme}/${workspace}: ${findings.length} finding groups\n`);
    }
    await context.close();
  }
}

await browser.close();
const available = results.filter((entry) => entry.available);
const failures = available.filter((entry) => entry.findings.length);
const report = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  role: ROLE,
  scenarios: SCENARIOS,
  summary: { checks: available.length, failedChecks: failures.length, clippedControls: available.reduce((sum, entry) => sum + entry.clippedControls.length, 0), clippingContainers: available.reduce((sum, entry) => sum + entry.hiddenOverflowControls.length, 0) },
  results,
};
writeFileSync(resolve(OUT_DIR, 'responsive-audit.json'), `${JSON.stringify(report, null, 2)}\n`);
writeFileSync(resolve(OUT_DIR, 'responsive-failures.json'), `${JSON.stringify(failures, null, 2)}\n`);
console.log(`P1-05 responsive audit: ${JSON.stringify(report.summary)}`);
if (failures.length) process.exitCode = 1;
