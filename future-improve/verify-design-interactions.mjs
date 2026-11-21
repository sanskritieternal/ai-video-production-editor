import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
 const page=await browser.newPage({viewport:{width:1500,height:900}});
 await page.goto(pathToFileURL(resolve('future-improve/layout-playful-review.html')).href);
 await page.waitForFunction(()=>document.querySelector('#page')?.options.length>0);
 await page.locator('#page').selectOption('DESIGN_STUDY');
 for(const workspace of ['VIDEO_GEN','SOUND','EDIT','EXPORT','AI_ASSISTANT']){
  await page.locator('#view').selectOption('design-study-'+workspace.toLowerCase());
  const frame=page.frameLocator('#preview');
  const lab=frame.locator('.review-design-lab');
  await lab.waitFor();
  assert.equal(await frame.locator('body').getAttribute('data-review-view'),'design-study-'+workspace.toLowerCase());
  assert.match(await lab.innerText(),/Workspace design study/);
  await lab.getByRole('tab',{name:'Job states'}).click();
  assert.equal(await lab.locator('.review-design-job').count(),5);
  await lab.getByRole('tab',{name:'Layout'}).click();
  await lab.getByLabel('Inspector width percentage').fill('52');
  assert.equal(await lab.locator('output').textContent(),'52%');
  await lab.getByRole('button',{name:'Reset layout'}).click();
  assert.equal(await lab.locator('output').textContent(),'38%');
 }
 await page.locator('#page').selectOption('AI_ASSISTANT');
 const assistant=page.frameLocator('#preview');
 await assistant.locator('.review-assistant-page').waitFor({state:'visible'});
 assert.equal(await assistant.locator('.ai-tool-dock').isVisible(),true,'Original AI Tools dock remains visible');
 console.log('Design interaction browser checks passed for five workspaces.');
}finally{await browser.close();}
