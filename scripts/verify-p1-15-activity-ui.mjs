#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const baseUrl = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const resultDir = resolve('docs/ui-audit/results/p1-15-activity');
const screenshotDir = resolve('docs/ui-audit/screenshots/p1-15-activity');
mkdirSync(resultDir, { recursive: true }); mkdirSync(screenshotDir, { recursive: true });
const cases = [
  { id: 'desktop-light', theme: 'light', viewport: { width: 1440, height: 900 } },
  { id: 'desktop-dark', theme: 'dark', viewport: { width: 1440, height: 900 } },
  { id: 'minimum-light', theme: 'light', viewport: { width: 1024, height: 700 } },
  { id: 'compact-dark-150', theme: 'dark', viewport: { width: 683, height: 467 } },
];
const now = Date.now();
const seededTasks = [
  { id:'qa-running', label:'Filming · 4 shots', kind:'video', provider:'VEO Studio', key:'qa:filming', projectId:'qa', workspaceId:'project.filming', originLabel:'QA project · Filming', status:'running', progress:null, message:'Shot 2 of 4 is rendering', startedAt:now-8000, updatedAt:now-1000 },
  { id:'qa-done', label:'Storyboard · 8 frames', kind:'image', provider:'Gemini', projectId:'qa', workspaceId:'project.storyboard', originLabel:'QA project · Storyboard', status:'done', progress:1, message:'8 frames ready', startedAt:now-30000, updatedAt:now-5000, finishedAt:now-5000 },
  { id:'qa-failed', label:'Soundtrack', kind:'audio', provider:'Sonauto', projectId:'qa', workspaceId:'sound', originLabel:'QA project · Sound', status:'failed', progress:null, message:'Provider did not return audio', error:'Provider did not return audio', startedAt:now-20000, updatedAt:now-6000, finishedAt:now-6000 },
  { id:'qa-cancelled', label:'Local model download', kind:'upload', provider:'Ollama', projectId:'qa', workspaceId:'local-ai', originLabel:'QA project · Local AI', status:'cancelled', progress:.4, message:'Download stopped', startedAt:now-18000, updatedAt:now-7000, finishedAt:now-7000 },
];
const browser = await chromium.launch({ channel:'chrome', headless:true });
const results = [];
try {
  for (const testCase of cases) {
    const context = await browser.newContext({ viewport:testCase.viewport, colorScheme:testCase.theme });
    const page = await context.newPage();
    await page.addInitScript(({theme,tasks}) => {
      localStorage.setItem('ui_theme_v1', theme); localStorage.setItem('ui_mode_v1','pro');
      localStorage.setItem('studio_onboarding_completed_v1','true'); localStorage.setItem('assistant_intro_v1','true');
      localStorage.setItem('recent_projects_v1','[]'); localStorage.setItem('studio_task_center_v2', JSON.stringify(tasks));
    }, { theme:testCase.theme, tasks:seededTasks });
    await page.goto(baseUrl, { waitUntil:'networkidle' });
    const activity = page.locator('button.toolbar-activity');
    await activity.focus(); await activity.press('Space');
    let keyboardOpened = await page.getByText('Tasks', { exact:true }).isVisible().catch(() => false);
    if (!keyboardOpened) await activity.click();
    await page.getByText('Tasks', { exact:true }).waitFor();
    const text = await page.locator('.status-card--tasks').innerText();
    const layout = await page.evaluate(() => ({ overflowX:document.documentElement.scrollWidth-innerWidth, drawerVisible:Boolean(document.querySelector('.status-card--tasks')), focused:document.activeElement?.classList.contains('toolbar-activity') || false }));
    const failures = [];
    for (const expected of ['Interrupted','Succeeded','Failed','Cancelled','QA project · Filming','Open']) if (!text.includes(expected)) failures.push(`missing ${expected}`);
    if (await page.locator('[aria-label="Filming · 4 shots: in progress"][aria-valuenow]').count()) failures.push('indeterminate task exposes a fake percentage');
    if (layout.overflowX > 2) failures.push(`horizontal overflow ${layout.overflowX}px`);
    await page.screenshot({ path:resolve(screenshotDir, `${testCase.id}.png`) });
    results.push({ ...testCase, layout, failures }); await context.close();
  }
} finally { await browser.close(); }
const report = { generatedAt:new Date().toISOString(), summary:{ checks:results.length, failures:results.filter(r=>r.failures.length).length }, results };
writeFileSync(resolve(resultDir,'activity-ui.json'), `${JSON.stringify(report,null,2)}\n`);
console.log(`P1-15 Activity UI: ${results.length} layouts, ${report.summary.failures} failures.`);
if (report.summary.failures) process.exitCode=1;
