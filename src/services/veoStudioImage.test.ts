import test from 'node:test';
import assert from 'node:assert/strict';
import { generateVeoStudioImage } from './veoStudioImage.ts';
import { createVeoStudioConfig } from './veoStudioVideo.ts';
const config = { ...createVeoStudioConfig(), authValue: 'test-only' };
test('VEO images select text/reference endpoints, poll, and download without auth forwarding', async () => {
  for (const images of [[], [{base64:'AQID',mimeType:'image/png'}]]) {
    const calls: any[] = [];
    const item = await generateVeoStudioImage({prompt:'Aravalli ridge',aspectRatio:'16:9',images}, {
      config, sleep: async () => {},
      http: async (url, init) => {
        calls.push({url,...init});
        return {ok:true,status:200,text:JSON.stringify(init?.body ? {job_id:'job_image'} : {done:true,success:true,results:[{status:'completed',download_url:'https://storage.googleapis.com/image.png'}]})};
      },
      download: async (...args) => { assert.deepEqual(args,['https://storage.googleapis.com/image.png']); return {ok:true,base64:'AQID',contentType:'image/png'}; },
    });
    assert.equal(calls[0].url,`http://127.0.0.1:38108/v1/image/${images.length ? 'image':'text'}`);
    assert.equal(calls[0].body.model,'Nano Banana Pro');
    if(images.length) assert.deepEqual(calls[0].body.images,['data:image/png;base64,AQID']);
    assert.equal(item.type,'image'); assert.match(item.url,/^data:image\/png;base64,/);
  }
});
test('VEO image failure and unfinished jobs never download or resubmit', async () => {
 for (const job of [{done:true,success:false,error:'No image account'}, {status:'running'}]) {
  let submits=0;
  await assert.rejects(generateVeoStudioImage({prompt:'ridge'}, {config:{...config,maxPolls:1},sleep:async()=>{},
   http:async (_url,init)=>{if(init?.body)submits++;return {ok:true,status:200,text:JSON.stringify(init?.body?{job_id:'job_image'}:job)};},
   download:async()=>{assert.fail('must not download');},
  })); assert.equal(submits,1);
 }
});
test('VEO image rejects wrong media and invalid configuration', async () => {
 await assert.rejects(generateVeoStudioImage({prompt:'ridge'}, {config:{...config,authValue:''}}), /API key/);
 await assert.rejects(generateVeoStudioImage({prompt:'ridge',aspectRatio:'235:100'}, {config}), /aspect ratio/);
 await assert.rejects(generateVeoStudioImage({prompt:'ridge'}, {config, http:async()=>({ok:true,status:200,text:JSON.stringify({job_id:'job_image',done:true,success:true,results:[{download_url:'https://storage.googleapis.com/x'}]})}),download:async()=>({ok:true,base64:'AQID',contentType:'text/html'})}), /image data/);
});
