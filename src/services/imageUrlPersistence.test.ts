import test from 'node:test';
import assert from 'node:assert/strict';
import { persistCharacterAgeVariants, restoreAngleMetadata } from './imageUrlPersistence.ts';

test('angle metadata resolves durable image paths after object URLs expire', () => {
  const metadata = [{id:'left', label:'Left', yaw:-90, url:'blob:expired'}, {id:'missing',url:'blob:missing'}];
  assert.deepEqual(restoreAngleMetadata(metadata, ['file:///project/left.jpg']), [{id:'left',label:'Left',yaw:-90,url:'file:///project/left.jpg'}]);
  assert.equal(metadata[0].url,'blob:expired');
});

test('character age variants survive renderer object URL revocation and preserve metadata', async () => {
  const url = URL.createObjectURL(new Blob(['age-image'], { type: 'image/jpeg' }));
  const original: any[] = [{id:'age-55',age:55,label:'Later years',imageUrl:url,imageVersions:[url,'blob:expired'],isGenerating:true}, {id:'age-40',age:40,label:'Adult'}];
  const saved = await persistCharacterAgeVariants(original);
  URL.revokeObjectURL(url);
  const reloaded = JSON.parse(JSON.stringify(saved));
  assert.equal(await (await fetch(reloaded[0].imageUrl)).text(), 'age-image');
  assert.equal(reloaded[0].age,55);
  assert.equal(reloaded[0].label,'Later years');
  assert.equal(reloaded[0].isGenerating,false);
  assert.deepEqual(reloaded[0].imageVersions, [reloaded[0].imageUrl]);
  assert.equal(reloaded[1].imageUrl,undefined);
  assert.equal(original[0].imageUrl,url);
});
