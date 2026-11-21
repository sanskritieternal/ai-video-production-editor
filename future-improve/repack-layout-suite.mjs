// Repack the generated artifact without rerendering production components.
import {readFile,writeFile} from 'node:fs/promises';
import {gzipSync,gunzipSync} from 'node:zlib';
const file=new URL('layout-suite-review.html',import.meta.url);
let html=await readFile(file,'utf8');
const marker=/<script id="payload" type="application\/octet-stream">([^<]+)<\/script>/;
const data=JSON.parse(gunzipSync(Buffer.from(html.match(marker)[1],'base64')));
if(!data.assets){
 data.assets=[];const ids=new Map();
 for(const [id,markup]of Object.entries(data.markup))data.markup[id]=markup.replace(/data:image\/[^"'\s<>)]+/g,url=>{
   if(!ids.has(url)){ids.set(url,data.assets.length);data.assets.push(url);}
   return '__LAYOUT_ASSET_'+ids.get(url)+'__';
 });
}
data.corrections=await readFile(new URL('layout-suite-corrections.css',import.meta.url),'utf8');
html=html.replace(marker,'<script id="payload" type="application/octet-stream">'+gzipSync(JSON.stringify(data)).toString('base64')+'</script>');
const client=await readFile(new URL('layout-suite-client.js',import.meta.url),'utf8');
const start=html.indexOf('<script>',html.indexOf('id="payload"'));
html=html.slice(0,start)+'<script>'+client+'</script></body></html>';
await writeFile(file,html);
const verificationFile=new URL('layout-suite/verification.json',import.meta.url);
const verification=JSON.parse(await readFile(verificationFile,'utf8'));
Object.assign(verification,{htmlBytes:Buffer.byteLength(html),sharedImageAssets:data.assets.length});
await writeFile(verificationFile,JSON.stringify(verification,null,2));
console.log(JSON.stringify({htmlBytes:Buffer.byteLength(html),assets:data.assets.length,pages:data.pages.length}));
