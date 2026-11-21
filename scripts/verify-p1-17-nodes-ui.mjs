#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const baseUrl=process.env.STUDIO_URL||'http://127.0.0.1:5173/studio.html';
const resultDir=resolve('docs/ui-audit/results/p1-17-nodes');const screenshotDir=resolve('docs/ui-audit/screenshots/p1-17-nodes');mkdirSync(resultDir,{recursive:true});mkdirSync(screenshotDir,{recursive:true});
const cases=[{id:'desktop-light',theme:'light',viewport:{width:1440,height:900}},{id:'desktop-dark',theme:'dark',viewport:{width:1440,height:900}},{id:'minimum-light',theme:'light',viewport:{width:1024,height:700}},{id:'compact-dark-150',theme:'dark',viewport:{width:683,height:467}}];
const browser=await chromium.launch({channel:'chrome',headless:true});const results=[];
try{for(const c of cases){
 const context=await browser.newContext({viewport:c.viewport,colorScheme:c.theme});const page=await context.newPage();
 await page.addInitScript(theme=>{localStorage.setItem('ui_theme_v1',theme);localStorage.setItem('ui_mode_v1','pro');localStorage.setItem('studio_onboarding_completed_v1','true');localStorage.setItem('assistant_intro_v1','true');localStorage.setItem('recent_projects_v1','[]');},c.theme);
 await page.goto(baseUrl,{waitUntil:'networkidle'});await page.locator('[data-studio-action="workspace:nodes"]').evaluate(el=>el.click());await page.getByText('Node Space',{exact:true}).waitFor({timeout:30000});const failures=[];
 const queue=page.getByTestId('node-job-queue');const finish=page.getByTestId('node-native-finishing');if(await queue.count()!==1)failures.push('durable queue missing');if(await finish.count()!==1)failures.push('native finishing contract missing');
 const finishText=await finish.innerText();for(const value of ['2–100 saved videos','1080 × 1920','24 fps','source audio','Remote-only URLs are rejected'])if(!finishText.includes(value))failures.push(`finishing limit missing ${value}`);
 await page.getByText('Two-Plate Composite',{exact:true}).click();const inputs=page.getByPlaceholder('Image or video URL...');await inputs.first().fill('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2232%22 height=%2232%22%3E%3Crect width=%2232%22 height=%2232%22 fill=%22%230099cc%22/%3E%3C/svg%3E');await inputs.nth(1).fill('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2232%22 height=%2232%22%3E%3Ccircle cx=%2216%22 cy=%2216%22 r=%2212%22 fill=%22%23ffcc00%22/%3E%3C/svg%3E');await page.waitForTimeout(300);await page.getByRole('button',{name:'Run mode: Run immediately'}).click();const run=page.getByRole('button',{name:'Run graph'});if(!await run.isEnabled())failures.push('local graph cannot start');else await run.click();
 await page.waitForFunction(()=>{const text=document.querySelector('[data-testid="node-job-queue"]')?.textContent||'';return /failed|completed|cancelled/i.test(text);},null,{timeout:30000}).catch(()=>failures.push('local job did not reach a terminal durable state'));
 const queueText=await queue.innerText();if(!queueText.includes('Graph ·'))failures.push('job record missing');if(!queueText.includes('Trace ·'))failures.push('durable trace missing');
 const traceSummary=queue.locator('summary').first();if(await traceSummary.count()){await traceSummary.focus();await page.keyboard.press('Enter');if(!await traceSummary.evaluate(el=>el.parentElement?.hasAttribute('open')))failures.push('trace cannot be opened by keyboard');}
 await page.screenshot({path:resolve(screenshotDir,`${c.id}-keyboard.png`)});
 const layout=await page.evaluate(()=>({overflowX:document.documentElement.scrollWidth-innerWidth,scrollHeight:document.querySelector('.node-workspace')?.scrollHeight||0,clientHeight:document.querySelector('.node-workspace')?.clientHeight||0}));if(layout.overflowX>2)failures.push(`horizontal overflow ${layout.overflowX}px`);
 const scroll=await page.evaluate(()=>{const el=document.querySelector('.node-workspace');if(!(el instanceof HTMLElement))return {required:false,top:0};const required=el.scrollHeight>el.clientHeight+2;if(required)el.scrollTo({top:el.scrollHeight,behavior:'instant'});return {required,top:el.scrollTop};});if(scroll.required&&scroll.top<=0)failures.push('workspace cannot scroll');await page.screenshot({path:resolve(screenshotDir,`${c.id}-scrolled.png`)});
 results.push({...c,layout,scroll,failures});await context.close();
}}finally{await browser.close();}
const report={generatedAt:new Date().toISOString(),summary:{checks:results.length,failures:results.filter(r=>r.failures.length).length},results};writeFileSync(resolve(resultDir,'nodes-ui.json'),JSON.stringify(report,null,2)+'\n');console.log(`P1-17 Nodes UI: ${results.length} layouts, ${report.summary.failures} failures.`);if(report.summary.failures){for(const result of results.filter(r=>r.failures.length))console.error(result.id,result.failures);process.exitCode=1;}
