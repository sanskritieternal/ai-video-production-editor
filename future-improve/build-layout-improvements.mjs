import {readFile,writeFile,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {build} from 'esbuild';
import ts from 'typescript';
import postcss from 'postcss';
import vm from 'node:vm';
const file=name=>new URL(name,import.meta.url);
const original=await readFile(file('layout-suite-review.html'),'utf8');
const marker=/<script id="payload" type="application\/octet-stream">([^<]+)<\/script>/;
const data=JSON.parse(gunzipSync(Buffer.from(original.match(marker)[1],'base64')));
const hashes=JSON.parse(await readFile(file('layout-suite/source-hashes.json'),'utf8'));
const fixtures=[{id:'demo-user',role:'user',text:'Plan an English cinematic scene for this project. Show the shot sequence and explain which settings I should check.'},{id:'demo-model',role:'model',text:'Start with an establishing shot, then a medium shot of the presenter and a close detail. Keep the setting, wardrobe and lighting consistent.\n\nBefore generation, check the selected provider, supported duration, aspect ratio and required references. Fixed provider settings should be explained rather than presented as editable.\n\nThis is fictional layout content. No generation has been requested.'},{id:'demo-long',role:'model',text:'Long-message readability sample\n\n'+Array.from({length:8},(_,i)=>`${i+1}. Shot ${i+1}: frame the subject naturally, leave room for the action, and preserve continuity with the preceding shot. Review the result before adding it to the edit.`).join('\n\n')+'\n\nLong reference: https://example.invalid/project/reference/'+ 'reference-detail-'.repeat(20)}];
globalThis.__assistantPreview={messages:fixtures,localAgents:[{id:'codex',label:'Codex',installed:true,adapterAvailable:true},{id:'claude-code',label:'Claude Code',installed:true,adapterAvailable:true}],coachEnabled:false};
globalThis.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
const bundle=file('.assistant-preview-render.mjs');
await build({entryPoints:[fileURLToPath(file('assistant-preview-entry.tsx'))],outfile:fileURLToPath(bundle),bundle:true,platform:'node',format:'esm',packages:'external',jsx:'automatic',logLevel:'silent',define:{'import.meta.env':'{}'},plugins:[{name:'fixture-only',setup(b){b.onLoad({filter:/AIAssistant\.tsx$/},async args=>{let contents=await readFile(args.path,'utf8');contents=contents.replace('useState<ChatMessage[]>([])','useState<ChatMessage[]>(globalThis.__assistantPreview.messages)').replace('useState<LocalAgentInfo[]>([])','useState<LocalAgentInfo[]>(globalThis.__assistantPreview.localAgents)').replace('const [coachEnabled, setCoachEnabled] = useState(true)','const [coachEnabled, setCoachEnabled] = useState(globalThis.__assistantPreview.coachEnabled)');return {contents,loader:'tsx'};});}}]});
const {renderAssistant}=await import(bundle.href+'?'+Date.now());
data.assistantMarkup=renderAssistant();
await unlink(bundle);
data.assistantFixtures=fixtures;
// Read literal capabilities from the current source. External expressions are left unknown.
const videoSource=await readFile(new URL('../src/workspaces/VideoGenerationWorkspace.tsx',import.meta.url),'utf8');
const ast=ts.createSourceFile('video.tsx',videoSource,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const declarations=new Map();const collect=n=>{if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&n.initializer)declarations.set(n.name.text,n.initializer);ts.forEachChild(n,collect);};collect(ast);
data.videoCapabilities={};
for(const property of declarations.get('VIDEO_DURATION_OPTIONS').properties){try{const id=property.name.text;const config=vm.runInNewContext('('+property.initializer.getText(ast)+')',{}, {timeout:100});data.videoCapabilities[id]=config;}catch{}}
// Source dark-chrome styles use their own tokens. Override neutral chrome without changing data colours.
const cssAst=postcss.parse(data.css);let themeRules='';
const neutralHex=(value,role)=>value.replace(/#[\da-f]{3,8}\b/gi,hex=>{let s=hex.slice(1);if(s.length===3)s=[...s].map(x=>x+x).join('');if(s.length!==6)return hex;const c=[0,2,4].map(i=>parseInt(s.slice(i,i+2),16));const max=Math.max(...c),min=Math.min(...c);if(max-min>55)return hex;if(role==='color')return max>140?'#243246':'#526176';if(role==='border')return '#d8d3ca';return max<75?'#ffffff':'#f3f0e9';});
cssAst.walkRules(rule=>{
 if(!rule.selector||!/(?:\.(?:mpx|cp|cutp|ppx|xp|aev|fsh|fxp|nk|ng|cv|pe|tb|psx|sdx|snd|ups)[-\s.:{]|\.edit-workspace)/.test(rule.selector))return;
 const changes=[];
 rule.walkDecls(decl=>{
   if(decl.prop.startsWith('--')){
     let value;
     const name=decl.prop;
     if(/-(?:bg|gap)$/.test(name))value='#f5f2eb';
     else if(/-(?:panel|panel-2|surface)$/.test(name))value='#ffffff';
     else if(/-(?:well|head|header|bar|field|field-dim|field-hover|row|row-alt|canvas)$/.test(name))value='#f3f0e9';
     else if(/-(?:text)$/.test(name))value='#243246';
     else if(/-(?:dim|faint|muted)$/.test(name))value='#526176';
     else if(/-(?:line|line-soft|line-strong|hairline|border|border-strong)$/.test(name))value='#d8d3ca';
     else if(/-hover$/.test(name))value='rgb(31 41 55 / .05)';
     if(value)changes.push(name+':'+value+'!important');
     return;
   }
   const role=decl.prop==='color'?'color':/border/.test(decl.prop)?'border':/background/.test(decl.prop)?'background':null;
   if(!role||decl.value.includes('url('))return;
   let value=neutralHex(decl.value,role);
   if(role==='background')value=value.replace(/rgba?\(\s*255[, ]+255[, ]+255\s*[,/]\s*([\d.]+)\s*\)/g,'rgb(31 41 55 / $1)');
   if(value!==decl.value)changes.push(decl.prop+':'+value+'!important');
 });
 if(changes.length){const selectors=rule.selector.split(',').map(s=>'body[data-review-improved="true"] '+s.trim().replace(/^body(?:\[[^\]]+\])?\s*/,''));themeRules+=selectors.join(',')+'{'+changes.join(';')+'}\n';}
});
data.improvements=(await readFile(file('layout-improvements.css'),'utf8'))+'\n'+themeRules;
data.improvementRuntime=await readFile(file('layout-improvements-runtime.js'),'utf8');
data.guides=[];
for(const name of ['FIRST_10_MINUTES.md','ui-production-workflow-guide.md','local-ai.md','local-agents.md','node-space-text-to-image-workflow.md','BYOK_PROVIDER_SETUP.md']){
 const text=await readFile(new URL('../docs/'+name,import.meta.url),'utf8');
 data.guides.push({name,text});
}
const baseClient=await readFile(file('layout-suite-client.js'),'utf8');
let client=baseClient.replace("const corrected=$('layout').value==='corrected';","const improved=$('layout').value==='improved';\n  const corrected=$('layout').value!=='original';");
client=client.replace("const css=data.css+(corrected?'\\n'+data.corrections:'');","const css=data.css+(corrected?'\\n'+data.corrections:'')+(improved?'\\n'+data.improvements:'');");
client=client.replace("let markup=data.markup[spec.sameAs||spec.id]", "let markup=data.markup[spec.sameAs||spec.id]");
client=client.replace("<body class=\"app-shell\" data-theme=\"light\">", "<body class=\"app-shell\" data-theme=\"light\" data-review-improved=\"'+improved+'\" data-review-workspace=\"'+spec.workspace+'\">");
const extra="<script>window.__reviewData="+JSON.stringify({assistantMarkup:data.assistantMarkup,fixtures,videoCapabilities:data.videoCapabilities,guides:data.guides,workspaces:data.workspaces}).replaceAll('<','\\u003c')+";"+data.improvementRuntime+"</script>";
client=client.replace("+markup+'</div><script>(", "+markup+'</div>'+(improved?"+JSON.stringify(extra)+":'')+'<script>(");
// Intercept the existing AI launcher before the generic static-action notice.
client=client.replace("if(el.closest('.ai-tool-dock')){", "if(el.closest('.ai-tool-dock')&&window.__openReviewAssistant){window.__openReviewAssistant();return;}\n   if(el.closest('.ai-tool-dock')){");
client=client.replace("const el=e.target.closest('button,a,[data-review-nav]');", "if(e.target.closest('.review-assistant,.review-help,.review-disclosure,.review-video-adjust'))return;\n   const el=e.target.closest('button,a,[data-review-nav]');");
client=client.replace("(corrected?'Separate layout corrections':'Current app CSS')", "(improved?'Improved theme, Video and chat proposal':corrected?'Previous layout corrections':'Current app CSS')");
client=client.replace("['original','corrected']", "['original','corrected','improved']");
client=client.replace("params.get('page')||'PROJECT'", "params.get('page')||'MICRODRAMA'");
let html=original.replace('<title>Electron UI — all-page layout review</title>','<title>Electron UI — improved theme, Video and Assistant</title>');
html=html.replace('<strong>Layout review</strong>', '<strong>V3 ? Theme + Video + Chat</strong>');
html=html.replace('<option value="corrected">Corrected layout</option><option value="original">Current CSS</option>','<option value="improved">Improved proposal</option><option value="corrected">Previous preview</option><option value="original">Current app CSS</option>');
html=html.replace('<button id="about">About preview</button>','<button id="assistantDemo">AI Assistant demo</button><button id="featureHelp">Documentation</button><button id="about">About preview</button>');
client=client.replace("$('about').onclick", "$('assistantDemo').onclick=()=>frame.contentWindow.postMessage({openReviewAssistant:true},'*');\n $('featureHelp').onclick=()=>frame.contentWindow.postMessage({openReviewHelp:true},'*');\n $('about').onclick");
client=client.replaceAll('</script>','<\\/script>');
const start=html.indexOf('<script>',html.indexOf('id="payload"'));
html=html.slice(0,start)+'<script>'+client+'</script></body></html>';
html=html.replace(marker,'<script id="payload" type="application/octet-stream">'+gzipSync(JSON.stringify(data)).toString('base64')+'</script>');
await writeFile(file('layout-improvements-review.html'),html);
await writeFile(file('layout-improvements-client.js'),client);
const unchanged=[];
for(const [name,expected]of Object.entries(hashes)){const actual=createHash('sha256').update(await readFile(new URL('../'+name,import.meta.url),'utf8')).digest('hex');if(actual!==expected)throw Error('Production source changed: '+name);unchanged.push(name);}
await writeFile(file('layout-improvements-verification.json'),JSON.stringify({generatedAt:new Date().toISOString(),pages:data.workspaces.length,views:data.pages.length,assistantUsesProductionComponent:true,fictionalConversations:true,videoLiteralCapabilities:Object.keys(data.videoCapabilities).length,productionFilesChecked:unchanged.length,productionUnchanged:true,originalPreviewPreserved:true,htmlBytes:Buffer.byteLength(html),visualChecks:[],limitations:['Conversation changes and chat replies are in-memory demonstrations, not provider output.','Source capability tables are not independent provider verification.','Full feature documentation is planned; this preview contains contextual review help.']},null,2));
console.log('Created layout-improvements-review.html; production files unchanged.');
