/* Shared app shell for every page mockup. Usage in a page:
   <link rel="stylesheet" href="../kit.css">
   <body class="page"><div id="app"></div>
   <template id="page"> ...page content... </template>
   <script>window.PAGE={slug:'filming',title:'Filming',crumb:'Project work'}</script>
   <script src="../shell.js"></script>
*/
(function(){
  const P=window.PAGE||{};
  const L=(ic,t,slug)=>({ic,t,slug});
  const NAV=[
    {id:'pinned',t:'★ Pinned',items:[L('★','Filming','filming'),L('★','Timeline','timeline'),L('★','Images','images')]},
    {id:'workspace',t:'Workspace',items:[L('⌂','Dashboard','dashboard'),L('▤','Projects','projects'),L('⇪','Distribution','distribution'),L('☷','Team','team')]},
    {id:'pipeline',t:'Project',pipe:true},
    {id:'create',t:'Create',items:[
      {sub:'Images & design'},L('✦','Images','images'),L('▢','Design','design'),L('☺','Avatar','avatar'),L('◍','World','world-gen'),
      {sub:'Video'},L('▶','Video','video'),L('⛓','Nodes','nodes'),
      {sub:'Audio'},L('♪','Voice','voice'),L('♫','Sound','sound'),
      {sub:'3D & scenes'},L('▦','Set Design','set-design'),L('▭','Scene Map','scene-map'),L('◈','3D Previs','previs'),
      {sub:'Batch & import'},L('≡','ScriptFlow','scriptflow'),L('☰','Bulk queue','bulk-queue'),L('⇧','Import','import')]},
    {id:'edit',t:'Edit',items:[L('✂','Timeline','timeline'),L('◧','Photo','photo'),L('⤢','Upscale','upscale'),L('▣','Composite','composite'),L('⌇','Trim','trim'),L('◐','Color','color')]},
    {id:'review',t:'Review',items:[L('◎','Analysis','analysis'),L('✦','AI Assistant','ai-assistant'),L('✓','Director','review-director'),L('☰','Requests','requests')]},
    {id:'scriptgen',t:'Script Generator',items:[L('☰','Runs','sg-runs'),L('✧','Wizard','sg-wizard'),L('▤','Library','sg-library'),L('⚙','Generator settings','sg-settings')]},
    {id:'assets',t:'Assets',items:[L('▥','Library','library'),L('◐','Moodboard','moodboard'),L('◆','Brand Kit','brand-kit'),L('✎','Research','research'),L('⬡','Plugins','plugins'),L('▮','Microdrama','microdrama'),L('◌','Local AI','local-ai')]}
  ];
  /* The 9 pipeline steps now live in a panel inside the page (like Settings' section list), not in the sidebar. */
  const PIPE=[['Script','script','Written','done'],['World','world','5 characters · 4 places','done'],['Concept','concept','Looks approved','done'],['Storyboard','storyboard','20 shots · 20 pictures','done'],['Filming','filming','17 of 20 clips','now'],['Review','pipeline-review','2 shots flagged',''],['Marketing','marketing','Not started',''],['Publishing','publishing','Not started',''],['Export','export','Not started','']];
  /* Tools sit under a step: they show that step's panel with the step highlighted (Director and Scene Wall are tools under Storyboard). */
  const TOOLS={'pipeline-director':'storyboard','scene-wall':'storyboard'};
  const here=P.slug;
  const stepHere=TOOLS[here]||here;
  const inPipe=PIPE.some(s=>s[1]===stepHere);
  function active(slug){return slug===here}
  function groupHasHere(g){
    if(g.id==='pinned')return false;
    if(g.steps)return g.steps.some(s=>s[1]===here);
    return g.items.some(i=>i.slug===here);
  }
  function itemHtml(i){
    if(i.sub)return `<div class="t-small" style="padding:8px 10px 2px;font-weight:600">${i.t||i.sub}</div>`;
    return `<a class="sbi ${active(i.slug)?'on':''}" href="${i.slug}.html"><span class="sbic">${i.ic}</span><span class="sbtx">${i.t}</span></a>`;
  }
  function groupHtml(g){
    const open=g.id==='pipeline'||groupHasHere(g);
    let body;
    if(g.pipe){
      body=`<a class="sbi ${inPipe?'on':''}" href="${inPipe?here:'filming'}.html"><span class="sbic">▤</span><span class="sbtx">Project work</span><span class="sbst t-small">4 of 9</span></a>`;
    }else body=g.items.map(itemHtml).join('');
    return `<div class="sbg ${open?'open':''}"><div class="sbgh t-over" onclick="this.parentNode.classList.toggle('open')">${g.t}</div><div class="sbitems">${body}</div></div>`;
  }
  const tpl=document.getElementById('page');
  const app=document.getElementById('app');
  app.className='app full';
  const crumb=P.crumb?`<span class="t-muted">${P.crumb}</span><span>›</span>`:'';
  app.innerHTML=`
   <div class="top"><button class="btn quiet sm" title="Collapse sidebar" onclick="document.querySelector('.app').classList.toggle('mini')">☰</button>
    <a href="index.html" style="font-weight:700;color:var(--acc);text-decoration:none" title="All page mockups">◆</a>${crumb}<span class="sbcrumb">${P.title||''}</span>
    <span class="sbproj"><span class="sbdot"></span>The Jar That Lied <span class="t-small">Saved</span></span>
    <span class="sp"></span><button class="btn quiet sm" title="Undo">↶</button><button class="btn quiet sm" title="Redo">↷</button>
    <div class="seg"><button>Simple</button><button>Standard</button><button class="on">Pro</button></div>
    <button class="btn sm">Activity</button>
    <button class="btn sm" onclick="var d=document.documentElement;d.dataset.theme=d.dataset.theme=='dark'?'light':'dark'">Light / Dark</button>
    <span class="badge acc" style="width:28px;height:28px;justify-content:center;border-radius:50%">D</span></div>
   <nav class="nav"><div class="sbfind"><span>⌕</span><span class="sbtx">Find a page or tool…</span><kbd>Ctrl K</kbd></div>
    <div class="sbscroll"><div class="sbpcard"><div class="t-over">Current project</div><b>The Jar That Lied</b><div class="t-small">Setup 100% · Production 100% · Delivery 0%</div><div class="prog" style="margin-top:6px"><i style="width:67%"></i></div></div>
    ${NAV.map(groupHtml).join('')}</div>
    <div class="sbfoot"><a class="sbi ${active('export')?'on':''}" href="export.html"><span class="sbic">⇪</span><span class="sbtx">Deliver</span></a><a class="sbi ${active('guide')?'on':''}" href="guide.html"><span class="sbic">?</span><span class="sbtx">Help</span></a><a class="sbi ${active('settings')?'on':''}" href="settings.html"><span class="sbic">⚙</span><span class="sbtx">Settings</span></a></div></nav>
   <main class="content" id="content"></main>
   <button class="btn primary" style="position:fixed;right:20px;bottom:16px;z-index:30;box-shadow:var(--sh)">✦ AI Tools</button>`;
  const contentEl=document.getElementById('content');
  if(inPipe){
    const FORMATS=[{"id":"feature","label":"Feature / Series","tag":"Long-form narrative","desc":"Widescreen, scene-driven storytelling with a full script-to-storyboard-to-filming loop.","sd":6,"tips":["Lock the script and director treatment before generating shots.","Use the Scene Wall for anything longer than 20 scenes."]},{"id":"short","label":"Short film","tag":"Festival-ready 16:9","desc":"Compact narrative with a handful of scenes and strong visual identity.","sd":5,"tips":["Keep to one look preset for the whole film."]},{"id":"microdrama","label":"Microdrama","tag":"Vertical episodic, 9:16","desc":"Mobile-first episodes of 60 to 120 seconds with hooks every few seconds, glossy casting and a clean, flattering skin-tone look.","sd":4,"tips":["Open every episode with a hook in the first three seconds and end on a cliffhanger.","Cast with the character suffix so leads stay consistent across episodes.","Storyboard in 9:16; the Video page defaults to vertical for this format."]},{"id":"commercial","label":"Commercial","tag":"Product-led, 15–60 s","desc":"Brand and product spots where the hero object, tagline and end card matter most.","sd":3,"tips":["Generate the end card with Ideogram or GPT Image for clean typography."]},{"id":"music-video","label":"Music video","tag":"Beat-driven visuals","desc":"Performance and concept footage cut to the track, with bold looks and fast rhythm.","sd":3,"tips":["Use Auto Cut with beat detection once the track is on the timeline."]},{"id":"documentary","label":"Documentary","tag":"Observational, natural","desc":"Interview and b-roll driven pieces with a restrained, natural look.","sd":8,"tips":["Silence removal in Auto Cut is tuned for interviews."]},{"id":"social","label":"Social clip","tag":"Short vertical or square","desc":"Quick social-first clips and stills with punchy pacing.","sd":3,"tips":["Export in 9:16 from Deliver; captions come from the Titles panel."]},{"id":"explainer","label":"Explainer / Educational","tag":"Narration-led teaching","desc":"Clear, structured explainer or educational pieces — narration-driven visuals illustrating one idea per beat.","sd":6,"tips":["One idea per shot keeps narration and visuals in sync.","Use the Avatar tool if you want an on-camera presenter."]},{"id":"audiobook","label":"Audiobook / Narrated Story","tag":"Narration-first, visuals illustrate","desc":"Long-form narration with minimal dialogue scenes; visuals illustrate the story rather than drive it.","sd":10,"tips":["Longer shot durations suit narration pacing better than fast cuts.","Use the Sound tool's Voice tab for the narrator track."]},{"id":"animated-series","label":"Animated Series","tag":"Stylized episodic animation","desc":"Episodic animated storytelling with a consistent stylized look across episodes, distinct from live-action defaults.","sd":5,"tips":["Lock character turnarounds early so the style stays consistent across episodes.","Pick one visual style preset and keep it for the whole series."]},{"id":"podcast","label":"Podcast / Talk Show","tag":"Static or two-camera conversation","desc":"Conversational interview or talk format — static or two-camera setups, natural lighting, minimal scene changes.","sd":15,"tips":["Fewer, longer shots suit a conversational format better than fast cuts."]},{"id":"corporate","label":"Corporate / Training","tag":"Clean, professional, instructional","desc":"Internal training or corporate communication videos — clean, professional, instructional pacing.","sd":6,"tips":["Keep pacing instructional and unambiguous — one point per shot."]},{"id":"game-trailer","label":"Game Trailer / Cinematic","tag":"High-intensity cinematic action","desc":"High-energy game cinematic or trailer — dramatic lighting, dynamic camera, stylized action.","sd":3,"tips":["Fast cuts and dramatic reveals suit this format; avoid long static shots."]},{"id":"arch-viz","label":"Architecture walkthrough","tag":"Slow, clean, no people","desc":"Walkthroughs and fly-throughs of buildings, interiors and sites: slow camera, true verticals, no characters.","sd":8,"tips":["Keep verticals straight and the camera slow; one slow dolly or glide per shot.","Leave people out unless a figure is needed for scale."]},{"id":"travel","label":"Travel","tag":"Places, people, journey","desc":"Destination films and travel diaries: establishing views, local detail and a clear route from arrival to farewell.","sd":5,"tips":["Open each place with a wide establishing shot, then move to detail.","Show the route so the viewer knows where they are."]},{"id":"devotional","label":"Devotional / Wellness","tag":"Calm, reverent, unhurried","desc":"Bhajans, prayers, meditation and wellness pieces: soft light, slow pacing and respectful framing.","sd":8,"tips":["Use long, slow shots and soft dissolves; let the music or chant set the pace.","Show sacred figures, symbols and places with respect: no comic or distorted renderings."]}];
    const COMM=[['','None (general commercial)'],['product','Product'],['fashion','Fashion and beauty'],['food','Food'],['sports','Sports'],['car','Car'],['property','Property']];
    const fmt0=FORMATS.find(f=>f.id==='animated-series')||FORMATS[0];
    const idx=PIPE.findIndex(s=>s[1]===stepHere);
    const nextStep=PIPE[Math.min(idx+1,PIPE.length-1)];
    const steps=PIPE.map((s,k)=>`<a class="pwstep ${s[3]} ${s[1]===stepHere?'on':''}" href="${s[1]}.html" title="${s[0]}"><span class="n">${s[3]==='done'?'✓':k+1}</span><span class="pwtx"><b>${s[0]}</b><small>${s[2]}</small></span></a>`).join('');
    const card=(href,label,pct,sub)=>`<a class="pwcard" href="${href}" title="${sub}"><span class="row" style="justify-content:space-between"><b>${label}</b><span class="t-small">${pct}</span></span><span class="prog"><i style="width:${pct==='—'?0:pct}"></i></span><small>${sub}</small></a>`;
    contentEl.innerHTML=`<div class="pwrap" id="pwrap"><aside class="pwnav">
      <div class="pwh"><span class="t-over pwtx">Project work</span><button class="btn quiet sm" title="Collapse or expand the step panel" onclick="document.getElementById('pwrap').classList.toggle('min')">⇔</button></div>
      <div class="pwx">
       <div class="pwhead"><div class="t-over">Project</div><b>The Jar That Lied</b><a href="projects.html">Switch project ›</a></div>
       <details class="acc pwset"><summary>Progress &amp; format <span class="meta" id="pwsetmeta">Animated Series</span></summary><div class="in">
       <div class="pwcards" aria-label="Project progress">${card('concept.html','Setup','100%','Setup ready')}${card('filming.html','Production','100%','Production complete · 20/20')}${card('export.html','Delivery','0%','Delivery in progress · 0/1')}</div>
       <div class="field" style="margin:10px 0 6px"><label class="t-label" for="pwfmt">Format</label><select id="pwfmt">${FORMATS.map(f=>`<option value="${f.id}" ${f.id===fmt0.id?'selected':''}>${f.label}</option>`).join('')}</select><div class="t-small" id="pwfmthint"></div></div>
       <div class="field" id="pwcommf" hidden style="margin:0 0 6px"><label class="t-label" for="pwcomm">Commercial subject</label><select id="pwcomm">${COMM.map(c=>`<option>${c[1]}</option>`).join('')}</select><div class="t-small">Optional: adds a camera guide line for product, fashion, food, sports, car or property films.</div></div>
       </div></details>
       <button class="pwchatbtn" id="pwchatbtn" aria-pressed="false" title="Chat with the AI about this project. Optional."><span>✦</span><span class="pwtx"><b>AI Chat</b><small>This project's conversations · optional</small></span></button>
      </div>
      <div class="pwsteps">${steps}</div>
      <div class="pwx">
       <div class="pwnext"><div class="t-over">Next step</div><b>Foundation is ready</b><div class="t-small">Continue with ${nextStep[0]}.</div><div class="row" style="margin-top:8px"><a class="btn sm" href="${nextStep[1]}.html">Open ${nextStep[0]}</a></div></div>
       <details class="acc"><summary>Setup checklist · 4/4</summary><div class="in"><div class="pwchk"><span>✓</span><div><b>Generation route</b><small>Ready</small></div></div><div class="pwchk"><span>✓</span><div><b>Visual references</b><small>Ready</small></div></div><div class="pwchk"><span>✓</span><div><b>Shot plan</b><small>Ready</small></div></div><div class="pwchk"><span>✓</span><div><b>Storyboard coverage</b><small>Ready</small></div></div></div></details>
       <details class="acc"><summary id="pwtipsum">Tips for ${fmt0.label}</summary><div class="in"><ul class="t-muted" id="pwtips" style="margin:0;padding-left:18px"></ul></div></details>
       <a class="btn sm" href="team.html" style="width:100%;margin-top:4px">Team &amp; sync</a>
      </div>
     </aside><div class="pwmain" id="pwmain"></div>
     <aside class="pwchat" id="pwchat" hidden aria-label="Project AI chat"><div class="row" style="justify-content:space-between;margin-bottom:8px"><b class="t-section">Project AI chat</b><button class="btn quiet sm" id="pwchatx" title="Close chat">✕</button></div>
      <select style="margin-bottom:8px"><option>Conversation 1 · today</option><option>Conversation 2 · yesterday</option><option>＋ New conversation</option></select>
      <div class="pwmsgs"><div class="pwmsg you">Which shots still have no clip?</div><div class="pwmsg bot">3 of 20: shots 4.3, 4.4 and 4.5 have a picture but no clip yet. You can film them from the Filming page.</div></div>
      <div class="row" style="margin-top:8px"><input type="text" placeholder="Ask about this project…" style="flex:1"><button class="btn primary sm">Send</button></div>
      <div class="t-small" style="margin-top:6px">Optional. Chat history is kept with the project.</div></aside></div>`;
    document.getElementById('pwmain').appendChild(tpl.content.cloneNode(true));
    const fSel=document.getElementById('pwfmt');
    const setFmt=()=>{const f=FORMATS.find(x=>x.id===fSel.value)||fmt0;
      document.getElementById('pwfmthint').textContent=f.tag+' — '+f.desc+' Typical shot: about '+f.sd+' s.';
      document.getElementById('pwcommf').hidden=f.id!=='commercial';
      document.getElementById('pwtipsum').textContent='Tips for '+f.label;document.getElementById('pwsetmeta').textContent=f.label;
      document.getElementById('pwtips').innerHTML=(f.tips.length?f.tips:['No tips for this format.']).map(t=>'<li>'+t+'</li>').join('');};
    fSel.addEventListener('change',setFmt);setFmt();
    const chat=document.getElementById('pwchat'),cb=document.getElementById('pwchatbtn');
    const toggleChat=on=>{chat.hidden=!on;cb.setAttribute('aria-pressed',on?'true':'false');document.getElementById('pwrap').classList.toggle('chat',on)};
    cb.addEventListener('click',()=>toggleChat(chat.hidden));document.getElementById('pwchatx').addEventListener('click',()=>toggleChat(false));
  }else contentEl.appendChild(tpl.content.cloneNode(true));
  document.title=(P.title||'Page')+' – new design mockup';
  /* generic helpers for page scripts */
  window.tabs=function(root){root.querySelectorAll('[data-tab]').forEach(t=>t.addEventListener('click',()=>{
    root.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('on',x===t));
    root.querySelectorAll('[data-pane]').forEach(p=>p.style.display=p.dataset.pane===t.dataset.tab?'':'none');}))};
  document.querySelectorAll('[data-tabs]').forEach(window.tabs);
})();
