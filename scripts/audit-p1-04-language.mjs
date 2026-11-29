#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isLikelyFrench, isLikelyGerman } from './lib/language-detect.mjs';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), process.env.P1_04_OUT || 'docs/ui-audit/results/p1-04-language');
const SHOT_DIR = resolve(process.cwd(), process.env.P1_04_SHOTS || 'docs/ui-audit/screenshots/p1-04-language/before');
const ROLE = process.env.P1_04_ROLE || 'artist';
const CAPTURE_ALL = process.env.P1_04_CAPTURE_ALL === '1';
// By default the audit also reads what is behind collapsed sections and unselected tabs. P1_04_DEEP=0 reads only the page as it opens.
const DEEP = process.env.P1_04_DEEP !== '0';
const MAX_TABS_PER_WORKSPACE = Number(process.env.P1_04_MAX_TABS) || 60;
// P1_04_DUMP=1 also writes every string that was read into the report, to check that a replaced text is on the page. P1_04_THEMES=light reads one theme only.
const DUMP = process.env.P1_04_DUMP === '1';
const THEMES = (process.env.P1_04_THEMES || 'light,dark').split(',').map((value) => value.trim()).filter(Boolean);
const WORKSPACES = (process.env.P1_04_ONLY || [
  'project', 'microdrama', 'asset_library', 'moodboard', 'notebooklm', 'team', 'plugins', 'local_ai',
  'import', 'design', 'image_gen', 'video_gen', 'nodes', 'set_design', 'scene_map', 'world_gen', 'avatar', 'sound',
  'edit', 'photo', 'upscale', 'compositing', 'trim', 'post', 'analysis', 'review', 'requests', 'export',
].join(',')).split(',').map((value) => value.trim()).filter(Boolean);

// The visible text, titles, accessibility labels and placeholders of the page as it is right now.
const readStrings = (page) => page.evaluate(() => {
  const visible = (element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    // Not limited to what is inside the window: the lower part of a long panel (a settings column) is rendered, just scrolled out of view.
    return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && rect.width > 0 && rect.height > 0;
  };
  const values = [];
  for (const element of document.querySelectorAll('body *')) {
    if (!visible(element)) continue;
    const ownText = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent || '').join(' ');
    values.push(ownText, element.getAttribute('title'), element.getAttribute('aria-label'), element.getAttribute('placeholder'));
    // The options of a closed dropdown have no size on the page, so read them from the dropdown itself.
    if (element.tagName === 'SELECT') for (const option of element.options) values.push(option.textContent, option.getAttribute('label'));
  }
  return [...new Set(values.map((value) => String(value || '').replace(/\s+/g, ' ').trim()).filter((value) => value && value.length <= 240))].sort();
});

// Reads the page, then (unless P1_04_DEEP=0) opens every collapsed <details> and clicks each unselected tab once,
// reading again each time. Tabs only switch a view, so the audit stays read-only.
const readWorkspace = async (page) => {
  const found = new Set(await readStrings(page));
  let tabsRead = 0;
  if (!DEEP) return { strings: [...found].sort(), tabsRead };
  const openDetails = () => page.evaluate(() => document.querySelectorAll('details:not([open])').forEach((element) => { element.open = true; }));
  const addAll = async () => { for (const value of await readStrings(page)) found.add(value); };
  await openDetails();
  await addAll();
  // Each round marks the first visible unselected tab that has not been clicked yet (a tab is identified by its tab list and its text,
  // because switching a tab can replace the others on the page), clicks it and reads again. A tab that was selected at the start
  // becomes clickable once another tab replaced it, which brings its own sub-tabs back.
  const clicked = new Set();
  for (let round = 0; round < MAX_TABS_PER_WORKSPACE; round += 1) {
    const key = await page.evaluate((doneKeys) => {
      document.querySelectorAll('[data-language-audit-next]').forEach((element) => element.removeAttribute('data-language-audit-next'));
      const lists = [...document.querySelectorAll('[role="tablist"]')];
      const tabs = [...document.querySelectorAll('[role="tab"]:not([aria-selected="true"])')]
        .filter((element) => { const rect = element.getBoundingClientRect(); return rect.width > 0 && rect.height > 0; })
        .map((element, index) => {
          const list = element.closest('[role="tablist"]');
          const name = (element.textContent || '').trim() || element.getAttribute('aria-label') || String(index);
          const label = list?.getAttribute('aria-label') || '';
          return { element, id: `${label}|${name}`, labelled: label ? 0 : 1, listIndex: list ? lists.indexOf(list) : -1, index };
        })
        // Inner, labelled tab lists first (Voice, Music, SFX inside Generate), page switchers without a label last, because
        // switching to another tab of a list can hide the tabs of an inner list.
        .sort((a, b) => a.labelled - b.labelled || b.listIndex - a.listIndex || a.index - b.index);
      for (const tab of tabs) {
        if (!doneKeys.includes(tab.id)) { tab.element.setAttribute('data-language-audit-next', '1'); return tab.id; }
      }
      return null;
    }, [...clicked]);
    if (!key) break;
    clicked.add(key);
    try { await page.locator('[data-language-audit-next="1"]').first().click({ timeout: 2000 }); } catch { continue; }
    await page.waitForTimeout(200);
    await openDetails();
    await addAll();
    tabsRead += 1;
  }
  return { strings: [...found].sort(), tabsRead };
};

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(SHOT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, role: ROLE, deep: DEEP, workspaces: [] };

