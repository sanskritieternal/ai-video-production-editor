/* Standalone preview navigation. No production handlers, app storage or provider clients. */
(async()=>{
 const compressed=Uint8Array.from(atob(document.getElementById('payload').textContent.trim()),c=>c.charCodeAt(0));
 const decoded=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
 const data=JSON.parse(decoded);
 const $=id=>document.getElementById(id);
 const frame=$('preview'), page=$('page'), view=$('view');
 const app='src/App.tsx:', hub='src/workspaces/ProjectHubWorkspace.tsx:';
 let current, previous;
 const note=text=>$('note').textContent=text;
 const option=(label,value)=>{const o=document.createElement('option');o.textContent=label;o.value=value;return o;};
 for(const [id,label]of data.workspaces)page.append(option(label,id));
 function frameRuntime(){
  const send=value=>parent.postMessage({layoutReview:true,...value},'*');
  document.querySelectorAll('input[type=file]').forEach(el=>el.disabled=true);
  document.querySelectorAll('input[type=password]').forEach(el=>{el.placeholder='Review only — do not enter credentials';el.readOnly=true;});
  document.addEventListener('submit',e=>e.preventDefault());
  document.querySelectorAll('[role=dialog]').forEach(d=>{d.setAttribute('aria-modal','true');if(!d.hasAttribute('aria-label')&&!d.hasAttribute('aria-labelledby'))d.setAttribute('aria-label','Preview dialog');});
  const firstDialog=document.querySelector('[role=dialog]');
  if(firstDialog){const a=firstDialog.querySelector('button,input:not([type=hidden]),select,[tabindex="0"]');a?.focus();}
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'){send({action:'closeDialog'});return;}
   const d=document.querySelector('[role=dialog][aria-modal=true]');
   if(e.key==='Tab'&&d){const items=[...d.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]')].filter(el=>el.getClientRects().length);const first=items[0],last=items.at(-1);if(!first)return;if(e.shiftKey&&(document.activeElement===first||!d.contains(document.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&(document.activeElement===last||!d.contains(document.activeElement))){e.preventDefault();first.focus();}}
  });
  document.addEventListener('click',e=>{
   const el=e.target.closest('button,a,[data-review-nav]');if(!el)return;
   if(el.tagName==='A')e.preventDefault();
   if(el.hasAttribute('data-review-nav')){try{send({action:'patch',patch:JSON.parse(el.getAttribute('data-review-nav'))});return;}catch{}}
   const action=el.getAttribute('data-studio-action')||'';
   if(action.startsWith('workspace:')){send({action:'workspace',workspace:action.slice(10).toUpperCase()});return;}
   const label=(el.textContent||'').trim().replace(/\s+/g,' '), aria=el.getAttribute('aria-label')||'';
   if(/sidebar/i.test(aria)){const nav=document.querySelector('.app-sidebar');nav?.classList.toggle('app-sidebar--collapsed');el.setAttribute('aria-expanded',String(!nav?.classList.contains('app-sidebar--collapsed')));return;}
   if(label==='Settings'||el.title==='Settings & API keys'){send({action:'settings'});return;}
   if(/^close$/i.test(label)||/^close/i.test(aria)){send({action:'closeDialog'});return;}
   const automation=el.getAttribute('data-automation-id')||'';
   if(automation.startsWith('sound-view-')){send({action:'soundView',view:automation.slice(11)});return;}
   if(/^(Premiere|DaVinci)$/i.test(label)){send({action:'exportView',view:label.toLowerCase()});return;}
   if(el.closest('.ai-tool-dock')){send({action:'notice',label:'AI Tools: live assistant actions are disabled in this layout review.'});return;}
   send({action:'notice',label:(label||aria||el.title||'Action')+': preview only; no live operation was run.'});
  });
 }
 function show(spec){
  if(!spec)return;
  if(current?.id!==spec.id)previous=current;
  current=spec;page.value=spec.workspace;
  const options=data.pages.filter(p=>p.workspace===spec.workspace);
  view.replaceChildren(...options.map(p=>option(p.label,p.id)));view.value=spec.id;
  let markup=data.markup[spec.sameAs||spec.id].replace(/__LAYOUT_ASSET_(\d+)__/g,(_,id)=>data.assets[Number(id)]);
  const corrected=$('layout').value==='corrected';
  const css=data.css+(corrected?'\n'+data.corrections:'');
  // No external operations: the sandbox has no app origin, storage, downloads or popups.
  const policy="default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; img-src data:; script-src 'unsafe-inline'; connect-src 'none'; media-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'";
  frame.srcdoc='<!doctype html><html lang="en" data-platform="windows" data-runtime="electron"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><style>'+css+'</style></head><body class="app-shell" data-theme="light"><div id="root">'+markup+'</div><script>('+frameRuntime.toString()+')();<\/script></body></html>';
  $('status').textContent=data.workspaces.length+' pages · '+data.pages.length+' captured views';
  note(spec.label+' · '+(corrected?'Separate layout corrections':'Current app CSS')+' · Static review; live operations disabled.');
  const state={page:spec.workspace,view:spec.id,layout:$('layout').value,screen:$('screen').value};
  history.replaceState(null,'','#'+new URLSearchParams(state));
 }
 function nearest(patch,workspace=current.workspace,storeMatch=()=>true){
  const candidates=data.pages.filter(p=>p.workspace===workspace&&Object.entries(patch).every(([k,v])=>JSON.stringify(p.patch[k])===JSON.stringify(v))&&storeMatch(p));
  if(!candidates.length){note('This state is not captured. Choose a view from the View menu; no live action was run.');return;}
  const score=p=>Object.entries(current.patch).reduce((n,[k,v])=>n+(JSON.stringify(p.patch[k])===JSON.stringify(v)?4:0),0)-Object.keys(p.patch).length;
  candidates.sort((a,b)=>score(b)-score(a));show(candidates[0]);
 }
 addEventListener('message',e=>{
  if(e.source!==frame.contentWindow||e.data?.layoutReview!==true)return;
  const m=e.data;
  if(m.action==='workspace'){show(data.pages.find(p=>p.workspace===m.workspace));return;}
  if(m.action==='settings'){show(data.pages.find(p=>p.label==='Settings / Providers'));return;}
  if(m.action==='patch'){nearest(m.patch);return;}
  if(m.action==='closeDialog'){if(current.patch[app+'showSettings']||Object.keys(current.patch).some(k=>/sheet|showPresets/.test(k))){show(previous&&previous.id!==current.id&&!previous.patch[app+'showSettings']?previous:data.pages.find(p=>p.workspace===current.workspace));}return;}
  if(m.action==='soundView'){show(data.pages.find(p=>p.label==='Sound / '+({studio:'Studio',fairlight:'Fairlight',protools:'Protools'}[m.view])));return;}
  if(m.action==='exportView'){nearest({},'EXPORT',p=>p.stores?.export?.view===m.view);return;}
  if(m.action==='notice')note(m.label);
 });
 page.addEventListener('change',()=>show(data.pages.find(p=>p.workspace===page.value)));
 view.addEventListener('change',()=>show(data.pages.find(p=>p.id===view.value)));
 $('layout').addEventListener('change',()=>show(current));
 function resize(){const value=$('screen').value;if(value==='fit'){frame.style.width='100%';frame.style.height='100%';}else{const [w,h]=value.split('x');frame.style.width=w+'px';frame.style.height=h+'px';}if(current)show(current);}
 $('screen').addEventListener('change',resize);
 $('about').onclick=()=>$('aboutDialog').showModal();$('closeAbout').onclick=()=>$('aboutDialog').close();
 const params=new URLSearchParams(location.hash.slice(1));
 if(['original','corrected'].includes(params.get('layout')))$('layout').value=params.get('layout');
 if([...$('screen').options].some(o=>o.value===params.get('screen')))$('screen').value=params.get('screen');
 show(data.pages.find(p=>p.id===params.get('view'))||data.pages.find(p=>p.workspace===(params.get('page')||'PROJECT')));resize();
})().catch(error=>{document.getElementById('note').textContent='Could not open preview: '+error.message;});
