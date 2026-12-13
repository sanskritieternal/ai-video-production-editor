import {readFile,writeFile,copyFile,access} from 'node:fs/promises';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const file=n=>new URL(n,import.meta.url);
try{await access(file('layout-playful-review-v4.html'));}catch{await copyFile(file('layout-playful-review.html'),file('layout-playful-review-v4.html'));}
const original=await readFile(file('layout-playful-review-v4.html'),'utf8');
const marker=/<script id="payload" type="application\/octet-stream">([^<]+)<\/script>/;
const data=JSON.parse(gunzipSync(Buffer.from(original.match(marker)[1],'base64')));
// A dedicated preview workspace, using the existing app shell without live handlers.
const assistantBase=data.pages.find(p=>p.workspace==='PROJECT');
data.pages.push({id:'assistant-sessions-page',workspace:'AI_ASSISTANT',label:'AI Assistant',sameAs:assistantBase.sameAs||assistantBase.id,patch:{},stores:{}});
data.workspaces.push(['AI_ASSISTANT','AI Assistant']);
for(const [id,label] of [['VIDEO_GEN','Video'],['SOUND','Sound'],['EDIT','Timeline'],['EXPORT','Export'],['AI_ASSISTANT','AI Assistant']]){
 data.pages.push({id:'design-study-'+id.toLowerCase(),workspace:'DESIGN_STUDY',label:'Design study / '+label,sameAs:assistantBase.sameAs||assistantBase.id,patch:{},stores:{}});
}
data.workspaces.push(['DESIGN_STUDY','Design study']);
const replacements={'#f4f3fb':'#ffffff','#f0edf9':'#f5f7fa','#20273e':'#202b3f','#536078':'#526178','#d9d9e7':'#d8dfe8','#6236c9':'#1d4ed8','#4c25a6':'#163eb2','#ebe4ff':'#eaf2ff','#48228e':'#1744a3','#f1eff9':'#ffffff','#f3f0fc':'#f6f8fb','#38236b':'#193f77','#d1c4ef':'#c4d8f0','#d2c3f4':'#c4d8f0','#bdabeb':'#a8c5ed','#c8c5dc':'#c4ccd9','#dedbec':'#d8dfe8','#d9deea':'#d8dfe8','244 243 251':'255 255 255','240 237 249':'245 247 250','98 54 201':'29 78 216'};
let whiteTheme=data.playfulCss;
for(const [from,to]of Object.entries(replacements))whiteTheme=whiteTheme.replaceAll(from,to);
data.whiteCss=whiteTheme+'\n'+await readFile(file('layout-white-scroll.css'),'utf8')+'\n'+await readFile(file('design-interactions.css'),'utf8');
data.whiteRuntime=await readFile(file('layout-white-scroll-runtime.js'),'utf8');
data.whiteRuntime+='\n'+await readFile(file('assistant-right-dock.js'),'utf8');
data.whiteRuntime+='\n'+await readFile(file('design-interactions.js'),'utf8');
let client=await readFile(file('layout-playful-client.js'),'utf8');
client="let reviewDockState;addEventListener('message',e=>{const f=document.getElementById('preview');if(e.source!==f?.contentWindow)return;if(e.data?.reviewDockSave)reviewDockState=e.data.state;if(e.data?.reviewDockLoad)f.contentWindow.postMessage({reviewDockRestore:true,state:reviewDockState},'*');});\n"+client;
function replace(a,b){if(!client.includes(a))throw Error('Missing preview insertion: '+a);client=client.replace(a,b);}
replace("document.querySelectorAll('input[type=file]')","document.querySelectorAll('input[type=file]:not([data-preview-attachment])')");
replace("data-review-workspace=\"'+spec.workspace+'\"","data-review-workspace=\"'+spec.workspace+'\" data-review-view=\"'+spec.id+'\"");
replace(".review-video-adjust'))return;",".review-video-adjust,.review-design-lab'))return;");
replace("const playful=$('layout').value==='playful';","const white=$('layout').value==='playful';\n  const playful=white||$('layout').value==='v4';");
replace("+(playful?'\\n'+data.playfulCss:'');","+(playful?'\\n'+data.playfulCss:'')+(white?'\\n'+data.whiteCss:'');");
const runtime='<script>'+data.whiteRuntime+'</script>';
replace("+'<script>('+frameRuntime.toString()","+(white?"+JSON.stringify(runtime)+":'')+'<script>('+frameRuntime.toString()");
replace("(playful?'V4 playful colour system'","(white?'V5 white surfaces and scrolling':playful?'V4 playful colour system'");
replace("['original','corrected','improved','playful']","['original','corrected','improved','playful','v4']");
replace("const params=new URLSearchParams",(await readFile(file('layout-scroll-audit-client.js'),'utf8'))+'\n const params=new URLSearchParams');
client=client.replaceAll('</script>','<\\/script>');
let html=original.replace(/<title>[^<]+<\/title>/,'<title>V5 White Studio — scrolling review</title>').replace('<strong>V4 Playful Studio</strong>','<strong>V5 White Studio</strong>');
html=html.replace(/<select id="layout">[\s\S]*?<\/select>/,'<select id="layout"><option value="playful">V5 white + scrolling</option><option value="v4">V4 purple comparison</option><option value="improved">V3 previous colours</option><option value="corrected">Layout only</option><option value="original">Current app CSS</option></select>');
html=html.replace('<button id="about">About preview</button>','<button id="checkScroll">Check this view</button><button id="checkAllScroll">Check all views</button><button id="about">About preview</button>');
html=html.replaceAll('background:#eeebf7','background:#ffffff').replaceAll('background:#f1eefb','background:#f6f8fb').replaceAll('background:#eae7e1','background:#ffffff');
html=html.replace('Check all views</button>','Check all desktop views</button>');
html=html.replace('</style>', '#stage{display:block}#preview{margin-inline:auto}dialog{max-width:900px}dialog>button{margin:6px}details>summary{padding:5px;cursor:pointer}</style>');
const start=html.indexOf('<script>',html.indexOf('id="payload"'));
html=html.slice(0,start)+'<script>'+client+'</script></body></html>';
html=html.replace(marker,'<script id="payload" type="application/octet-stream">'+gzipSync(JSON.stringify(data)).toString('base64')+'</script>');
// layout-white-scroll-review.html is a small stub that links to the canonical layout-playful-review.html (APP-803), so the 43 MB page is not stored twice.
// Update the user's existing open-file path too, keeping V4 in the explicit backup above.
await writeFile(file('layout-playful-review.html'),html);
await writeFile(file('layout-white-scroll-client.js'),client);
const hashes=JSON.parse(await readFile(file('layout-suite/source-hashes.json'),'utf8'));
for(const [name,digest]of Object.entries(hashes)){const actual=createHash('sha256').update(await readFile(new URL('../'+name,import.meta.url),'utf8')).digest('hex');if(actual!==digest)throw Error('Production file changed: '+name);}
await writeFile(file('layout-white-scroll-verification.json'),JSON.stringify({version:5,pages:data.workspaces.length,views:data.pages.length,whiteBackground:true,primaryColour:'#1d4ed8',researchScrollColumns:true,scrollChecksAvailableForEveryView:true,actualBrowserScrollResults:null,productionUnchanged:true,productionFilesChecked:Object.keys(hashes).length,v4Preserved:'layout-playful-review-v4.html',existingOpenFileUpdated:true},null,2));
console.log('V5 white scrolling preview created; current open-file path updated; V4 preserved.');