for (const theme of THEMES) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, colorScheme: theme });
  const page = await context.newPage();
  await page.addInitScript(({ selectedTheme, role }) => {
    localStorage.setItem('ui_theme_v1', selectedTheme);
    localStorage.setItem('studio_onboarding_completed_v1', 'true');
    localStorage.setItem('ui_mode_v1', 'pro');
    localStorage.setItem('studio_sidebar_collapsed_v1', 'false');
    localStorage.setItem('recent_projects_v1', '[]');
    if (role === 'director') {
      localStorage.setItem('user_profiles_v1', JSON.stringify([{ id: 'p1-04-director', name: 'P1-04 Director', role: 'director' }]));
      localStorage.setItem('active_profile_id_v1', 'p1-04-director');
    }
  }, { selectedTheme: theme, role: ROLE });
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.locator('[data-studio-action^="workspace:"]').first().waitFor({ timeout: 20_000 });

  for (const workspace of WORKSPACES) {
    const action = page.locator(`[data-studio-action="workspace:${workspace}"]`).first();
    if (await action.count() === 0) {
      report.workspaces.push({ theme, workspace, available: false, german: [], french: [] });
      continue;
    }
    await action.evaluate((element) => element.click());
    await page.waitForTimeout(450);
    const { strings, tabsRead } = await readWorkspace(page);
    const germanHits = strings.filter((value) => isLikelyGerman(value));
    const frenchHits = strings.filter((value) => isLikelyFrench(value));
    const entry = { theme, workspace, available: true, tabsRead, german: germanHits, french: frenchHits, ...(DUMP ? { strings } : {}) };
    if (CAPTURE_ALL || germanHits.length || frenchHits.length) {
      const themeDir = resolve(SHOT_DIR, theme);
      mkdirSync(themeDir, { recursive: true });
      const screenshot = `${theme}/${workspace}.png`;
      await page.screenshot({ path: resolve(SHOT_DIR, screenshot), fullPage: false });
      entry.screenshot = screenshot;
    }
    report.workspaces.push(entry);
    console.log(`${theme}/${workspace}: ${germanHits.length} German, ${frenchHits.length} French (${tabsRead} tabs read)`);
    for (const hit of germanHits.slice(0, 12)) console.log(`    German: ${hit}`);
    for (const hit of frenchHits.slice(0, 12)) console.log(`    French: ${hit}`);
  }
  await context.close();
}

await browser.close();
const available = report.workspaces.filter((entry) => entry.available);
report.summary = {
  checks: available.length,
  tabsRead: available.reduce((total, entry) => total + (entry.tabsRead || 0), 0),
  entriesWithGerman: available.filter((entry) => entry.german.length).length,
  entriesWithFrench: available.filter((entry) => entry.french.length).length,
  uniqueGermanStrings: [...new Set(available.flatMap((entry) => entry.german))].length,
  uniqueFrenchStrings: [...new Set(available.flatMap((entry) => entry.french))].length,
};
writeFileSync(resolve(OUT_DIR, 'live-language-audit.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-04 live audit: ${JSON.stringify(report.summary)}`);
