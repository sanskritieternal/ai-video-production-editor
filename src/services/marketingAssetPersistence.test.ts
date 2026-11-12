import test from 'node:test';
import assert from 'node:assert/strict';
import { persistMarketingImages } from './marketingAssetPersistence.ts';

test('an empty imported marketing state saves without an assets list', async () => {
  assert.deepEqual(await persistMarketingImages({} as any), { assets: [] });
});

test('marketing save preserves image bytes after object URLs are revoked, including old versions', async () => {
  const url = URL.createObjectURL(new Blob(['image-bytes'], { type: 'image/png' }));
  const original: any = { assets: [{ id: 'thumb', name: 'Thumbnail', category: 'thumbnail', imageUrl: url, imageVersions: [url, 'data:image/png;base64,AQID'], isGenerating: true }] };
  const saved = await persistMarketingImages(original);
  URL.revokeObjectURL(url);
  const reloaded = JSON.parse(JSON.stringify(saved));
  assert.equal(await (await fetch(reloaded.assets[0].imageUrl)).text(), 'image-bytes');
  assert.equal(reloaded.assets[0].imageVersions[0], reloaded.assets[0].imageUrl);
  assert.equal(reloaded.assets[0].imageVersions[1], 'data:image/png;base64,AQID');
  assert.equal(reloaded.assets[0].isGenerating, false);
  assert.equal(original.assets[0].imageUrl, url);
});
