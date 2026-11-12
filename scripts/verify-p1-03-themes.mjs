#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), process.env.P1_03_VERIFY_OUT || 'docs/ui-audit/results/p1-03');
const ALL_WORKSPACES = [
  'project', 'microdrama', 'asset_library', 'moodboard', 'notebooklm', 'team', 'plugins', 'local_ai',
  'import', 'design', 'image_gen', 'video_gen', 'nodes', 'set_design', 'scene_map', 'world_gen', 'avatar', 'sound',
  'edit', 'photo', 'upscale', 'compositing', 'trim', 'post', 'analysis', 'review', 'requests', 'export',
];
const workspaceFilter = (process.env.P1_03_ONLY || '').split(',').map((value) => value.trim()).filter(Boolean);
const WORKSPACES = workspaceFilter.length > 0 ? ALL_WORKSPACES.filter((workspace) => workspaceFilter.includes(workspace)) : ALL_WORKSPACES;
const ALL_SCENARIOS = [
  { id: 'desktop', viewport: { width: 1600, height: 1000 }, zoom: 1 },
  { id: 'compact', viewport: { width: 1100, height: 700 }, zoom: 1 },
  // Browser zoom reduces the CSS viewport. A 1067×667 CSS viewport represents
  // a 1600×1000 window at 150%, while keeping media queries/layout accurate.
  { id: 'high-zoom', viewport: { width: 1067, height: 667 }, zoom: 1 },
];
const scenarioFilter = (process.env.P1_03_SCENARIOS || '').split(',').map((value) => value.trim()).filter(Boolean);
const SCENARIOS = scenarioFilter.length > 0 ? ALL_SCENARIOS.filter((scenario) => scenarioFilter.includes(scenario.id)) : ALL_SCENARIOS;
const ROLE = process.env.P1_03_ROLE || 'artist';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];

