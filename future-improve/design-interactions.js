/* Interactive design study inside the isolated V5 HTML snapshot. No app actions run. */
(()=>{
 if(document.body.dataset.reviewWorkspace!=='DESIGN_STUDY')return;
 const workspace=document.body.dataset.reviewView.replace('design-study-','').toUpperCase();
 const examples={
  VIDEO_GEN:{asset:'Scene 04 · establishing shot',tool:'Text to video',next:'Review settings, then generate',left:'Settings',right:'Result and activity'},
  SOUND:{asset:'Sequence 01 · dialogue mix',tool:'Mixer',next:'Check levels, then render',left:'Tracks and mixer',right:'Meters and output'},
  EDIT:{asset:'Sequence 01 · selected clip',tool:'Trim',next:'Review cut, then export',left:'Timeline and media',right:'Inspector'},
  EXPORT:{asset:'Sequence 01 · final cut',tool:'Export preset',next:'Check destination, then export',left:'Export settings',right:'Queue and result'},
  AI_ASSISTANT:{asset:'Layout Review Project',tool:'Project conversation',next:'Review response before applying',left:'Conversations',right:'Messages and draft'}
 };
 const spec=examples[workspace];if(!spec)return;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const button=(label,action)=>{const n=el('button','review-design-button',label);n.type='button';n.addEventListener('click',action);return n;};
 const main=document.querySelector('.app-main-surface');if(!main)return;
 const lab=el('section','review-design-lab');lab.setAttribute('aria-label','V5 interaction design study');
 const title=el('div','review-design-title');title.append(el('strong',null,'Workspace design study'),el('small',null,'Interactive HTML demo · no editor job runs'));
 const fold=button('Hide study',()=>{const hidden=body.hidden=!body.hidden;fold.textContent=hidden?'Show study':'Hide study';fold.setAttribute('aria-expanded',String(!hidden));});fold.setAttribute('aria-expanded','true');
 const head=el('header','review-design-head');head.append(title,fold);lab.append(head);
 const body=el('div','review-design-body');lab.append(body);
 const context=el('div','review-design-context');
 for(const [label,value] of [['Current',spec.asset],['Tool',spec.tool],['Next',spec.next]]){const item=el('div');item.append(el('small',null,label),el('strong',null,value));context.append(item);}body.append(context);
 const tabs=el('div','review-design-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Design study sections');
 const panels=el('div','review-design-panels');const names=['Layout','Job states','Keyboard'];
 const activate=index=>{[...tabs.children].forEach((b,i)=>{b.setAttribute('aria-selected',String(i===index));b.tabIndex=i===index?0:-1;});[...panels.children].forEach((p,i)=>p.hidden=i!==index);};
 names.forEach((name,i)=>{const b=button(name,()=>activate(i));b.id='review-design-tab-'+i;b.setAttribute('role','tab');b.setAttribute('aria-controls','review-design-panel-'+i);b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?names.length-1:(i+(e.key==='ArrowRight'?1:-1)+names.length)%names.length;activate(next);tabs.children[next].focus();};tabs.append(b);const p=el('section','review-design-panel');p.id='review-design-panel-'+i;p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby',b.id);p.tabIndex=0;panels.append(p);});body.append(tabs,panels);activate(0);
 const layout=panels.children[0];const controls=el('div','review-design-controls');const label=el('label',null,'Inspector width');const range=el('input');range.type='range';range.min='25';range.max='65';range.value='38';range.setAttribute('aria-label','Inspector width percentage');const value=el('output',null,'38%');label.append(range,value);controls.append(label,button('Reset layout',()=>{range.value=38;update();}));layout.append(controls);
 const split=el('div','review-design-split');const left=el('div','review-design-pane');left.append(el('strong',null,spec.left),el('p',null,'Give the main task enough room. This panel represents the working surface.'));const right=el('div','review-design-pane');right.append(el('strong',null,spec.right),el('p',null,'Keep the selected item and important controls in view.'));split.append(left,right);layout.append(split);
 const update=()=>{value.value=range.value+'%';value.textContent=value.value;split.style.setProperty('--inspector-width',range.value+'%');};range.oninput=update;update();
 const jobs=panels.children[1];jobs.append(el('p',null,'Compare consistent status, explanation and next action across generation and export.'));
 const jobList=el('div','review-design-jobs');const states=[['Queued','Waiting for capacity','Cancel'],['Running','Processing · 42%','Cancel'],['Completed','Result ready to review','Open result'],['Failed','Provider timed out','Retry'],['Cancelled','Stopped before completion','Run again']];
 states.forEach(([status,detail,action])=>{const row=el('div','review-design-job');row.dataset.status=status.toLowerCase();row.append(el('strong',null,status),el('span',null,detail),button(action,()=>{announcement.textContent=action+' selected for '+status.toLowerCase()+' demo job. No operation was run.';}));jobList.append(row);});jobs.append(jobList);
 const keyboard=panels.children[2];keyboard.append(el('p',null,'Use Tab to reach controls, arrow keys to change these tabs, and the slider arrows to resize the inspector. Focus stays visible.'));
 keyboard.append(el('p',null,'At narrow widths, the two panels stack in reading order. Buttons and labels remain available at high zoom.'));
 const announcement=el('p','review-design-announcement');announcement.setAttribute('role','status');body.append(announcement);
 main.replaceChildren(lab);
})();
