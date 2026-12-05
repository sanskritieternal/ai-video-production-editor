#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), 'docs/ui-audit/results/p1-08-agent');
const SHOT_DIR = resolve(process.cwd(), 'docs/ui-audit/screenshots/p1-08-agent');
const CASES = [
  { id: 'desktop-light', viewport: { width: 1600, height: 1000 }, theme: 'light' },
  { id: 'desktop-dark', viewport: { width: 1600, height: 1000 }, theme: 'dark' },
  { id: 'minimum-light', viewport: { width: 683, height: 467 }, theme: 'light' },
  { id: 'minimum-dark', viewport: { width: 683, height: 467 }, theme: 'dark' },
];

const stamp = '2026-11-11T00:00:00.000Z';
const approval = { id: 'approval-qa', capabilityId: 'set_project_phase', reason: 'Storyboard changes project state. Approval is required before execution.', createdAt: stamp, taskId: 'task-awaiting_approval', requestedBy: { id: 'qa', name: 'QA Director' } };
const step = (id, title, status, capabilityId, detail) => ({ id, title, status, capabilityId, policy: 'approval_required', input: { phase: 'storyboard' }, detail, updatedAt: stamp });
const task = (id, status, stepStatus, detail) => ({ id, title: `QA ${status}`, goal: 'Verify handoff', agent: 'automation', status, policy: 'approval_required', originProjectId: 'p1-08-project', originThreadId: `thread-${status}`, steps: [step(`step-${status}`, 'Open Storyboard', stepStatus, 'set_project_phase', detail)], approvalRequest: status === 'awaiting_approval' ? approval : null, createdAt: stamp, updatedAt: stamp, resultSummary: detail });

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(SHOT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];

