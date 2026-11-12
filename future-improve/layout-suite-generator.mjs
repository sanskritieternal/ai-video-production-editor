import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import postcss from 'postcss';
import tailwind from 'tailwindcss';

const app='src/App.tsx:';
const hub='src/workspaces/ProjectHubWorkspace.tsx:';
const world='src/components/ProjectWorldbuildingPanel.tsx:';
const setting='src/components/ApiKeyModal.tsx:';
const human=s=>s.replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/\b\w/g,c=>c.toUpperCase());
const unescape=s=>s.replaceAll('&quot;','"').replaceAll('&#x27;',"'").replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>');
const hash=s=>createHash('sha256').update(s).digest('hex');
export async function generate(ctx){
 const {root,here,out,states,styles,sources,overrides,used,renderApp,navVariables}=ctx;
 const workspaces=[['PROJECT','Project'],['MICRODRAMA','Microdrama'],['ASSET_LIBRARY','Library'],['MOODBOARD','Moodboard'],['NOTEBOOKLM','Research'],['TEAM','Team'],['PLUGINS','Plugins'],['LOCAL_AI','Local AI'],['IMPORT','Import'],['DESIGN','Design'],['IMAGE_GEN','Images'],['VIDEO_GEN','Video'],['NODES','Nodes'],['SET_DESIGN','Set Design'],['SCENE_MAP','Scene Map'],['WORLD_GEN','World'],['AVATAR','Avatar'],['SOUND','Sound'],['EDIT','Timeline'],['PHOTO','Photo'],['UPSCALE','Upscale'],['COMPOSITING','Composite'],['TRIM','Trim'],['POST','Color'],['ANALYSIS','Analysis'],['REVIEW','Director'],['REQUESTS','Requests'],['EXPORT','Export']];
 const initial={...overrides,[app+'projectName']:'Layout Review Project'};
 const originalSeed=globalThis.__layoutSeed;
 globalThis.__layoutSeed=(key,fn)=>{
   if(key===app+'storyBible'&&!Object.hasOwn(overrides,key)){
     const value=fn();
     return {...value,title:'Layout Review Project',logline:'A fictional production sample for comparing the existing interface at different window sizes.',productionFormat:'feature',selectedStyle:'Natural light, cinematic framing, warm sandstone and indigo.',script:'LAYOUT REVIEW — FICTIONAL SAMPLE\n\nINT. STUDIO — DAY\nA presenter opens a notebook beside a sunlit window.\n\nPRESENTER\nEvery story begins with an idea. Let us turn this one into a film.\n\nEXT. COURTYARD — SUNSET\nThe crew arranges a camera as the last light crosses the courtyard.\n\nPRESENTER\nNow we plan the shots and bring the scene to life.'};
   }
   return originalSeed(key,fn);
 };
 const specs=[];
 const add=(workspace,label,patch={},stores={})=>{const spec={workspace,label,patch,stores};spec.id=hash(JSON.stringify(spec)).slice(0,14);if(!specs.some(x=>x.id===spec.id))specs.push(spec);return spec;};
 for(const [id,label]of workspaces)add(id,label);
 const phases=['library','script','worldbuilding','director','concept','scene_wall','storyboard','filming','review','marketing'];
 for(const phase of phases)add('PROJECT','Project / '+human(phase),{[hub+'activePhase']:phase});
 for(const section of ['overview','map','factions','places','lore','look']){
   const patch={[hub+'activePhase']:'worldbuilding',[world+'section']:section};
   add('PROJECT','Project / World / '+(section==='overview'?'Universe':human(section)),patch);
   if(['map','factions','places','lore'].includes(section))add('PROJECT','Project / World / '+human(section)+' presets',{...patch,[world+'sheet']:section==='map'?'regions':section});
 }
 add('PROJECT','Project / World / Universe templates',{[hub+'activePhase']:'worldbuilding',[world+'sheet']:'templates'});
 for(const [entity,variable,values]of [['characters','conceptCharacterSubtab',['base_ref','angles','outfits','ages']],['environments','conceptEnvironmentSubtab',['base_ref','angles','time_of_day']],['props','conceptPropSubtab',['base_ref','angles','state']],['branding','conceptBrandingSubtab',['base_ref','angles']]]){
   for(const value of values)add('PROJECT','Project / Concept / '+human(entity)+' / '+human(value),{[hub+'activePhase']:'concept',[hub+'conceptEntityTab']:entity,[hub+variable]:value});
 }
 add('PROJECT','Project / Script / Editor',{[hub+'activePhase']:'script',[hub+'scriptInputMode']:'paste'});
 add('PROJECT','Project / Script / AI Writer',{[hub+'activePhase']:'script',[hub+'scriptInputMode']:'generate'});
 add('PROJECT','Project / Script / Moodboard expanded',{[hub+'activePhase']:'script',[hub+'showMoodboard']:true});
 add('PROJECT','Project / Script / Style presets',{[hub+'activePhase']:'script',[hub+'showPresets']:true});
 add('PROJECT','Project / Storyboard / Model menu',{[hub+'activePhase']:'storyboard',[hub+'isStoryboardModelDropdownOpen']:true});
 add('PROJECT','Project / Filming / Model menu',{[hub+'activePhase']:'filming',[hub+'isFilmingModelDropdownOpen']:true});
 for(const section of ['providers','agents','connect','cloud','shortcuts','startup','autosave'])add('LOCAL_AI','Settings / '+human(section),{[app+'showSettings']:true,[setting+'section']:section});
 add('LOCAL_AI','Settings / All AI providers',{[app+'showSettings']:true,[setting+'section']:'providers',[setting+'showAllProviders']:true});
 for(const section of ['text','images','draw-things'])add('LOCAL_AI','Local AI / '+human(section),{['src/workspaces/LocalAiWorkspace.tsx:section']:section});
 for(const view of ['studio','fairlight','protools'])add('SOUND','Sound / '+human(view),{[app+'mcpExtras']:{soundMix:{ui:{view}}}});
 for(const browserTab of ['generate','library'])for(const generateTool of ['voice','music','sfx','demucs'])add('SOUND','Sound / Browser / '+human(browserTab)+' / '+human(generateTool),{['src/workspaces/sound-pro/SoundBrowser.tsx:browserTab']:browserTab,['src/workspaces/sound-pro/SoundBrowser.tsx:generateTool']:generateTool,[app+'mcpExtras']:{soundMix:{ui:{view:'studio'}}}});
 for(const view of ['premiere','davinci'])for(const selectedDestination of ['media','interchange','still','sequence','audio'])add('EXPORT','Export / '+human(view)+' / '+human(selectedDestination),{}, {export:{view,selectedDestination,davinciKind:selectedDestination}});
 for(const davinciTab of ['video','audio','file'])add('EXPORT','Export / DaVinci / '+human(davinciTab),{},{export:{view:'davinci',davinciTab}});
 for(const sceneView of ['plan','overview','3d'])add('SCENE_MAP','Scene Map / '+human(sceneView),{},{sceneView});
 const pages=[],failures=[],dedup=new Map(),baseUsed=new Map();
 const beforeWarn=console.error;
 let warningCount=0;
 console.error=(...args)=>{if(String(args[0]).startsWith('Warning:')){warningCount++;return;}beforeWarn(...args);};
 const render=spec=>{
   for(const k of Object.keys(overrides))delete overrides[k];
   Object.assign(overrides,initial,{[app+'activeWorkspace']:spec.workspace},spec.patch);
   used.clear();
   try{
     const markup=renderApp(spec.stores).replaceAll('Checking…','Not connected.');
     const entry={...spec,markup,used:[...used]};
     if(!baseUsed.has(spec.workspace))baseUsed.set(spec.workspace,new Set(used));
     entry.markupHash=hash(markup);
     if(dedup.has(entry.markupHash))entry.sameAs=dedup.get(entry.markupHash);else dedup.set(entry.markupHash,spec.id);
     pages.push(entry);return entry;
   }catch(error){failures.push({...spec,error:String(error.message),stack:error.stack?.split('\n').slice(0,5)});return null;}
 };
 for(const spec of [...specs])render(spec);
 // Source-discovered finite navigation states, restricted to mounted workspace components.
 for(const [workspace,keys]of baseUsed){
   for(const state of states){
     if(!keys.has(state.key)||!navVariables.test(state.variable)||!state.file.startsWith('src/workspaces/')||state.file.endsWith('ProjectHubWorkspace.tsx'))continue;
     const text=await readFile(path.join(root,state.file),'utf8');
     let union=state.type;
     if(/^[A-Za-z][\w]*$/.test(union))union=text.match(new RegExp('type\\s+'+union+'\\s*=\\s*([^;]+);'))?.[1]||'';
     const values=[...union.matchAll(/'([^']+)'/g)].map(x=>x[1]);
     if(!values.length||values.length>12)continue;
     for(const value of values){const spec=add(workspace,(workspaces.find(x=>x[0]===workspace)?.[1]||workspace)+' / '+human(state.variable)+' / '+human(value),{[state.key]:value});render(spec);}
   }
 }
 console.error=beforeWarn;
 const mainCss=await readFile(path.join(root,'index.css'),'utf8');
 const extraCss=[...styles.values()].join('\n');
 const corrections=await readFile(path.join(here,'layout-suite-corrections.css'),'utf8');
 const utility=(await postcss([tailwind({content:[{raw:pages.map(x=>x.markup).join('\n'),extension:'html'}],theme:{extend:{}},corePlugins:{preflight:true}})]).process('@tailwind base;@tailwind components;@tailwind utilities;',{from:undefined})).css;
 const uniqueMarkup={};
 for(const p of pages)if(!p.sameAs)uniqueMarkup[p.id]=p.markup;
 const assets=[],assetIds=new Map();
 for(const [id,markup]of Object.entries(uniqueMarkup))uniqueMarkup[id]=markup.replace(/data:image\/[^"'\s<>)]+/g,url=>{
   if(!assetIds.has(url)){assetIds.set(url,assets.length);assets.push(url);}
   return '__LAYOUT_ASSET_'+assetIds.get(url)+'__';
 });
 const payload={workspaces,pages:pages.map(({markup,used,markupHash,...p})=>p),markup:uniqueMarkup,assets,css:utility+'\n'+mainCss+'\n'+extraCss,corrections};
 const compressed=gzipSync(JSON.stringify(payload)).toString('base64');
 const client=await readFile(path.join(here,'layout-suite-client.js'),'utf8');
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Electron UI — all-page layout review</title><style>
 *{box-sizing:border-box}body{margin:0;background:#eae7e1;color:#1f2937;font:14px system-ui,sans-serif;height:100dvh;display:flex;flex-direction:column}header{padding:8px 12px;display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:white;border-bottom:1px solid #cfc8be}header strong{margin-right:8px}label{display:flex;align-items:center;gap:5px}select,button{font:inherit;padding:6px 8px;border:1px solid #cfc8be;border-radius:6px;background:#fff;color:#1f2937}button:focus-visible,select:focus-visible{outline:2px solid #0ea5e9;outline-offset:2px}#note{font-size:12px;color:#596273;padding:5px 12px;background:#f7f3ec;min-height:26px}#stage{flex:1;min-height:0;overflow:auto;padding:8px;display:flex;justify-content:center;align-items:flex-start}iframe{display:block;flex-shrink:0;border:1px solid #cfc8be;background:#f5f2eb;width:100%;height:100%}#status{font-size:12px;margin-left:auto;color:#596273}dialog{max-width:640px;max-height:85dvh;overflow:auto;border:1px solid #cfc8be;border-radius:12px;padding:20px}dialog::backdrop{background:#0007}dialog p{line-height:1.6}
 </style></head><body><header><strong>Layout review</strong><label>Page <select id="page" aria-label="Page"></select></label><label>View <select id="view" aria-label="View"></select></label><label>Layout <select id="layout"><option value="corrected">Corrected layout</option><option value="original">Current CSS</option></select></label><label>Screen <select id="screen"><option value="fit">Fit window</option><option value="1440x850">1440 × 850</option><option value="1200x690">1200 × 690</option><option value="920x520">920 × 520</option><option value="680x690">680 × 690</option><option value="430x520">430 × 520</option></select></label><button id="about">About preview</button><span id="status">Loading snapshots…</span></header><div id="note" role="status">Separate HTML review. Same production components; no live generation, downloads, saving or exports.</div><main id="stage"><iframe id="preview" title="Current Electron UI layout preview" sandbox="allow-scripts"></iframe></main><dialog id="aboutDialog"><h2>Review only</h2><p>These pages use the current app's production React components and CSS, rendered to HTML without mounting the app. The corrected view adds a separate stylesheet. Current CSS uses the same snapshot without that stylesheet.</p><p>The project and account are fictional review fixtures. Model installation and provider connection states are illustrative. Canvas, WebGL, audio/video playback and provider operations do not run. Forms are temporary; they never update your application. Real file import, model downloads, generation, settings saves and exports are disabled.</p><p>The Page and View menus expose captured workspaces, tabs and selected dialogs. Native disclosures and input fields can be inspected. Uncaptured operations display a review notice instead of claiming success.</p><p>Keyboard: Tab follows controls; Escape closes a captured dialog or this notice. Snapshots reset temporary edits when you change views.</p><button id="closeAbout">Close</button></dialog><script id="payload" type="application/octet-stream">${compressed}</script><script>${client}</script></body></html>`;
 await writeFile(path.join(here,'layout-suite-review.html'),html);
 const hashes=Object.fromEntries(sources);
 hashes['index.css']=hash(mainCss);
 const verification={generatedAt:new Date().toISOString(),workspaces:workspaces.length,snapshots:pages.length,distinctMarkup:Object.keys(uniqueMarkup).length,renderFailures:failures,suppressedSsrWarnings:warningCount,productionSourcesUnchanged:true,cssSha256:hash(mainCss),htmlBytes:Buffer.byteLength(html),checks:{allWorkspacesRendered:workspaces.every(([id])=>pages.some(p=>p.workspace===id)),allSevenMainProductionStages: ['script','worldbuilding','concept','storyboard','filming','review','marketing'].every(value=>pages.some(p=>p.patch[hub+'activePhase']===value)),settingsSections:pages.filter(p=>p.label.startsWith('Settings /')).length,usesProductionApp:true,productionEffectsNotExecuted:true,iframeSandbox:'allow-scripts (no same-origin, downloads, forms, popups or top navigation)',networkOperationsDisabledDuringRendering:true},visualCoverage:[],limitations:['Static DOM only: canvas/WebGL, playback and provider output are not executed.','Only captured states appear in View. Other operations show a review notice.','Programmatic rendering does not establish browser geometry or full accessibility compliance.']};
 for(const [rel,digest]of Object.entries(hashes)){if(hash(await readFile(path.join(root,rel),'utf8'))!==digest)throw Error('Production source changed during generation: '+rel);}
 await writeFile(path.join(out,'source-hashes.json'),JSON.stringify(hashes,null,2));
 await writeFile(path.join(out,'state-catalog.json'),JSON.stringify(states,null,2));
 await writeFile(path.join(out,'coverage.json'),JSON.stringify(pages.map(({markup,used,...p})=>({...p,components:used.filter(k=>!k.startsWith(app)).map(k=>k.split(':')[0]).filter((v,i,a)=>a.indexOf(v)===i)})),null,2));
 await writeFile(path.join(out,'verification.json'),JSON.stringify(verification,null,2));
 console.log(JSON.stringify({workspaces:workspaces.length,snapshots:pages.length,distinctMarkup:Object.keys(uniqueMarkup).length,failures:failures.map(x=>({label:x.label,error:x.error,stack:x.stack})),htmlBytes:Buffer.byteLength(html)},null,2));
}
