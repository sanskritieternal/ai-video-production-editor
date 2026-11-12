import {readFile,writeFile} from 'node:fs/promises';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import postcss from 'postcss';
const file=n=>new URL(n,import.meta.url);
const source=await readFile(file('layout-improvements-review.html'),'utf8');
const marker=/<script id="payload" type="application\/octet-stream">([^<]+)<\/script>/;
const data=JSON.parse(gunzipSync(Buffer.from(source.match(marker)[1],'base64')));
const palette=await readFile(file('layout-playful.css'),'utf8');
const runtime=await readFile(file('layout-playful-runtime.js'),'utf8');
const oldRuntime=await readFile(file('layout-improvements-runtime.js'),'utf8');
// Explicit token roles cover every captured pro-tool stylesheet, including Scene Map.
const tool=/\.(?:mpx|cp|cutp|ppx|xp|aev|fsh|fxp|nk|ng|cv|pe|tb|psx|sdx|snd|ups|sp)(?:[-\s.:#[>]|$)|\.edit-workspace/;
const declarations=[];
const neutral=(value,role)=>value.replace(/#[\da-f]{3,8}\b/gi,hex=>{let s=hex.slice(1);if(s.length===3)s=[...s].map(x=>x+x).join('');if(s.length!==6)return hex;const v=[0,2,4].map(i=>parseInt(s.slice(i,i+2),16));if(Math.max(...v)-Math.min(...v)>60)return hex;return role==='text'?'#20273e':role==='line'?'#d9d9e7':Math.max(...v)<55?'#ffffff':'#f0edf9';});
postcss.parse(data.css).walkRules(rule=>{
 if(!tool.test(rule.selector||''))return;
 const output=[];
 for(const d of rule.nodes||[]){
  if(d.type!=='decl')continue;
  let value=d.value;
  if(d.prop.startsWith('--')){
   const name=d.prop;
   if(/-(?:bg|gap)$/.test(name))value='#f4f3fb';
   else if(/-(?:panel|surface)$/.test(name))value='#ffffff';
   else if(/-(?:panel-?2|well|head|header|bar|field|field-dim|field-hover|row|row-alt|canvas)$/.test(name))value='#f0edf9';
   else if(/-text$/.test(name))value='#20273e';
   else if(/-(?:dim|faint|muted)$/.test(name))value='#536078';
   else if(/-(?:line|line-soft|line-strong|hairline|border|border-strong)$/.test(name))value='#d9d9e7';
   else if(/-(?:accent|value|tc)$/.test(name))value='#6236c9';
   else if(/-accent-rgb$/.test(name))value='98 54 201';
   else if(/-(?:hover|active)$/.test(name))value='#ebe4ff';
   else if(/-app-(?:bg|panel|card|muted)-rgb$/.test(name))value=name.includes('panel')?'255 255 255':name.includes('muted')?'83 96 120':'244 243 251';
   else continue;
  }else if(d.prop==='color'){
   if(/^(white|#fff(?:fff)?|#[\da-f]{3,6})$/i.test(value))value=neutral(value,'text').replace(/^white$/,'#20273e');
   else continue;
  }else if(/background/.test(d.prop)&&!value.includes('url(')){
   value=neutral(value,'surface');
   if(/^rgba?\(\s*(?:0[, ]+0[, ]+0|255[, ]+255[, ]+255)/.test(value))value='#f0edf9';
   if(value===d.value)continue;
  }else if(/border/.test(d.prop)){value=neutral(value,'line');if(value===d.value)continue;}
  else continue;
  output.push(d.prop+':'+value+'!important');
 }
 if(output.length){
  const selectors=rule.selector.split(',').map(s=>'body[data-review-palette=playful] '+s.trim().replace(/^body(?:\[[^\]]+\])?\s*/,''));
  declarations.push(selectors.join(',')+'{'+output.join(';')+'}');
 }
});
// Put state pairs last so semantic foreground/background pairs win over source selectors.
data.playfulCss=declarations.join('\n')+'\n'+palette;
data.playfulRuntime=runtime;
let client=await readFile(file('layout-suite-client.js'),'utf8');
function replace(from,to){if(!client.includes(from))throw Error('Preview source changed; missing insertion: '+from);client=client.replace(from,to);}
replace("const corrected=$('layout').value==='corrected';","const playful=$('layout').value==='playful';\n  const improved=playful||$('layout').value==='improved';\n  const corrected=$('layout').value!=='original';");
replace("const css=data.css+(corrected?'\\n'+data.corrections:'');","const css=data.css+(corrected?'\\n'+data.corrections:'')+(improved?'\\n'+data.improvements:'')+(playful?'\\n'+data.playfulCss:'');");
replace('<body class="app-shell" data-theme="light">','<body class="app-shell" data-theme="light" data-review-improved="\'+improved+\'" data-review-workspace="\'+spec.workspace+\'" data-review-palette="\'+(playful?\'playful\':\'previous\')+\'">');
const seed=JSON.stringify({assistantMarkup:data.assistantMarkup,fixtures:data.assistantFixtures,videoCapabilities:data.videoCapabilities,guides:data.guides,workspaces:data.workspaces}).replaceAll('<','\\u003c');
const existing='<script>window.__reviewData='+seed+';'+oldRuntime+'</script>';
const added='<script>'+runtime+'</script>';
replace("+markup+'</div><script>(","+markup+'</div>'+(improved?"+JSON.stringify(existing)+":'')+(playful?"+JSON.stringify(added)+":'')+'<script>(");
replace("const el=e.target.closest('button,a,[data-review-nav]');","if(e.target.closest('.review-assistant,.review-help,.review-disclosure,.review-video-adjust'))return;\n   const el=e.target.closest('button,a,[data-review-nav]');");
replace("if(el.closest('.ai-tool-dock')){","if(el.closest('.ai-tool-dock')&&window.__openReviewAssistant){window.__openReviewAssistant();return;}\n   if(el.closest('.ai-tool-dock')){");
replace("(corrected?'Separate layout corrections':'Current app CSS')","(playful?'V4 playful colour system':improved?'V3 theme preview':corrected?'Previous layout corrections':'Current app CSS')");
replace("['original','corrected']","['original','corrected','improved','playful']");
replace("params.get('page')||'PROJECT'","params.get('page')||'MICRODRAMA'");
replace("$('about').onclick","$('assistantDemo').onclick=()=>{if(!['improved','playful'].includes($('layout').value)){note('Select V4 playful or V3 to open the Assistant demo.');return;}frame.contentWindow.postMessage({openReviewAssistant:true},'*');};\n $('featureHelp').onclick=()=>frame.contentWindow.postMessage({openReviewHelp:true},'*');\n $('about').onclick");
client=client.replaceAll('</script>','<\\/script>');
let html=source.replace(/<title>[^<]+<\/title>/,'<title>V4 Playful Studio — full colour comparison</title>').replace(/<strong>V3[^<]*<\/strong>/,'<strong>V4 Playful Studio</strong>');
html=html.replace(/<select id="layout">[\s\S]*?<\/select>/,'<select id="layout"><option value="playful">V4 playful · new</option><option value="improved">V3 previous colours</option><option value="corrected">Layout only</option><option value="original">Current app CSS</option></select>');
html=html.replace('background:#eae7e1','background:#eeebf7').replace('background:#f7f3ec','background:#f1eefb');
const end=html.indexOf('<script>',html.indexOf('id="payload"'));
html=html.slice(0,end)+'<script>'+client+'</script></body></html>';
html=html.replace(marker,'<script id="payload" type="application/octet-stream">'+gzipSync(JSON.stringify(data)).toString('base64')+'</script>');
await writeFile(file('layout-playful-review.html'),html);
await writeFile(file('layout-playful-client.js'),client);
const hashes=JSON.parse(await readFile(file('layout-suite/source-hashes.json'),'utf8'));
for(const [name,expected]of Object.entries(hashes)){const actual=createHash('sha256').update(await readFile(new URL('../'+name,import.meta.url),'utf8')).digest('hex');if(actual!==expected)throw Error('Production source changed: '+name);}
await writeFile(file('layout-playful-verification.json'),JSON.stringify({version:4,pages:data.workspaces.length,views:data.pages.length,toolRules:declarations.length,productionFilesChecked:Object.keys(hashes).length,productionUnchanged:true,previousPreviewsPreserved:true,semanticRoles:['primary','secondary','selected','accent','warning','danger','success','disabled'],htmlBytes:Buffer.byteLength(html),visualChecks:[]},null,2));
console.log(JSON.stringify({version:4,pages:data.workspaces.length,views:data.pages.length,toolRules:declarations.length,productionUnchanged:true}));
