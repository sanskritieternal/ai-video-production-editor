#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), process.env.P1_06_OUT || 'docs/ui-audit/results/p1-06-assistant');
const SHOT_DIR = resolve(process.cwd(), process.env.P1_06_SHOTS || 'docs/ui-audit/screenshots/p1-06-assistant');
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
  await page.addInitScript(({ theme, draft }) => {
    localStorage.setItem('ui_theme_v1', theme);
    localStorage.setItem('ui_mode_v1', 'pro');
    localStorage.setItem('studio_onboarding_completed_v1', 'true');
    localStorage.setItem('recent_projects_v1', '[]');
    localStorage.setItem('assistant_intro_v1', 'true');
    localStorage.setItem('assistant_coach_enabled_v1', 'false');
    const stamp = new Date().toISOString();
    const messages = [
      { id: 'p1-06-user', role: 'user', text: 'Keep this shared message.', createdAt: stamp },
      { id: 'p1-06-model', role: 'model', text: 'This long response verifies that Assistant messages wrap without creating a panel-wide horizontal scrollbar: https://example.com/a/very/long/path/that/must/wrap/inside/the/message/container', createdAt: stamp },
    ];
    localStorage.setItem('assistant_unsaved_project_id_v1', 'p1-06-project');
    localStorage.setItem('assistant_conversations_v1', JSON.stringify({ version: 1, legacyMessages: [], projects: { 'p1-06-project': { id: 'p1-06-project', label: 'Untitled project', activeThreadId: 'p1-06-thread', threads: [{ id: 'p1-06-thread', projectId: 'p1-06-project', title: 'Shared surface check', provider: 'gemini', mode: 'chat', createdAt: stamp, updatedAt: stamp, messages, draft, attachments: [], scrollTop: 0, archived: false, agentSessionIds: {} }] } } }));
    localStorage.setItem('user_profiles_v1', JSON.stringify([{ id: 'p1-06-director', name: 'P1-06 Director', role: 'director' }]));
    localStorage.setItem('active_profile_id_v1', 'p1-06-director');
  }, { theme: testCase.theme, draft: `Shared draft ${testCase.id}` });

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  const assistantNav = page.locator('[data-studio-action="workspace:ai_assistant"]').first();
  await assistantNav.waitFor({ timeout: 20_000 });
  const navOrder = await page.locator('[data-studio-action^="workspace:"]').evaluateAll((elements) => elements.map((element) => element.getAttribute('data-studio-action')));
  const assistantIndex = navOrder.indexOf('workspace:ai_assistant');
  const reviewIndex = navOrder.indexOf('workspace:review');
  await assistantNav.click();
  await page.locator('[data-assistant-surface="workspace"]').waitFor();
  const workspaceDraft = await page.locator('[data-assistant-surface="workspace"] textarea[aria-label="Assistant message"]').inputValue();
  const workspaceMessages = await page.locator('[data-assistant-surface="workspace"] .assistant-message').count();
  const workspaceLayout = await page.locator('[data-assistant-surface="workspace"]').evaluate((surface) => {
    const send = [...surface.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Send');
    const box = send?.getBoundingClientRect();
    const topElement = box ? document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) : null;
    return {
      overflowX: surface.scrollWidth - surface.clientWidth,
      overflowY: surface.scrollHeight - surface.clientHeight,
      sendVisible: Boolean(box && box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight),
      sendUnobstructed: Boolean(send && topElement && (topElement === send || send.contains(topElement))),
    };
  });
  await page.screenshot({ path: resolve(SHOT_DIR, `${testCase.id}-workspace.png`), fullPage: false });

  await page.getByRole('button', { name: 'Quick popup' }).click();
  await page.locator('[data-assistant-surface="popup"]').waitFor();
  const popupDraft = await page.locator('[data-assistant-surface="popup"] textarea[aria-label="Assistant message"]').inputValue();
  const popupMessages = await page.locator('[data-assistant-surface="popup"] .assistant-message').count();
  const popupLayout = await page.locator('.assistant-drawer').evaluate((drawer) => ({
    width: drawer.getBoundingClientRect().width,
    height: drawer.getBoundingClientRect().height,
    overflowX: drawer.scrollWidth - drawer.clientWidth,
    overflowY: drawer.scrollHeight - drawer.clientHeight,
    activeInside: drawer.contains(document.activeElement),
    dialog: drawer.getAttribute('role'),
    modal: drawer.getAttribute('aria-modal'),
  }));
  await page.screenshot({ path: resolve(SHOT_DIR, `${testCase.id}-popup.png`), fullPage: false });

  await page.getByRole('button', { name: 'Full view' }).click();
  await page.locator('[data-assistant-surface="workspace"]').waitFor();
  const returnedDraft = await page.locator('[data-assistant-surface="workspace"] textarea[aria-label="Assistant message"]').inputValue();
  const surfaceCount = await page.locator('[data-assistant-surface]').count();
  const findings = [];
  if (assistantIndex < 0 || reviewIndex < 0 || assistantIndex !== reviewIndex - 1) findings.push('AI Assistant is not immediately before Review in the left navigation.');
  if (workspaceDraft !== popupDraft || popupDraft !== returnedDraft) findings.push('Draft did not remain shared while switching surfaces.');
  if (workspaceMessages !== 2 || popupMessages !== 2) findings.push('Conversation history did not remain shared while switching surfaces.');
  if (surfaceCount !== 1) findings.push('More than one Assistant surface is mounted.');
  if (workspaceLayout.overflowX > 1 || workspaceLayout.overflowY > 1) findings.push('Full workspace overflows its owned viewport.');
  if (!workspaceLayout.sendVisible || !workspaceLayout.sendUnobstructed) findings.push('Full-workspace Send action is hidden or obstructed.');
  if (popupLayout.overflowX > 1 || popupLayout.overflowY > 1) findings.push('Popup container overflows its viewport.');
  if (!popupLayout.activeInside) findings.push('Popup did not move keyboard focus inside.');
  if (popupLayout.dialog !== 'dialog' || popupLayout.modal !== 'true') findings.push('Popup dialog semantics are incomplete.');

  results.push({ case: testCase.id, navOrder, workspaceDraft, popupDraft, returnedDraft, workspaceMessages, popupMessages, surfaceCount, workspaceLayout, popupLayout, findings });
  await context.close();
}

await browser.close();
const failedChecks = results.filter((entry) => entry.findings.length > 0).length;
const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, summary: { checks: results.length, failedChecks }, results };
writeFileSync(resolve(OUT_DIR, 'assistant-surfaces.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-06 Assistant surfaces: ${results.length} checks, ${failedChecks} failures`);
if (failedChecks) process.exitCode = 1;
