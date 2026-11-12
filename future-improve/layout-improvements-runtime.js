/* Runs only inside the standalone preview's sandbox. No network, app IPC or storage. */
(()=>{
 const data=window.__reviewData;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const button=(text,fn,cls='review-chat-button')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b;};
 const notice=text=>parent.postMessage({layoutReview:true,action:'notice',label:text},'*');
 const scope=document.querySelector('.app-main-surface');
 const root=scope?.firstElementChild;if(root)root.dataset.reviewRoot='true';
 const annotate=container=>{
  container.querySelectorAll('[class]').forEach(n=>{
   const classes=[...n.classList];
   if(classes.some(c=>/^bg-(?:gray|slate|zinc|neutral|stone)-(?:[5-9]\d\d|950)(?:\/|$)/.test(c)||/^bg-\[#(?:0|1|2|3)/i.test(c)||/^bg-black/.test(c)))n.dataset.reviewSurface=classes.some(c=>/bg-gray-950|bg-black|bg-slate-950/.test(c))?'well':'panel';
   if(classes.some(c=>/^bg-gradient/.test(c)))n.dataset.reviewSurface='panel';
   if(classes.some(c=>/^text-(?:gray|slate|zinc|neutral|stone)-[1-9]\d\d$/.test(c)))n.dataset.reviewText=classes.some(c=>/^text-.*-[1-3]\d\d$/.test(c))?'primary':'secondary';
   if(classes.includes('text-white'))n.dataset.reviewText='primary';
   if(classes.some(c=>/^text-(?:indigo|sky|cyan|blue)-(?:100|200|300|400)$/.test(c)))n.dataset.reviewText='accent';
   if(classes.some(c=>/^border-(?:gray|slate|white|black)/.test(c)))n.dataset.reviewBorder='true';
   if(classes.some(c=>/^bg-(?:indigo|sky|cyan|blue)-[5-7]\d\d$/.test(c))){n.dataset.reviewAccent='true';delete n.dataset.reviewSurface;}
  });
 };
 if(scope)annotate(scope);
 // All finite changes are visual simulations. Original operations remain disconnected.
 if(document.body.dataset.reviewWorkspace==='VIDEO_GEN'&&root){
  const action=root.querySelector('.generation-action-bar');
  const grid=root.querySelector('.grid.gap-6');
  if(grid){grid.classList.add('review-video-layout');grid.firstElementChild?.classList.add('review-video-form');
   const adjust=el('div','review-video-adjust');adjust.append(el('span','', 'Settings and results adapt to available space.'));
   const label=el('label','','Settings panel width');const range=el('input');range.type='range';range.min='45';range.max='70';range.value='60';range.setAttribute('aria-label','Settings panel width');range.oninput=()=>grid.style.setProperty('--video-form-width',range.value+'%');label.append(range);adjust.append(label);grid.before(adjust);
  }
  if(action){
   const details=el('details','review-disclosure');const summary=el('summary','','Generation checks and estimated cost');details.append(summary);
   const body=el('div');const readiness=action.querySelector('.generation-readiness');if(readiness)body.append(readiness);
   const cost=[...action.querySelectorAll('div')].find(x=>x.children.length&&x.textContent.includes('Estimated Cost')&&x.className.includes('border-sky'));if(cost)body.append(cost);
   details.append(body);action.before(details);
  }
  const engine=[...root.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='gemini-omni'));
  const duration=[...root.querySelectorAll('select')].find(s=>s!==engine&&[...s.options].every(o=>/^\d+s$/.test(o.textContent.trim())));
  if(engine&&duration){
   const note=el('p','review-capability-note');engine.after(note);
   const update=()=>{const cap=data.videoCapabilities[engine.value];if(!cap){duration.disabled=true;note.textContent='This model uses additional source capability data. Its controls are not simulated here.';return;}
    const old=Number(duration.value);duration.replaceChildren(...cap.options.map(v=>{const o=el('option','',v+'s');o.value=String(v);return o;}));duration.value=String(cap.options.includes(old)?old:cap.fallback);duration.disabled=!cap.supported;
    note.textContent=(cap.supported?'Duration choices follow this model’s current source capability table.':'Duration is fixed by the current source capability table.')+' This is a preview; no provider request or price recalculation occurs.';
    const tiny=[...root.querySelectorAll('span')].find(n=>n.textContent.trim()==='5s fixed');if(tiny)tiny.textContent=cap.supported?cap.options[0]+'–'+cap.options.at(-1)+'s':cap.fallback+'s fixed';
   };engine.addEventListener('change',update);update();
  }
 }
 const projects={
  'Maharana Pratap — demo':[{id:'pratap-scenes',title:'Scene planning',messages:data.fixtures},{id:'pratap-research',title:'Research notes',messages:[{role:'model',text:'This fictional thread is reserved for research notes. Project and conversation choices are kept separate in this in-memory preview.'}]}],
  'Sanstan UGC — demo':[{id:'sanstan-ad',title:'Two-minute ad',messages:[{role:'user',text:'Plan an English UGC ad with a presenter explaining fictional app features.'},{role:'model',text:'Demo structure: a short hook, three clearly labelled fictional feature examples, a quick product walkthrough and a closing call to action. This conversation belongs to the Sanstan demo project.'}]}],
  'Legacy shared chat — demo':[{id:'legacy-demo',title:'Earlier shared history',messages:[{role:'model',text:'Existing shared conversations would remain recoverable here. A production migration must not silently assign them to every project. This is only a fictional example.'}]}]
 };
 let project=Object.keys(projects)[0],thread=projects[project][0],panel,launchFocus,chat,toast,threadList,context;
 const setToast=text=>{if(toast)toast.textContent=text;};
 function close(){document.querySelector('.review-assistant-backdrop')?.remove();panel?.remove();panel=null;launchFocus?.focus();}
 function messages(){const target=chat.querySelector('[data-review-messages]');target.replaceChildren();
  for(const m of thread.messages){const outer=el('div',m.role==='user'?'mb-4 text-right':'mb-4 text-left');const bubble=el('div','inline-block p-3 rounded-lg max-w-[92%] '+(m.role==='user'?'bg-indigo-600 text-white':'bg-gray-700'));bubble.append(el('p','whitespace-pre-wrap',m.text));outer.append(bubble);target.append(outer);}
  context.firstElementChild.textContent=project+' / '+thread.title;
 }
 function threads(){threadList.replaceChildren();for(const t of projects[project]){const b=button(t.title,()=>{thread=t;threads();messages();setToast('Opened this project’s conversation. No real chat history was accessed.');},'');b.setAttribute('aria-current',String(thread===t));b.append(el('small','',t.messages.length+' messages · demo'));threadList.append(b);}}
 window.__openReviewAssistant=()=>{
  if(panel){close();return;}launchFocus=document.activeElement;
  const backdrop=el('div','review-assistant-backdrop');backdrop.onclick=close;document.body.append(backdrop);
  panel=el('section','review-assistant');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Project AI Assistant preview');
  const head=el('header','review-assistant__head');const title=el('div');title.append(el('strong','','AI Assistant'),el('small','','Project conversations · interactive layout demo'));head.append(title);
  const actions=el('div','review-assistant__actions');actions.append(button('Expand',()=>panel.classList.toggle('review-assistant--expanded')),button('Help',()=>window.__openReviewHelp()),button('Close',close));head.append(actions);panel.append(head);
  const body=el('div','review-assistant__body');const sidebar=el('aside','review-threads');sidebar.setAttribute('aria-label','Projects and conversations');
  const label=el('label','','Project');const select=el('select');select.setAttribute('aria-label','Chat project');for(const key of Object.keys(projects)){const o=el('option','',key);o.value=key;select.append(o);}select.value=project;select.onchange=()=>{project=select.value;thread=projects[project][0];threads();messages();setToast('Switched demo projects. Each has its own in-memory conversations.');};label.append(select);sidebar.append(label);
  sidebar.append(button('New conversation',()=>{const t={id:'demo-'+Date.now(),title:'New conversation '+(projects[project].length+1),messages:[{role:'model',text:'Start a new conversation in this demo project. Sending adds a labelled placeholder response; it does not call an AI provider.'}]};projects[project].push(t);thread=t;threads();messages();}));threadList=el('div','review-thread-list');sidebar.append(threadList);body.append(sidebar);
  const main=el('div','review-assistant__chat');context=el('div','review-chat-context');context.append(el('span'));const provider=el('select');provider.setAttribute('aria-label','Demo assistant provider');for(const name of ['Codex — demo','Claude Code — demo','Gemini — demo'])provider.append(el('option','',name));provider.onchange=()=>setToast('Provider selection is a visual demo. No login or connection was changed.');context.append(provider,button('Rename',()=>{const name=el('input');name.value=thread.title;name.setAttribute('aria-label','Conversation name');const save=button('Apply name',()=>{thread.title=name.value.trim()||thread.title;threads();messages();name.remove();save.remove();});context.append(name,save);name.focus();}));main.append(context);
  const guide=el('details','review-chat-guide');guide.append(el('summary','','Guide and project memory'));guide.append(el('p','','Keep notes scoped to the current project. Long guides and tool results can expand without replacing the message area. This is proposed UI; real session isolation is not implemented by this HTML.'));main.append(guide);
  chat=el('div','review-chat-component');chat.innerHTML=data.assistantMarkup;
  const scroller=chat.querySelector('.flex-grow.min-h-0');scroller.dataset.reviewMessages='true';scroller.setAttribute('role','log');scroller.setAttribute('aria-label','Conversation messages');
  const last=chat.firstElementChild.lastElementChild;const send=[...last.querySelectorAll('button')].find(b=>b.textContent.trim()==='Send');send.dataset.reviewSend='true';
  const input=chat.querySelector('textarea');input.setAttribute('aria-label','Message for demo conversation');input.placeholder='Write a message to test the layout…';
  const submit=()=>{const text=input.value.trim();if(!text)return;thread.messages.push({role:'user',text},{role:'model',text:'Preview response: your message was added to this demo conversation. No model was called and no project data was changed.'});input.value='';messages();scroller.scrollTop=scroller.scrollHeight;threads();setToast('Demo message added. Conversations reset when the preview reloads.');};send.onclick=e=>{e.stopPropagation();submit();};input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit();}};
  chat.querySelectorAll('input[type=file]').forEach(x=>x.disabled=true);chat.querySelector('button')?.setAttribute('aria-label','Clear chat unavailable in this demo');
  main.append(chat);toast=el('div','review-chat-toast','Fictional conversations only. No real provider, app storage or saved chat is connected.');toast.setAttribute('role','status');main.append(toast);body.append(main);panel.append(body);document.body.append(panel);threads();messages();actions.lastElementChild.focus();
 };
 window.__openReviewHelp=()=>{
  if(document.querySelector('.review-help'))return;
  const help=el('section','review-help');help.setAttribute('role','dialog');help.setAttribute('aria-modal','true');help.setAttribute('aria-label','Feature documentation preview');const header=el('header');header.append(el('strong','','Feature documentation'),button('Close',()=>help.remove()));help.append(header);
  const article=el('article');article.append(el('p','','Existing project guides are included below for review. A complete control-by-control manual remains a separate documentation task.'));
  const label=el('label','','Search guides ');const search=el('input');search.type='search';search.placeholder='Search instructions…';search.setAttribute('aria-label','Search documentation');label.append(search);article.append(label);
  const results=el('div');article.append(results);
  const render=()=>{results.replaceChildren();for(const g of data.guides){if(search.value&&!g.text.toLowerCase().includes(search.value.toLowerCase()))continue;const details=el('details','review-disclosure');details.append(el('summary','',g.name));const text=el('pre','',g.text);text.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.7';details.append(text);results.append(details);}};search.oninput=render;render();help.append(article);document.body.append(help);search.focus();
 };
 addEventListener('message',e=>{if(e.source!==parent)return;if(e.data?.openReviewAssistant)window.__openReviewAssistant();if(e.data?.openReviewHelp)window.__openReviewHelp();});
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(document.querySelector('.review-help'))document.querySelector('.review-help').remove();else if(panel)close();}
  if(e.key==='Tab'&&panel){const dialog=document.querySelector('.review-help')||panel;const focusable=[...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea,select,summary')].filter(x=>x.getClientRects().length);const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
 });
})();
