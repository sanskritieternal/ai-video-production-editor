import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
 const page=await browser.newPage({viewport:{width:1850,height:960},deviceScaleFactor:1});
 await page.goto(pathToFileURL(resolve('future-improve/layout-playful-review.html')).href);
 await page.waitForFunction(()=>document.querySelector('#page')?.options.length>0);
 for(const workspace of ['PLUGINS','TEAM','MOODBOARD','EDIT','AI_ASSISTANT']){
  await page.locator('#page').selectOption(workspace);
  await page.frameLocator('#preview').locator(`body[data-review-white=true][data-review-workspace="${workspace}"]`).waitFor();
  await page.frameLocator('#preview').locator(({MOODBOARD:'.mood-sidebar',PLUGINS:'.plugins-sidebar',TEAM:'.team-page__grid',EDIT:'.edit-workspace',AI_ASSISTANT:'.review-assistant-page'})[workspace]).waitFor({state:'visible'});
  await page.waitForTimeout(100);
  await page.screenshot({path:`future-improve/border-review-${workspace.toLowerCase()}.png`});
 }
 console.log('Captured Plugins, Team, Moodboard, Timeline and Assistant review screenshots.');
}finally{await browser.close();}
