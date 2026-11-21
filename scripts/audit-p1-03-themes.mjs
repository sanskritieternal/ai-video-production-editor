#!/usr/bin/env node
/**
 * Read-only Light/Dark workspace capture for P1-03.
 *
 * The audit uses a fresh browser context for each theme, does not import media,
 * does not open a project folder and does not invoke providers. It records the
 * same viewport and default workspace state for both modes.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), process.env.P1_03_OUT || 'docs/ui-audit/screenshots/p1-03-workspaces');
const VIEWPORT = { width: 1600, height: 1000 };
const THEMES = ['light', 'dark'];
const ALL_WORKSPACES = [
  'project', 'microdrama', 'asset_library', 'moodboard', 'notebooklm', 'team', 'plugins', 'local_ai',
  'import', 'design', 'image_gen', 'video_gen', 'nodes', 'set_design', 'scene_map', 'world_gen', 'avatar', 'sound',
  'edit', 'photo', 'upscale', 'compositing', 'trim', 'post',
  'analysis', 'review', 'requests', 'export',
];
const requested = (process.env.P1_03_ONLY || '').split(',').map((value) => value.trim()).filter(Boolean);
const WORKSPACES = requested.length > 0 ? ALL_WORKSPACES.filter((workspace) => requested.includes(workspace)) : ALL_WORKSPACES;
const CAPTURE_ASSISTANT = process.env.P1_03_ASSISTANT === '1';
const ROLE = process.env.P1_03_ROLE || 'artist';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const report = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: VIEWPORT,
  note: 'Read-only empty/default states; no project folder, imports or provider calls.',
  captures: [],
};

for (const theme of THEMES) {
  const themeDir = resolve(OUT_DIR, theme);
  mkdirSync(themeDir, { recursive: true });
  const context = await browser.newContext({ viewport: VIEWPORT, colorScheme: theme });
  const page = await context.newPage();
  await page.addInitScript(({ selectedTheme, role }) => {
    window.localStorage.setItem('ui_theme_v1', selectedTheme);
    window.localStorage.setItem('studio_onboarding_completed_v1', 'true');
    window.localStorage.setItem('ui_mode_v1', 'pro');
    window.localStorage.setItem('studio_sidebar_collapsed_v1', 'false');
    window.localStorage.setItem('recent_projects_v1', '[]');
    if (role === 'director') {
      window.localStorage.setItem('user_profiles_v1', JSON.stringify([{ id: 'p1-03-director', name: 'P1-03 Director', role: 'director' }]));
      window.localStorage.setItem('active_profile_id_v1', 'p1-03-director');
    }
  }, { selectedTheme: theme, role: ROLE });
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.locator('[data-studio-action^="workspace:"]').first().waitFor({ timeout: 20_000 });

  for (const workspace of WORKSPACES) {
    const action = page.locator(`[data-studio-action="workspace:${workspace}"]`).first();
    const available = await action.count() > 0;
    const entry = { theme, workspace, available, screenshot: null, bodyTheme: null, errors: [] };
    if (!available) {
      report.captures.push(entry);
      continue;
    }
    await action.evaluate((element) => element.click());
    await sleep(900);
    entry.bodyTheme = await page.evaluate(() => document.body.dataset.theme || null);
    entry.errors = await page.locator('[role="alert"]').allTextContents().catch(() => []);
    const filename = `${String(WORKSPACES.indexOf(workspace) + 1).padStart(2, '0')}-${workspace}.png`;
    await page.screenshot({ path: resolve(themeDir, filename), fullPage: false });
    entry.screenshot = `${theme}/${filename}`;
    if (CAPTURE_ASSISTANT) {
      await page.getByRole('button', { name: 'Open AI tools' }).click();
      await page.getByRole('button', { name: /Ask AI/i }).click();
      await page.getByRole('heading', { name: 'Assistant' }).waitFor({ timeout: 5_000 });
      const assistantFilename = `${String(WORKSPACES.indexOf(workspace) + 1).padStart(2, '0')}-${workspace}-assistant.png`;
      await page.screenshot({ path: resolve(themeDir, assistantFilename), fullPage: false });
      entry.assistantScreenshot = `${theme}/${assistantFilename}`;
      await page.getByRole('button', { name: 'Close assistant' }).click();
    }
    report.captures.push(entry);
    process.stdout.write(`captured ${theme}/${workspace}\n`);
  }
  await context.close();
}

await browser.close();
writeFileSync(resolve(OUT_DIR, 'audit.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-03 audit saved to ${OUT_DIR}`);
