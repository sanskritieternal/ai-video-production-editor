import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
 const page=await browser.newPage({viewport:{width:1850,height:960}});
 await page.goto(pathToFileURL(resolve('future-improve/layout-playful-review.html')).href);
 await page.waitForFunction(()=>document.querySelector('#view')?.options.length>0);
 const workspaces=await page.locator('#page option').evaluateAll(nodes=>nodes.map(n=>({id:n.value,label:n.textContent})));
 const results=[];
 for(const [wi,w] of workspaces.entries()){
  await page.locator('#page').selectOption(w.id);
  const views=await page.locator('#view option').evaluateAll(nodes=>nodes.map(n=>({id:n.value,label:n.textContent})));
  for(const v of views){
   await page.locator('#view').selectOption(v.id);
   const frame=page.frameLocator('#preview');await frame.locator(`body[data-review-white=true][data-review-view="${v.id}"]`).waitFor();
   await frame.locator('.app-main-surface').waitFor({state:'visible'});
   await frame.locator('body').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const report=await frame.locator('body').evaluate(()=>{
    const faded=new Map(),strong=new Map(),fadedStructural=new Map();let visible=0,bordered=0;
    for(const n of document.body.querySelectorAll('*')){
     const r=n.getBoundingClientRect();if(r.width<8||r.height<8||r.bottom<0||r.top>innerHeight)continue;
     visible++;const s=getComputedStyle(n);const borders=['Left','Right','Top','Bottom'].filter(side=>parseFloat(s['border'+side+'Width'])>=1&&s['border'+side+'Style']!=='none');
     if(!borders.length)continue;bordered++;
     for(const side of borders){const color=s['border'+side+'Color'];const m=color.match(/rgba?\(([^)]+)\)/);if(!m)continue;const parts=m[1].split(',').map(Number);const alpha=parts.length===4?parts[3]:1;const approx=parts.slice(0,3).map(c=>Math.round(c*alpha+255*(1-alpha)));const brightness=approx.reduce((a,b)=>a+b,0)/3;
      if(alpha===0)continue;const key=n.className&&typeof n.className==='string'?n.className.split(/\s+/).slice(0,3).join(' '):n.tagName.toLowerCase();
      const isFaded=brightness>230;const group=isFaded?faded:strong;group.set(key,(group.get(key)||0)+1);if(isFaded&&r.width>=100&&r.height>=100)fadedStructural.set(key,(fadedStructural.get(key)||0)+1);
     }
    }
    const top=m=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,12);
    return {visible,bordered,faded:top(faded),fadedStructural:top(fadedStructural),strong:top(strong),fadedTotal:[...faded.values()].reduce((a,b)=>a+b,0),fadedStructuralTotal:[...fadedStructural.values()].reduce((a,b)=>a+b,0)};
   });results.push({workspace:w.id,view:v.label,...report});
  }
  console.log(`${wi+1}/${workspaces.length} ${w.id}: ${views.length} views`);
 }
 const summary={views:results.length,viewsWithFadedBorders:results.filter(r=>r.fadedTotal).length,totalFadedBorderSides:results.reduce((a,r)=>a+r.fadedTotal,0),viewsWithFadedStructuralBorders:results.filter(r=>r.fadedStructuralTotal).length,totalFadedStructuralBorderSides:results.reduce((a,r)=>a+r.fadedStructuralTotal,0)};
 await writeFile('future-improve/border-audit.json',JSON.stringify({summary,results},null,2));
 console.log(JSON.stringify(summary));
}finally{await browser.close();}