for (const testCase of CASES) {
  console.log(`Checking ${testCase.id}…`);
  const context = await browser.newContext({ viewport: testCase.viewport, colorScheme: testCase.theme });
  const page = await context.newPage();
  await page.addInitScript(({ theme, stamp, approval }) => {
    const threadDefs = [
      ['awaiting_approval', 'Awaiting approval'], ['queued', 'Queued run'], ['yielded', 'Yielded run'],
      ['manual_switch', 'Manual switch run'], ['failed', 'Failed run'], ['cancelled', 'Cancelled run'], ['completed', 'Completed run'],
    ];
    const makeStep = (status, detail) => ({ id: `step-${status}`, title: 'Open Storyboard', status, capabilityId: 'set_project_phase', policy: 'approval_required', input: { phase: 'storyboard' }, detail, updatedAt: stamp });
    const makeTask = (key, status, stepStatus, detail) => ({ id: `task-${key}`, title: `QA ${key}`, goal: 'Verify handoff', agent: 'automation', status, policy: 'approval_required', originProjectId: 'p1-08-project', originThreadId: `thread-${key}`, steps: [makeStep(stepStatus, detail)], approvalRequest: key === 'awaiting_approval' ? approval : null, createdAt: stamp, updatedAt: stamp, resultSummary: detail });
    const tasks = {
      awaiting_approval: makeTask('awaiting_approval', 'awaiting_approval', 'blocked', 'Waiting for approval.'),
      queued: makeTask('queued', 'queued', 'pending', 'Ready to run.'),
      yielded: makeTask('yielded', 'queued', 'pending', 'Paused for manual control.'),
      manual_switch: makeTask('manual_switch', 'queued', 'pending', 'Ready for manual-switch verification.'),
      failed: makeTask('failed', 'failed', 'failed', 'Provider failed. Check the connection, then retry.'),
      cancelled: makeTask('cancelled', 'cancelled', 'cancelled', 'Stopped by user.'),
      completed: makeTask('completed', 'completed', 'completed', 'Verified complete.'),
    };
    tasks.manual_switch.steps[0] = { ...tasks.manual_switch.steps[0], title: 'Apply Director Treatment', capabilityId: 'apply_director_treatment', input: {} };
    localStorage.setItem('ui_theme_v1', theme);
    localStorage.setItem('ui_mode_v1', 'pro');
    localStorage.setItem('studio_onboarding_completed_v1', 'true');
    localStorage.setItem('assistant_intro_v1', 'true');
    localStorage.setItem('assistant_coach_enabled_v1', 'false');
    localStorage.setItem('assistant_unsaved_project_id_v1', 'p1-08-project');
    localStorage.setItem('startup_preferences_v1', JSON.stringify({ startupWorkspace: 'PROJECT', openLastProject: false, studioAgentMode: 'agent', studioAgentApprovalMode: 'important_only' }));
    localStorage.setItem('assistant_conversations_v1', JSON.stringify({ version: 1, legacyMessages: [], projects: { 'p1-08-project': { id: 'p1-08-project', label: 'Untitled project', activeThreadId: 'thread-awaiting_approval', threads: threadDefs.map(([key, title]) => ({ id: `thread-${key}`, projectId: 'p1-08-project', title, provider: 'gemini', mode: 'chat', createdAt: stamp, updatedAt: stamp, messages: [], draft: '', attachments: [], scrollTop: 0, archived: false, agentSessionIds: {} })) } } }));
    const contexts = {};
    for (const [key] of threadDefs) {
      const actualKey = key === 'yielded' ? 'yielded' : key;
      const taskKey = key === 'yielded' ? 'yielded' : key;
      contexts[`p1-08-project::thread-${key}`] = { projectId: 'p1-08-project', threadId: `thread-${key}`, tasks: [tasks[taskKey]], activeTaskId: tasks[taskKey].id, approvalBundle: key === 'awaiting_approval' ? { id: 'bundle', taskId: tasks[taskKey].id, title: tasks[taskKey].title, createdAt: stamp, approvedAt: stamp, autoApproveRemaining: true } : null, yielded: key === 'yielded', yieldReason: key === 'yielded' ? 'Manual workspace switch detected. Studio Agent yielded control.' : null, pendingApproval: key === 'awaiting_approval' ? approval : null, pendingInput: key === 'awaiting_approval' ? { phase: 'storyboard' } : null, updatedAt: stamp };
    }
    localStorage.setItem('studio_agent_handoff_v1', JSON.stringify({ version: 1, contexts }));
    localStorage.setItem('user_profiles_v1', JSON.stringify([{ id: 'qa-director', name: 'QA Director', role: 'director' }]));
    localStorage.setItem('active_profile_id_v1', 'qa-director');
  }, { theme: testCase.theme, stamp, approval });

  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.locator('[data-studio-action="workspace:ai_assistant"]').first().click();
  let surface = page.locator('[data-assistant-surface="workspace"]');
  await surface.waitFor({ state: 'attached', timeout: 20_000 });
  await page.waitForTimeout(200);
  const hideActivity = page.getByTitle('Hide activity');
  if (await hideActivity.count()) await hideActivity.click({ force: true });
  await surface.waitFor({ timeout: 20_000 });
  const card = () => surface.locator('[aria-label="Studio Agent"]');
  await card().waitFor();
  const initial = { task: await card().getAttribute('data-agent-task-status'), approval: await card().getByText(/Approval requested:/).count(), scope: await card().getByText(/Approval scope:/).count(), origin: await card().getByText(/Origin:/).textContent() };

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.locator('[data-studio-action="workspace:ai_assistant"]').first().click();
  surface = page.locator('[data-assistant-surface="workspace"]');
  await surface.waitFor({ state: 'attached', timeout: 20_000 });
  await page.waitForTimeout(200);
  if (await page.getByTitle('Hide activity').count()) await page.getByTitle('Hide activity').click({ force: true });
  await surface.waitFor();
  await surface.locator('[aria-label="Studio Agent"]').waitFor();
  const restoredApproval = await surface.locator('[aria-label="Studio Agent"]').getByText(/Approval requested:/).count();
  await surface.locator('[aria-label="Studio Agent"]').getByRole('button', { name: 'Reject' }).click({ force: true });
  await page.waitForTimeout(50);
  const rejectedTaskStatus = await surface.locator('[aria-label="Studio Agent"]').getAttribute('data-agent-task-status');

  const select = surface.getByLabel('Current conversation');
  await select.selectOption('thread-yielded');
  await page.waitForFunction(() => document.querySelector('[data-assistant-surface="workspace"] [aria-label="Studio Agent"]')?.getAttribute('data-agent-yielded') === 'true');
  const yieldedText = await surface.locator('[aria-label="Studio Agent"]').getByText(/Manual control active/).textContent();
  const resumeVisible = await surface.locator('[aria-label="Studio Agent"]').getByRole('button', { name: 'Resume Agent' }).count();
  await surface.locator('[aria-label="Studio Agent"]').getByRole('button', { name: 'Stop run' }).click({ force: true });
  await page.waitForTimeout(100);
  const stoppedTaskStatus = await surface.locator('[aria-label="Studio Agent"]').getAttribute('data-agent-task-status');

  await select.selectOption('thread-failed');
  await page.waitForFunction(() => document.querySelector('[data-assistant-surface="workspace"] [aria-label="Studio Agent"]')?.getAttribute('data-agent-task-status') === 'failed');
  const failedRetry = await surface.locator('[aria-label="Studio Agent"]').getByRole('button', { name: 'Retry Run' }).count();
  await select.selectOption('thread-cancelled');
  await page.waitForFunction(() => document.querySelector('[data-assistant-surface="workspace"] [aria-label="Studio Agent"]')?.getAttribute('data-agent-task-status') === 'cancelled');
  const cancelledRetry = await surface.locator('[aria-label="Studio Agent"]').getByRole('button', { name: 'Retry Run' }).count();
  await select.selectOption('thread-completed');
  await page.waitForFunction(() => document.querySelector('[data-assistant-surface="workspace"] [aria-label="Studio Agent"]')?.getAttribute('data-agent-task-status') === 'completed');
  const completedActions = await surface.locator('[aria-label="Studio Agent"]').getByRole('button', { name: /Retry Run|Resume Run|Stop run/ }).count();

  await surface.locator('[aria-label="Studio Agent"]').getByRole('button', { name: 'Manual only' }).click({ force: true });
  await surface.locator('[aria-label="Studio Agent"]').getByRole('button', { name: 'Every action' }).click({ force: true });
  const settingsPersisted = await page.evaluate(() => JSON.parse(localStorage.getItem('startup_preferences_v1') || '{}'));
  await surface.locator('[aria-label="Studio Agent"]').getByRole('button', { name: 'Agent mode' }).click({ force: true });
  await surface.locator('[aria-label="Studio Agent"]').getByRole('button', { name: 'Important decisions' }).click({ force: true });

  await page.getByRole('button', { name: 'Quick popup' }).click({ force: true });
  surface = page.locator('[data-assistant-surface="popup"]');
  await surface.waitFor();
  const popupCard = surface.locator('[aria-label="Studio Agent"]');
  const popupTask = await popupCard.getAttribute('data-agent-task-status');
  const popupControls = await popupCard.getByRole('group', { name: 'Studio Agent mode' }).count();
  await surface.getByLabel('Current conversation').selectOption('thread-queued');
  await page.waitForFunction(() => document.querySelector('[data-assistant-surface="popup"] [aria-label="Studio Agent"]')?.getAttribute('data-agent-task-status') === 'queued');
  await page.evaluate(() => {
    window.__p108AgentStates = [];
    const card = document.querySelector('[data-assistant-surface="popup"] [aria-label="Studio Agent"]');
    if (!card) return;
    const record = () => { const value = card.getAttribute('data-agent-status'); if (value && !window.__p108AgentStates.includes(value)) window.__p108AgentStates.push(value); };
    record(); new MutationObserver(record).observe(card, { attributes: true, attributeFilter: ['data-agent-status'] });
  });
  await popupCard.getByRole('button', { name: 'Resume Run' }).click({ force: true });
  await page.waitForFunction(() => document.querySelector('[data-assistant-surface="popup"] [aria-label="Studio Agent"]')?.getAttribute('data-agent-task-status') === 'completed', undefined, { timeout: 30_000 });
  const resumedStates = await page.evaluate(() => window.__p108AgentStates || []);
  await surface.getByLabel('Current conversation').selectOption('thread-manual_switch');
  await page.waitForFunction(() => document.querySelector('[data-assistant-surface="popup"] [aria-label="Studio Agent"]')?.getAttribute('data-agent-task-status') === 'queued');
  void popupCard.getByRole('button', { name: 'Resume Run' }).click({ force: true });
  await page.waitForFunction(() => document.querySelector('[data-assistant-surface="popup"] [aria-label="Studio Agent"]')?.getAttribute('data-agent-status') === 'awaiting_approval', undefined, { timeout: 10_000 });
  const controlActiveBeforeManualSwitch = await popupCard.getAttribute('data-agent-control-active');
  await page.locator(':is(.app-sidebar, .vside) [data-studio-action="workspace:edit"]').evaluate((element) => element.click());
  await page.waitForTimeout(1000);
  const manualSwitchRecord = await page.evaluate(() => JSON.parse(localStorage.getItem('studio_agent_handoff_v1') || '{}').contexts?.['p1-08-project::thread-manual_switch'] || null);
  const manualSwitchYielded = manualSwitchRecord?.yielded ? 'true' : 'false';
  const manualSwitchReason = manualSwitchRecord?.yieldReason || null;
  if (!(await page.locator('[data-assistant-surface="popup"]').count())) {
    await page.getByRole('button', { name: 'Open AI tools' }).click({ force: true });
    await page.getByTitle('AI Assistant').click({ force: true });
    surface = page.locator('[data-assistant-surface="popup"]');
    await surface.waitFor();
  }
  const layout = await page.locator('.assistant-drawer').evaluate((drawer) => ({ overflowX: drawer.scrollWidth - drawer.clientWidth, overflowY: drawer.scrollHeight - drawer.clientHeight }));
  await page.screenshot({ path: resolve(SHOT_DIR, `${testCase.id}.png`), fullPage: false });

  const findings = [];
  if (initial.task !== 'awaiting_approval' || !initial.approval || !initial.scope) findings.push('Awaiting-approval state or scope was not visible.');
  if (!initial.origin?.includes('Awaiting approval')) findings.push('Origin project/thread was not visible.');
  if (!restoredApproval || rejectedTaskStatus !== 'failed') findings.push('Pending approval did not survive reload or reject safely.');
  if (!yieldedText || !resumeVisible || stoppedTaskStatus !== 'cancelled') findings.push('Yield reason, resume, or stop action was not correct.');
  if (!failedRetry || !cancelledRetry || completedActions) findings.push('Failure/cancel/completed recovery actions were incorrect.');
  if (settingsPersisted.studioAgentMode !== 'manual' || settingsPersisted.studioAgentApprovalMode !== 'every_action') findings.push('Mode/approval controls did not persist.');
  if (popupTask !== 'completed' || !popupControls) findings.push('Popup did not retain the same task and controls.');
  if (!resumedStates.includes('acting') || !resumedStates.includes('completed')) findings.push('Resume did not expose running and completed states.');
  if (controlActiveBeforeManualSwitch !== 'true' || manualSwitchYielded !== 'true' || !manualSwitchReason?.includes('Manual workspace switch')) findings.push('Manual navigation did not yield with an actionable reason.');
  if (layout.overflowX > 1 || layout.overflowY > 1) findings.push('Agent handoff UI overflowed the popup.');
  results.push({ case: testCase.id, initial, restoredApproval, rejectedTaskStatus, yieldedText, resumeVisible, stoppedTaskStatus, failedRetry, cancelledRetry, completedActions, settingsPersisted, popupTask, popupControls, resumedStates, controlActiveBeforeManualSwitch, manualSwitchYielded, manualSwitchReason, layout, findings });
  await context.close();
}

await browser.close();
const failedChecks = results.filter((entry) => entry.findings.length).length;
const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, summary: { checks: results.length, failedChecks }, results };
writeFileSync(resolve(OUT_DIR, 'agent-handoff.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-08 Studio Agent handoff: ${results.length} checks, ${failedChecks} failures`);
if (failedChecks) process.exitCode = 1;
