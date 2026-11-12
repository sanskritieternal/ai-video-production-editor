#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), 'docs/ui-audit/results/p1-07-assistant');
const SHOT_DIR = resolve(process.cwd(), 'docs/ui-audit/screenshots/p1-07-assistant');
const CASES = [
  { id: 'desktop-light', viewport: { width: 1600, height: 1000 }, theme: 'light' },
  { id: 'desktop-dark', viewport: { width: 1600, height: 1000 }, theme: 'dark' },
  { id: 'minimum-light', viewport: { width: 683, height: 467 }, theme: 'light' },
  { id: 'minimum-dark', viewport: { width: 683, height: 467 }, theme: 'dark' },
];

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(SHOT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];

for (const testCase of CASES) {
  const context = await browser.newContext({ viewport: testCase.viewport, colorScheme: testCase.theme });
  const page = await context.newPage();
  await page.addInitScript(({ theme }) => {
    const stamp = new Date().toISOString();
    localStorage.setItem('ui_theme_v1', theme);
    localStorage.setItem('ui_mode_v1', 'pro');
    localStorage.setItem('studio_onboarding_completed_v1', 'true');
    localStorage.setItem('recent_projects_v1', '[]');
    localStorage.setItem('assistant_intro_v1', 'true');
    localStorage.setItem('assistant_coach_enabled_v1', 'false');
    localStorage.setItem('assistant_unsaved_project_id_v1', 'qa-project');
    if (!localStorage.getItem('assistant_conversations_v1')) {
      localStorage.setItem('assistant_messages_v2', JSON.stringify([{ id: 'legacy-1', role: 'user', text: 'Recoverable legacy message', createdAt: stamp }]));
      localStorage.setItem('assistant_draft_v1', 'Recoverable legacy draft');
      localStorage.setItem('assistant_conversations_v1', JSON.stringify({
      version: 1,
      legacyMessages: [{ id: 'legacy-1', role: 'user', text: 'Recoverable legacy message', createdAt: stamp }],
      legacyDraft: 'Recoverable legacy draft',
      projects: {
        'qa-project': {
          id: 'qa-project', label: 'Untitled project', activeThreadId: 'thread-a',
          threads: [
            { id: 'thread-a', projectId: 'qa-project', title: 'Opening ideas', provider: 'gemini', mode: 'chat', createdAt: stamp, updatedAt: stamp, messages: [{ id: 'a-1', role: 'user', text: 'Project-only message', createdAt: stamp }], draft: 'Project draft', attachments: [], scrollTop: 0, archived: false, agentSessionIds: {} },
            { id: 'thread-b', projectId: 'qa-project', title: 'Shot list', provider: 'codex', mode: 'thinking', createdAt: stamp, updatedAt: stamp, messages: [], draft: 'Second draft', attachments: [], scrollTop: 0, archived: false, agentSessionIds: {} },
          ],
        },
      },
      }));
    }
    localStorage.setItem('user_profiles_v1', JSON.stringify([{ id: 'qa-director', name: 'QA Director', role: 'director' }]));
    localStorage.setItem('active_profile_id_v1', 'qa-director');
  }, { theme: testCase.theme });

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.locator('[data-studio-action="workspace:ai_assistant"]').first().click();
  const surface = page.locator('[data-assistant-surface="workspace"]');
  await surface.waitFor({ timeout: 20_000 });
  const select = surface.getByLabel('Current conversation');
  const initialOptions = await select.locator('option').allTextContents();
  const initialDraft = await surface.getByLabel('Assistant message').inputValue();

  await surface.getByLabel('Search conversations').fill('Shot');
  const searchOptions = await select.locator('option').allTextContents();
  await surface.getByLabel('Search conversations').fill('');
  await surface.getByRole('button', { name: 'New chat' }).click();
  page.once('dialog', (dialog) => dialog.accept('Renamed QA thread'));
  await surface.getByRole('button', { name: 'Rename' }).click();
  await surface.getByLabel('Assistant message').fill('New thread draft');
  const renamed = await select.inputValue();
  await select.selectOption('thread-b');
  const secondDraft = await surface.getByLabel('Assistant message').inputValue();
  await select.selectOption(renamed);
  const restoredNewDraft = await surface.getByLabel('Assistant message').inputValue();

  page.once('dialog', (dialog) => dialog.accept());
  await surface.getByRole('button', { name: 'Archive' }).click();
  const archivedMissing = !(await select.locator('option').allTextContents()).includes('Renamed QA thread');
  page.once('dialog', (dialog) => dialog.accept());
  await surface.getByText(/Legacy shared chat/).click();
  await surface.getByRole('button', { name: 'Import into this project' }).click();
  const importedDraft = await surface.getByLabel('Assistant message').inputValue();
  const legacyStillStored = await page.evaluate(() => Boolean(localStorage.getItem('assistant_messages_v2')) && localStorage.getItem('assistant_draft_v1') === 'Recoverable legacy draft');

  await page.getByRole('button', { name: 'Quick popup' }).click();
  const popup = page.locator('[data-assistant-surface="popup"]');
  await popup.waitFor();
  const popupThread = await popup.getByLabel('Current conversation').inputValue();
  const popupDraft = await popup.getByLabel('Assistant message').inputValue();
  const layout = await page.locator('.assistant-drawer').evaluate((drawer) => ({ overflowX: drawer.scrollWidth - drawer.clientWidth, overflowY: drawer.scrollHeight - drawer.clientHeight }));
  await page.screenshot({ path: resolve(SHOT_DIR, `${testCase.id}.png`), fullPage: false });

  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('[data-studio-action="workspace:ai_assistant"]').first().click();
  const reloaded = page.locator('[data-assistant-surface="workspace"]');
  await reloaded.waitFor();
  const persistedTitle = await reloaded.getByLabel('Current conversation').locator('option:checked').textContent();
  const persistedDraft = await reloaded.getByLabel('Assistant message').inputValue();

  const findings = [];
  if (initialOptions.join('|') !== 'Opening ideas|Shot list') findings.push('Initial project threads were not restored.');
  if (initialDraft !== 'Project draft') findings.push('Initial thread draft was not restored.');
  if (!searchOptions.includes('Shot list') || !searchOptions.includes('Opening ideas')) findings.push('Search hid the active thread or missed its match.');
  if (secondDraft !== 'Second draft' || restoredNewDraft !== 'New thread draft') findings.push('Per-thread drafts did not remain isolated.');
  if (!archivedMissing) findings.push('Archived conversation remained in the active selector.');
  if (importedDraft !== 'Recoverable legacy draft' || !legacyStillStored) findings.push('Legacy history/draft was not explicitly imported and preserved.');
  if (!popupThread || popupDraft !== importedDraft) findings.push('Workspace and popup did not share the active project conversation.');
  if (layout.overflowX > 1 || layout.overflowY > 1) findings.push('Conversation controls overflowed the popup.');
  if (persistedTitle !== 'Imported legacy shared chat' || persistedDraft !== 'Recoverable legacy draft') findings.push('Conversation state did not survive reload.');
  results.push({ case: testCase.id, initialOptions, searchOptions, initialDraft, secondDraft, restoredNewDraft, archivedMissing, importedDraft, legacyStillStored, popupThread, popupDraft, layout, persistedTitle, persistedDraft, findings });
  await context.close();
}

await browser.close();
const failedChecks = results.filter((entry) => entry.findings.length).length;
const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, summary: { checks: results.length, failedChecks }, results };
writeFileSync(resolve(OUT_DIR, 'assistant-conversations.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-07 Assistant conversations: ${results.length} checks, ${failedChecks} failures`);
if (failedChecks) process.exitCode = 1;
