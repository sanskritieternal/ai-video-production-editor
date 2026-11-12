#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const baseUrl=process.env.STUDIO_URL||'http://127.0.0.1:5173/studio.html';
const resultDir=resolve('docs/ui-audit/results/p1-16-nodes');const screenshotDir=resolve('docs/ui-audit/screenshots/p1-16-nodes');
mkdirSync(resultDir,{recursive:true});mkdirSync(screenshotDir,{recursive:true});
const cases=[
 {id:'desktop-light',theme:'light',viewport:{width:1440,height:900}},
 {id:'desktop-dark',theme:'dark',viewport:{width:1440,height:900}},
 {id:'minimum-light',theme:'light',viewport:{width:1024,height:700}},
 {id:'compact-dark-150',theme:'dark',viewport:{width:683,height:467}},
];
const browser=await chromium.launch({channel:'chrome',headless:true});const results=[];
try{
 for(const c of cases){
  const context=await browser.newContext({viewport:c.viewport,colorScheme:c.theme});const page=await context.newPage();
  await page.addInitScript(theme=>{localStorage.setItem('ui_theme_v1',theme);localStorage.setItem('ui_mode_v1','pro');localStorage.setItem('studio_onboarding_completed_v1','true');localStorage.setItem('assistant_intro_v1','true');localStorage.setItem('recent_projects_v1','[]');},c.theme);
  await page.goto(baseUrl,{waitUntil:'networkidle'});await page.locator('[data-studio-action="workspace:nodes"]').evaluate(el=>el.click());
  await page.getByText('Node Space',{exact:true}).waitFor({timeout:30000});const failures=[];
  const truth=(await page.getByTestId('node-mode-truth').innerText()).replace(/\s+/g,' ');
  for(const value of ['Mixed routing','configured local or provider route','Review before run','second explicit approval'])if(!truth.includes(value))failures.push(`mode truth missing ${value}`);
  if(await page.getByTestId('sampler-truth').count()!==1)failures.push('sampler truth missing');
  if(await page.locator('[data-testid="sampler-truth"] input:not([disabled])').count())failures.push('sampler exposes active fake controls');
  const run=page.getByRole('button',{name:'Review graph'});if(await run.isEnabled())failures.push('invalid empty graph can be reviewed');
  await page.getByPlaceholder('Enter prompt...').fill('A truthful Nodes QA frame.');await page.waitForTimeout(400);
  if(!await run.isEnabled())failures.push('valid graph cannot enter review');
  else {await run.click();await page.getByRole('button',{name:'Approve & run'}).waitFor();const status=await page.locator('.node-workspace').innerText();if(!status.includes('not submitted'))failures.push('review trace does not say not submitted');}
  await page.getByRole('button',{name:'Run mode: Locked'}).click();if(await page.getByRole('button',{name:'Locked',exact:true}).isEnabled())failures.push('locked graph still has an enabled run action');
  await page.getByRole('button',{name:'Run mode: Review before run'}).click();await page.getByRole('button',{name:'Execution mode: Local only'}).click();if(await page.getByRole('button',{name:/Review graph|Approve & run/}).isEnabled())failures.push('provider graph can run in Local only mode');
  await page.getByText('Model',{exact:true}).first().click();if(await page.getByTestId('node-capability-contract').count()!==1)failures.push('selected model has no capability contract');
  const mixedMode=page.getByRole('button',{name:'Execution mode: Mixed routing'});await mixedMode.focus();await page.keyboard.press('Enter');if(await mixedMode.getAttribute('aria-pressed')!=='true')failures.push('execution mode cannot be activated from the keyboard');
  const focusedLabel=await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')||'');if(focusedLabel!=='Execution mode: Mixed routing')failures.push('keyboard focus was not retained on the activated control');
  await page.screenshot({path:resolve(screenshotDir,`${c.id}-keyboard-focus.png`)});
  const layout=await page.evaluate(()=>({overflowX:document.documentElement.scrollWidth-innerWidth,workspaceScrollHeight:document.querySelector('.node-workspace')?.scrollHeight||0,workspaceClientHeight:document.querySelector('.node-workspace')?.clientHeight||0}));if(layout.overflowX>2)failures.push(`horizontal overflow ${layout.overflowX}px`);
  const scroll=await page.evaluate(()=>{const workspace=document.querySelector('.node-workspace');if(!(workspace instanceof HTMLElement))return {required:false,top:0};const required=workspace.scrollHeight>workspace.clientHeight+2;if(required)workspace.scrollTo({top:workspace.scrollHeight,behavior:'instant'});return {required,top:workspace.scrollTop};});
  if(scroll.required&&scroll.top<=0)failures.push('compact workspace cannot be scrolled to its remaining controls');
  await page.screenshot({path:resolve(screenshotDir,`${c.id}-scrolled.png`)});
  await page.evaluate(()=>{const workspace=document.querySelector('.node-workspace');if(workspace instanceof HTMLElement)workspace.scrollTo({top:0,behavior:'instant'});});
  await page.screenshot({path:resolve(screenshotDir,`${c.id}.png`)});results.push({...c,truth,layout,keyboard:{activated:true,focusedLabel},scroll,failures});await context.close();
 }
}finally{await browser.close();}
const report={generatedAt:new Date().toISOString(),summary:{checks:results.length,failures:results.filter(r=>r.failures.length).length},results};writeFileSync(resolve(resultDir,'nodes-ui.json'),JSON.stringify(report,null,2)+'\n');
console.log(`P1-16 Nodes UI: ${results.length} layouts, ${report.summary.failures} failures.`);if(report.summary.failures){for(const r of results.filter(r=>r.failures.length))console.error(r.id,r.failures);process.exitCode=1;}
