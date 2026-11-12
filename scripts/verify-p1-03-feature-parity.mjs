#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), process.env.P1_03_PARITY_OUT || 'docs/ui-audit/results/p1-03-feature-parity');
const ROLE = process.env.P1_03_ROLE || 'artist';
const WORKSPACES = (process.env.P1_03_ONLY || [
  'project', 'microdrama', 'asset_library', 'moodboard', 'notebooklm', 'team', 'plugins', 'local_ai',
  'import', 'design', 'image_gen', 'video_gen', 'nodes', 'set_design', 'scene_map', 'world_gen', 'avatar', 'sound',
  'edit', 'photo', 'upscale', 'compositing', 'trim', 'post', 'analysis', 'ai_assistant', 'review', 'requests', 'export',
].join(',')).split(',').map((value) => value.trim()).filter(Boolean);

mkdirSync(OUT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const inventories = {};

for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, colorScheme: theme });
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
  inventories[theme] = {};

  for (const workspace of WORKSPACES) {
    const action = page.locator(`[data-studio-action="workspace:${workspace}"]`).first();
    if (await action.count() === 0) {
      inventories[theme][workspace] = { available: false, controls: [] };
      continue;
    }
    await action.evaluate((element) => element.click());
    await page.waitForTimeout(250);
    const controls = await page.evaluate(() => {
      const visible = (element) => {
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && box.width > 0 && box.height > 0;
      };
      const normalize = (value) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, 140);
      return Array.from(document.querySelectorAll('button, input, select, textarea, [role="button"], [role="tab"], [role="checkbox"], [role="switch"], a[href]'))
        .filter(visible)
        .map((element) => {
          const tag = element.tagName.toLowerCase();
          const role = element.getAttribute('role') || '';
          const type = element.getAttribute('type') || '';
          const name = normalize(element.getAttribute('aria-label') || element.getAttribute('title') || element.textContent || element.getAttribute('placeholder'));
          const action = element.getAttribute('data-studio-action') || element.getAttribute('data-automation-id') || '';
          return `${tag}|${role}|${type}|${action}|${name}`;
        })
        .filter(Boolean)
        .sort();
    });
    inventories[theme][workspace] = { available: true, controls };
    console.log(`inventoried ${theme}/${workspace}: ${controls.length} controls`);
  }
  await context.close();
}

await browser.close();
const comparisons = WORKSPACES.map((workspace) => {
  const light = inventories.light[workspace] || { available: false, controls: [] };
  const dark = inventories.dark[workspace] || { available: false, controls: [] };
  const lightSet = new Set(light.controls);
  const darkSet = new Set(dark.controls);
  return {
    workspace,
    availableInBoth: light.available === dark.available,
    lightCount: light.controls.length,
    darkCount: dark.controls.length,
    missingInDark: light.controls.filter((item) => !darkSet.has(item)),
    missingInLight: dark.controls.filter((item) => !lightSet.has(item)),
  };
});
const failures = comparisons.filter((entry) => !entry.availableInBoth || entry.missingInDark.length || entry.missingInLight.length);
writeFileSync(resolve(OUT_DIR, 'feature-parity.json'), JSON.stringify({ generatedAt: new Date().toISOString(), role: ROLE, comparisons }, null, 2));
console.log(`P1-03 feature parity: ${comparisons.length} workspaces, ${failures.length} differences.`);
if (failures.length) process.exitCode = 1;
