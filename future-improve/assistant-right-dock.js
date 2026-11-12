/* Standalone preview only. Sessions live in the parent preview's memory. */
(()=>{
 const host=document.querySelector('.app-frame__body');if(!host)return;
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
 const btn=(text,fn)=>{const n=make('button',text);n.type='button';n.onclick=fn;return n;};
 let state={open:false,project:'Layout Review Project',active:'planning',sessions:[{id:'planning',project:'Layout Review Project',title:'Scene planning',draft:'',messages:[{role:'assistant',text:'Plan scenes, review prompts and compare settings here. This is a layout demo; no AI provider is connected.'}]},{id:'research',project:'Layout Review Project',title:'Research notes',draft:'',messages:[]},{id:'sanstan',project:'Sanstan UGC — demo',title:'Ad planning',draft:'',messages:[]}]};
 const save=()=>parent.postMessage({reviewDockSave:true,state},'*');
 const isPage=document.body.dataset.reviewWorkspace==='AI_ASSISTANT';
 const toggle=btn('AI Assistant',()=>parent.postMessage({layoutReview:true,action:'workspace',workspace:'AI_ASSISTANT'},'*'));
 toggle.className='app-sidebar__item review-assistant-nav';toggle.title='AI Assistant ? project chat sessions';
 const review=document.querySelector('nav [aria-label=Review]');const nav=document.querySelector('.app-sidebar__scroll');
 const section=make('section');section.setAttribute('aria-label','AI Assistant');section.append(toggle);if(review)review.before(section);else nav?.append(section);
 if(isPage){toggle.classList.add('app-sidebar__item--active');toggle.setAttribute('aria-current','page');document.querySelectorAll('.app-sidebar__item--active:not(.review-assistant-nav)').forEach(n=>{n.classList.remove('app-sidebar__item--active');n.removeAttribute('aria-current');});}

 const dock=make('aside',null,'review-right-dock');dock.id='reviewRightAssistant';dock.setAttribute('aria-label','AI Assistant side panel');if(isPage){const main=document.querySelector('.app-main-surface');main.replaceChildren(dock);dock.classList.add('review-assistant-page');const breadcrumb=document.querySelector('[aria-label="Current workspace"]');if(breadcrumb)breadcrumb.textContent='AI Assistant ? Project conversations';}
 const current=()=>state.sessions.find(s=>s.id===state.active&&s.project===state.project)||state.sessions.find(s=>s.project===state.project);
 function render(){
  dock.hidden=!isPage;dock.replaceChildren();if(!isPage)return;
  const session=current();state.active=session.id;
  session.provider??='Codex';session.model??='Provider default';session.attachments??=[];
  const head=make('header');head.append(make('strong','AI Assistant'),btn('Popup',()=>{state.open=false;render();save();window.__openReviewAssistant?.();}),btn('Back to Project',()=>parent.postMessage({layoutReview:true,action:'workspace',workspace:'PROJECT'},'*')));dock.append(head);
  const identity=make('div',null,'review-assistant-identity');identity.append(make('span','Project · '+state.project),make('strong',session.title));dock.append(identity);
  const tools=make('div',null,'review-right-tools');const label=make('label','Project');const project=make('select');project.setAttribute('aria-label','Assistant project');for(const name of [...new Set(state.sessions.map(s=>s.project))]){const o=make('option',name);o.value=name;project.append(o);}project.value=state.project;project.onchange=()=>{state.project=project.value;render();save();};label.append(project);tools.append(label);
  tools.append(btn('New chat',()=>{const s={id:'chat-'+Date.now(),project:state.project,title:'New chat '+(state.sessions.filter(s=>s.project===state.project).length+1),draft:'',messages:[]};state.sessions.push(s);state.active=s.id;render();save();}));dock.append(tools);
  const settings=make('div',null,'review-assistant-models');
  const providerLabel=make('label','AI provider / agent');const provider=make('select');provider.setAttribute('aria-label','Assistant AI provider');
  for(const name of ['Codex','Claude Code','Gemini','Local model','Custom API']){const o=make('option',name);o.value=name;provider.append(o);}provider.value=session.provider;
  provider.onchange=()=>{session.provider=provider.value;session.model='Provider default';render();save();};providerLabel.append(provider);
  const modelLabel=make('label','Model');const model=make('select');model.setAttribute('aria-label','Assistant model');
  for(const name of ['Provider default','Fast — demo','Reasoning — demo','Custom model ID']){const o=make('option',name);o.value=name;model.append(o);}model.value=['Provider default','Fast — demo','Reasoning — demo'].includes(session.model)?session.model:'Custom model ID';
  model.onchange=()=>{session.model=model.value;render();save();};modelLabel.append(model);settings.append(providerLabel,modelLabel);
  if(model.value==='Custom model ID'){const customLabel=make('label','Custom model ID');const custom=make('input');custom.placeholder='Enter model ID';custom.setAttribute('aria-label','Custom assistant model ID');custom.value=session.model==='Custom model ID'?'':session.model;custom.oninput=()=>{session.model=custom.value;save();};customLabel.append(custom);settings.append(customLabel);}
  settings.append(make('p','Layout preview: provider and model choices are examples. No login or API connection is changed.','review-assistant-model-note'));dock.append(settings);
  const tabs=make('div',null,'review-session-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Chat sessions');
  const activate=(id)=>{state.active=id;render();save();dock.querySelector('[aria-selected=true]')?.focus();};
  const sessions=state.sessions.filter(s=>s.project===state.project);
  sessions.forEach((s,i)=>{const b=btn(s.title,()=>activate(s.id));b.setAttribute('role','tab');b.setAttribute('aria-selected',String(s.id===session.id));b.tabIndex=s.id===session.id?0:-1;b.setAttribute('aria-controls','reviewSessionContent');b.onkeydown=e=>{if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){e.preventDefault();activate(sessions[e.key==='Home'?0:e.key==='End'?sessions.length-1:(i+(e.key==='ArrowRight'?1:-1)+sessions.length)%sessions.length].id);}};tabs.append(b);});dock.append(tabs);
  const rename=make('div',null,'review-right-rename');const title=make('input');title.value=session.title;title.setAttribute('aria-label','Chat session name');rename.append(title,btn('Rename',()=>{session.title=title.value.trim()||session.title;render();save();}));dock.append(rename);
  const content=make('div',null,'review-right-conversation');content.id='reviewSessionContent';content.setAttribute('role','tabpanel');content.setAttribute('aria-label',session.title);const log=make('div',null,'review-right-messages');log.setAttribute('role','log');log.setAttribute('aria-live','polite');log.tabIndex=0;
  if(!session.messages.length)log.append(make('p','Start a new conversation for this project.','review-right-empty'));
  for(const m of session.messages){const bubble=make('div',null,'review-right-message '+(m.role==='user'?'is-user':''));bubble.append(make('strong',m.role==='user'?'You':(m.provider||'Assistant')+' · demo'),make('p',m.text));for(const file of m.attachments||[])bubble.append(make('p','Attachment: '+file.name+' ('+Math.ceil(file.size/1024)+' KB)'));log.append(bubble);}content.append(log);
  const latest=btn('Jump to latest',()=>{log.scrollTop=log.scrollHeight;latest.hidden=true;});latest.className='review-assistant-latest';latest.hidden=true;log.addEventListener('scroll',()=>{latest.hidden=log.scrollHeight-log.scrollTop-log.clientHeight<80;});content.append(latest);
  const form=make('form',null,'review-right-compose');const input=make('textarea');input.rows=3;input.value=session.draft;input.placeholder='Ask about this project…';input.setAttribute('aria-label','Message for '+session.title);input.oninput=()=>{session.draft=input.value;save();};
  const attachmentList=make('div',null,'review-assistant-attachments');attachmentList.setAttribute('aria-label','Attached files');
  session.attachments.forEach((file,i)=>{const chip=make('div');chip.append(make('span',file.name+' · '+Math.ceil(file.size/1024)+' KB'),btn('Remove',()=>{session.attachments.splice(i,1);render();save();}));attachmentList.append(chip);});
  const fileInput=make('input');fileInput.type='file';fileInput.multiple=true;fileInput.hidden=true;fileInput.dataset.previewAttachment='true';fileInput.setAttribute('aria-label','Choose files for demo message');
  fileInput.onchange=()=>{for(const f of fileInput.files||[])session.attachments.push({name:f.name,size:f.size,type:f.type});render();save();};
  const attach=btn('＋ Attach files',()=>fileInput.click());attach.title='Choose files locally; only names and sizes appear in this demo';const row=make('div',null,'review-assistant-compose-actions');const send=make('button','Send');send.type='button';row.append(attach,make('small','Files stay local · demo only'),send);form.append(attachmentList,input,fileInput,row);
  const submit=()=>{const text=input.value.trim();if(!text&&!session.attachments.length)return;session.messages.push({role:'user',text,attachments:session.attachments.map(f=>({...f}))},{role:'assistant',provider:session.provider,text:'Demo response using '+session.provider+' / '+session.model+': your message was added to this preview session. Attached files are listed only; their contents were not read or uploaded. No model was called.'});session.draft='';session.attachments=[];render();save();dock.querySelector('textarea').focus();const l=dock.querySelector('.review-right-messages');l.scrollTop=l.scrollHeight;};send.onclick=submit;form.onsubmit=e=>{e.preventDefault();submit();};input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit();}};content.append(form);dock.append(content,make('p','Preview only · Sessions stay while this HTML tab is open.','review-right-notice'));
 }
 addEventListener('message',e=>{if(e.source===parent&&e.data?.reviewDockRestore){if(e.data.state)state=e.data.state;render();}});
 render();parent.postMessage({reviewDockLoad:true},'*');
})();