for (const scenario of SCENARIOS) {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: scenario.viewport, colorScheme: theme });
    const page = await context.newPage();
    await page.addInitScript(({ selectedTheme, role }) => {
      localStorage.setItem('ui_theme_v1', selectedTheme);
      localStorage.setItem('studio_onboarding_completed_v1', 'true');
      localStorage.setItem('ui_mode_v1', 'pro');
      localStorage.setItem('studio_sidebar_collapsed_v1', 'false');
      localStorage.setItem('recent_projects_v1', '[]');
      if (role === 'director') {
        localStorage.setItem('user_profiles_v1', JSON.stringify([{ id: 'p1-03-director', name: 'P1-03 Director', role: 'director' }]));
        localStorage.setItem('active_profile_id_v1', 'p1-03-director');
      }
    }, { selectedTheme: theme, role: ROLE });
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.locator('[data-studio-action^="workspace:"]').first().waitFor({ timeout: 20_000 });
    if (scenario.zoom !== 1) await page.evaluate((zoom) => { document.documentElement.style.zoom = String(zoom); }, scenario.zoom);

    for (const workspace of WORKSPACES) {
      const action = page.locator(`[data-studio-action="workspace:${workspace}"]`).first();
      if (await action.count() === 0) {
        results.push({ scenario: scenario.id, theme, workspace, available: false });
        continue;
      }
      // Activating through the DOM avoids Playwright scrolling the fixed app
      // shell just to reveal a lower sidebar entry, which creates false clips.
      await action.evaluate((element) => element.click());
      await sleep(600);
      const audit = await page.evaluate(() => {
        const parse = (value) => {
          const match = value.match(/rgba?\(([^)]+)\)/);
          if (!match) return null;
          const parts = match[1].split(/[ ,/]+/).map(Number);
          return { r: parts[0], g: parts[1], b: parts[2], a: Number.isFinite(parts[3]) ? parts[3] : 1 };
        };
        const lum = ({ r, g, b }) => {
          const channel = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
          return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
        };
        const ratio = (a, b) => { const l1 = lum(a); const l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
        const blend = (front, back) => ({
          r: front.r * front.a + back.r * (1 - front.a),
          g: front.g * front.a + back.g * (1 - front.a),
          b: front.b * front.a + back.b * (1 - front.a),
          a: 1,
        });
        const effectiveBackground = (element) => {
          const chain = [];
          let node = element;
          while (node) { chain.unshift(node); node = node.parentElement; }
          let result = { r: 255, g: 255, b: 255, a: 1 };
          for (const entry of chain) {
            const parsed = parse(getComputedStyle(entry).backgroundColor);
            if (parsed && parsed.a > 0) result = blend(parsed, result);
          }
          return result;
        };
        const visible = (element) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.05 && rect.width > 1 && rect.height > 1 && rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth;
        };
        const contrast = [];
        for (const element of document.querySelectorAll('body *')) {
          if (!visible(element)) continue;
          const ownText = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent || '').join(' ').trim();
          if (!ownText || element.matches(':disabled, [aria-disabled="true"]') || element.closest(':disabled, [aria-disabled="true"], .pointer-events-none, [class*="opacity-"]')) continue;
          const style = getComputedStyle(element);
          const fg = parse(style.color);
          const bg = effectiveBackground(element);
          if (!fg || fg.a < 0.9) continue;
          const value = ratio(blend(fg, bg), bg);
          const size = Number.parseFloat(style.fontSize);
          const weight = Number.parseInt(style.fontWeight, 10) || 400;
          const threshold = size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
          if (value + 0.05 < threshold) contrast.push({ text: ownText.slice(0, 90), ratio: Number(value.toFixed(2)), threshold, tag: element.tagName.toLowerCase(), className: String(element.className).slice(0, 140) });
        }
        const hasScrollableAncestor = (element) => {
          let parent = element.parentElement;
          while (parent && parent !== document.body) {
            const style = getComputedStyle(parent);
            if (/(auto|scroll)/.test(`${style.overflow} ${style.overflowX} ${style.overflowY}`)) return true;
            parent = parent.parentElement;
          }
          return false;
        };
        const clippedControls = [...document.querySelectorAll('button, input, textarea, select, [role="button"], [role="tab"]')]
          .filter(visible)
          .filter((element) => !hasScrollableAncestor(element))
          .map((element) => ({ element, rect: element.getBoundingClientRect() }))
          .filter(({ rect }) => rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1)
          .map(({ element, rect }) => ({ label: (element.getAttribute('aria-label') || element.textContent || element.tagName).trim().slice(0, 80), left: Math.round(rect.left), top: Math.round(rect.top), right: Math.round(rect.right), bottom: Math.round(rect.bottom) }));
        const root = document.querySelector('.studio-workspace') || document.querySelector('.app-main-surface > *');
        return {
          bodyTheme: document.body.dataset.theme || null,
          horizontalOverflow: document.documentElement.scrollWidth - innerWidth,
          contrast: contrast.slice(0, 80),
          contrastCount: contrast.length,
          clippedControls: clippedControls.slice(0, 40),
          rootBackground: root ? getComputedStyle(root).backgroundColor : null,
        };
      });
      results.push({ scenario: scenario.id, theme, workspace, available: true, ...audit });
      process.stdout.write(`verified ${scenario.id}/${theme}/${workspace}\n`);
    }
    await context.close();
  }
}

await browser.close();
const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, results };
writeFileSync(resolve(OUT_DIR, 'verification.json'), `${JSON.stringify(report, null, 2)}\n`);
const failures = results.filter((entry) => entry.available && (entry.bodyTheme !== entry.theme || entry.horizontalOverflow > 2 || entry.clippedControls.length > 0 || entry.contrastCount > 0));
writeFileSync(resolve(OUT_DIR, 'failures.json'), `${JSON.stringify(failures, null, 2)}\n`);
console.log(`P1-03 verification: ${results.length} checks, ${failures.length} entries need review.`);
