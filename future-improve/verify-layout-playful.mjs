import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
const file=n=>new URL(n,import.meta.url);
const html=await readFile(file('layout-playful-review.html'),'utf8');
const payload=html.match(/<script id="payload" type="application\/octet-stream">([^<]+)<\/script>/)[1];
const data=JSON.parse(gunzipSync(Buffer.from(payload,'base64')));
const client=await readFile(file('layout-playful-client.js'),'utf8');
new vm.Script(client);new vm.Script(await readFile(file('layout-playful-runtime.js'),'utf8'));
const nodes=new Map();
function node(id){return {value:id==='layout'?'playful':id==='screen'?'fit':'',options:[],style:{},textContent:id==='payload'?payload:'',events:{},append(x){this.options.push(x)},replaceChildren(...xs){this.options=xs},addEventListener(name,fn){this.events[name]=fn;},showModal(){},close(){},contentWindow:{postMessage(){}}};}
for(const id of ['payload','preview','page','view','layout','screen','status','note','about','aboutDialog','closeAbout','assistantDemo','featureHelp'])nodes.set(id,node(id));
nodes.get('screen').options=[{value:'fit'}];
const context=vm.createContext({document:{getElementById:id=>nodes.get(id),createElement:()=>node('')},atob,Uint8Array,Response,Blob,DecompressionStream,URLSearchParams,addEventListener(){},history:{replaceState(){}},location:{hash:''},console});
await vm.runInContext(client,context);
const initial=nodes.get('preview').srcdoc;
assert.ok(initial.includes('data-review-palette="playful"'));
assert.ok(initial.includes('data-review-workspace="MICRODRAMA"'));
const scripts=[...initial.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
assert.equal(scripts.length,3,'Assistant/Video runtime, palette runtime and navigation runtime');
for(const s of scripts)new vm.Script(s);
const seed=scripts[0].slice(0,scripts[0].indexOf('/* Runs only'));
const seedContext=vm.createContext({window:{}});vm.runInContext(seed,seedContext);
assert.ok(seedContext.window.__reviewData.assistantMarkup.startsWith('<div'),'Assistant component HTML stays valid after embedding');
let checked=0;
for(const page of data.pages){nodes.get('view').value=page.id;nodes.get('view').events.change();const doc=nodes.get('preview').srcdoc;assert.ok(doc.includes('data-review-workspace="'+page.workspace+'"'));assert.ok(doc.includes('--play-primary:#6236c9'));assert.ok(!/__LAYOUT_ASSET_\d+__/.test(doc));checked++;}
nodes.get('layout').value='original';nodes.get('layout').events.change();
assert.ok(!nodes.get('preview').srcdoc.includes('window.__reviewData='),'Current comparison does not load the proposed runtime');
const luminance=hex=>{const rgb=[0,2,4].map(i=>parseInt(hex.replace('#','').slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
const pairs={body:['#20273e','#f4f3fb'],secondary:['#536078','#ffffff'],primary:['#ffffff','#6236c9'],primaryHover:['#ffffff','#4c25a6'],selected:['#48228e','#ebe4ff'],teal:['#08635f','#e0f3f1'],warning:['#754600','#fff4d6'],danger:['#a4263d','#fff0f1'],success:['#176240','#e5f6ee'],disabled:['#5d6577','#e7e9f0']};
const ratios={};for(const [name,[fg,bg]]of Object.entries(pairs)){ratios[name]=Number(contrast(fg,bg).toFixed(2));assert.ok(ratios[name]>=4.5,name+' pair has sufficient planned contrast');}
const report=JSON.parse(await readFile(file('layout-playful-verification.json'),'utf8'));
Object.assign(report,{artifactChecks:{viewsConstructed:checked,embeddedScriptsParse:true,assistantMarkupValid:true,currentModeIsolated:true},paletteContrastRatios:ratios});
await writeFile(file('layout-playful-verification.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({viewsChecked:checked,paletteContrastRatios:ratios,passed:true}));
