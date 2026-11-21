import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const read=async name=>{const html=await readFile(new URL(name,import.meta.url),'utf8');const payload=html.match(/<script id="payload" type="application\/octet-stream">([^<]+)<\/script>/)?.[1];assert.ok(payload,name+' payload');return JSON.parse(gunzipSync(Buffer.from(payload,'base64')));};
const before=await read('layout-playful-review-v4.html');
const after=await read('layout-playful-review.html');
const current=new Map(after.pages.map(p=>[p.id,p]));
for(const original of before.pages){const copy=current.get(original.id);assert.ok(copy,'Missing view: '+original.label);assert.equal(copy.workspace,original.workspace,'Changed workspace: '+original.label);assert.deepEqual(copy.patch,original.patch,'Changed state: '+original.label);const key=original.sameAs||original.id;assert.equal(after.markup[key],before.markup[key],'Changed captured markup: '+original.label);}
console.log(JSON.stringify({originalViewsPreserved:before.pages.length,additionalViews:after.pages.length-before.pages.length,originalWorkspaces:before.workspaces.length,currentWorkspaces:after.workspaces.length}));
