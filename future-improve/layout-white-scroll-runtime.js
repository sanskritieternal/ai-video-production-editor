/* Own preview layout initialization and scroll diagnostics; no live app operations. */
(()=>{
 document.body.dataset.reviewWhite='true';
 const main=document.querySelector('.app-main-surface'),root=main?.firstElementChild;
 const workspace=document.body.dataset.reviewWorkspace;
 const canvasWorkspaces=new Set(['IMPORT','DESIGN','SET_DESIGN','SCENE_MAP','SOUND','EDIT','PHOTO','UPSCALE','COMPOSITING','TRIM','POST','EXPORT','NODES']);
 const canvasRegion=n=>n.matches('canvas,svg,video,img,.sp-canvas,.sdx-viewport,.psx-stage,.ng-canvas,.kgraph__stage')||/(?:viewport|viewer|canvas|stage|graph-surface)/i.test(n.className||'');
 function scrollPane(n,name){
  if(!n)return;n.dataset.scrollPane=name||'content';
  if(!n.hasAttribute('tabindex'))n.tabIndex=0;
  if(!n.hasAttribute('aria-label'))n.setAttribute('aria-label',(name||'Content')+' scroll area');
 }
 if(root&&canvasWorkspaces.has(workspace))root.classList.add('review-canvas-workspace');
 if(workspace==='NOTEBOOKLM'&&root){
  root.classList.add('review-research-root');root.firstElementChild?.classList.add('review-research-tabs');
  const body=root.lastElementChild;body.classList.add('review-research-body');
  const panel=body.firstElementChild;
  if(panel&&panel.textContent.includes('Internal Project Research')){
   panel.classList.add('review-research-panel');
   const grid=panel.firstElementChild;grid.classList.add('review-research-grid');
   grid.firstElementChild?.classList.add('review-research-left');grid.lastElementChild?.classList.add('review-research-right');
   scrollPane(grid.firstElementChild,'Research settings and saved dossiers');scrollPane(grid.lastElementChild,'Research results');
  }else if(panel){panel.style.minHeight='0';panel.style.height='100%';if(!panel.classList.contains('kgraph'))scrollPane(panel,'Research content');}
 }
 // Recover clipped form/control panels. Canvas panning regions and the app frame are preserved.
 function repair(){
  if(!main)return 0;let changed=0;
  for(const n of main.querySelectorAll('aside,section,div')){
   if(n===root||canvasRegion(n)||n.closest('svg,canvas')||n.closest('.review-research-left,.review-research-right'))continue;
   const s=getComputedStyle(n);
   if((s.overflowY==='hidden'||s.overflowY==='clip')&&n.clientHeight>50&&n.scrollHeight>n.clientHeight+8&&n.querySelector('button,input,textarea,select')){
    scrollPane(n,'Panel controls');changed++;
   }
  }
  return changed;
 }
 const ready=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 const rgb=value=>{const v=value.match(/[\d.]+/g)?.map(Number)||[];return v.length>=3?[v[0],v[1],v[2],v[3]??1]:[255,255,255,1];};
 const blend=(top,bottom)=>top.slice(0,3).map((c,i)=>c*top[3]+bottom[i]*(1-top[3]));
 const luminance=c=>{const v=c.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});return v[0]*.2126+v[1]*.7152+v[2]*.0722;};
 const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
 function background(n){const chain=[];for(let p=n;p;p=p.parentElement)chain.push(p);let colour=[255,255,255];for(const p of chain.reverse())colour=blend(rgb(getComputedStyle(p).backgroundColor),colour);return colour;}
 function contrast(heal=false){
  const area=[...document.querySelectorAll('[role=dialog][aria-modal=true]')].at(-1)||document.body;
  const issues=[];let checked=0,repaired=0;
  for(const n of area.querySelectorAll('h1,h2,h3,h4,p,span,small,label,button,a,strong,div,summary,input,textarea,select')){
   if(!n.getClientRects().length||n.closest('svg,canvas,[aria-hidden=true]'))continue;
   const own=[...n.childNodes].some(x=>x.nodeType===3&&x.textContent.trim());
   if(!own&&!n.matches('input,textarea,select'))continue;
   const s=getComputedStyle(n);if(s.visibility==='hidden'||s.display==='none')continue;
   const bg=background(n),fg=rgb(s.color);let value=ratio(blend(fg,bg),bg);
   const required=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.66&&Number(s.fontWeight)>=700)?3:4.5;
   checked++;
   if(value+.02<required&&heal){const kind=ratio([32,43,63],bg)>=ratio([255,255,255],bg)?'dark':'light';if(n.dataset.contrastInk!==kind){n.dataset.contrastInk=kind;repaired++;}value=ratio(blend(rgb(getComputedStyle(n).color),bg),bg);}
   if(value+.02<required)issues.push({text:(n.textContent||n.getAttribute('placeholder')||n.value||'').trim().slice(0,90),ratio:Number(value.toFixed(2)),required,className:String(n.className).slice(0,100)});
  }
  return {checked,repaired,issues};
 }
 const audit=async()=>{
  await ready();const repairs=repair();const textRepairs=contrast(true);await ready();
  const tests=[],clipped=[];
  for(const n of document.querySelectorAll('div,section,aside,main,nav,textarea')){
   if(!n.getClientRects().length||n.clientHeight<1)continue;
   const s=getComputedStyle(n),overflow=n.scrollHeight>n.clientHeight+3;
   if(!overflow||!(/auto|scroll/.test(s.overflowY)))continue;
   const start=n.scrollTop;n.scrollTop=n.scrollHeight;const moved=n.scrollTop>0;n.scrollTop=start;
   tests.push({name:n.getAttribute('aria-label')||n.className,clientHeight:n.clientHeight,scrollHeight:n.scrollHeight,scrollable:/auto|scroll/.test(s.overflowY),moved});
  }
  for(const n of document.querySelectorAll('div,section,aside,main,nav')){
   if(!n.getClientRects().length||n.clientWidth<1)continue;const s=getComputedStyle(n);
   if(n.scrollWidth<=n.clientWidth+3||!(/auto|scroll/.test(s.overflowX)))continue;
   const start=n.scrollLeft;n.scrollLeft=n.scrollWidth;const moved=n.scrollLeft>0;n.scrollLeft=start;
   tests.push({axis:'horizontal',name:n.getAttribute('aria-label')||n.className,clientWidth:n.clientWidth,scrollWidth:n.scrollWidth,scrollable:true,moved});
  }
  if(main)for(const n of main.querySelectorAll('aside,section,div')){
   if(canvasRegion(n)||n.clientHeight<50||n.closest('svg,canvas'))continue;
   const s=getComputedStyle(n);
   if((s.overflowY==='hidden'||s.overflowY==='clip')&&n.scrollHeight>n.clientHeight+8&&n.querySelector('button,input,textarea,select'))clipped.push({className:String(n.className).slice(0,130),height:n.clientHeight,contentHeight:n.scrollHeight});
  }
  const textContrast=contrast(false);
  return {workspace,repairs,textRepairs:textRepairs.repaired,textContrast,tests,clipped,passed:tests.every(t=>t.moved&&t.scrollable)&&clipped.length===0&&textContrast.issues.length===0,viewport:{width:innerWidth,height:innerHeight}};
 };
 window.__reviewScrollAudit=audit;
 addEventListener('message',async e=>{if(e.source!==parent||!e.data?.auditScroll)return;const report=await audit();parent.postMessage({layoutReview:true,scrollAudit:true,requestId:e.data.requestId,report},'*');});
 ready().then(()=>{repair();contrast(true);});
})();
