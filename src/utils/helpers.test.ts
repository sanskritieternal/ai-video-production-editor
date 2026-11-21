import test from 'node:test';
import assert from 'node:assert/strict';
import { getBase64FromUrl } from './helpers.ts';

test('getBase64FromUrl reads a data: URL directly instead of fetching it', async () => {
  const result = await getBase64FromUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==');
  assert.deepEqual(result, { mimeType: 'image/jpeg', base64: '/9j/4AAQSkZJRg==' });
});

test('getBase64FromUrl handles a data: URL with a charset parameter', async () => {
  const result = await getBase64FromUrl('data:text/plain;charset=utf-8;base64,aGVsbG8=');
  assert.deepEqual(result, { mimeType: 'text/plain', base64: 'aGVsbG8=' });
});

test('getBase64FromUrl never calls fetch for a data: URL', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (() => { throw new Error('fetch should not be called for a data: URL'); }) as typeof fetch;
  try {
    const result = await getBase64FromUrl('data:image/png;base64,iVBORw0KGgo=');
    assert.equal(result.mimeType, 'image/png');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('getBase64FromUrl reads a blob: URL the app made from memory, because the page cannot fetch it', async () => {
  const { registerBlobUrl, registeredBlob, forgetBlobUrl, blobToBase64 } = await import('./blobRegistry.ts');
  const blob = new Blob(['hello'], { type: 'audio/wav' });
  const url = registerBlobUrl(blob);
  assert.match(url, /^blob:/);
  assert.equal(registeredBlob(url), blob);
  assert.deepEqual(await getBase64FromUrl(url), { mimeType: 'audio/wav', base64: 'aGVsbG8=' });
  assert.equal(await blobToBase64(new Blob([new Uint8Array(70000).fill(65)])), Buffer.from(new Uint8Array(70000).fill(65)).toString('base64'), 'a large blob is read in pieces and comes out whole');
  forgetBlobUrl(url);
  assert.equal(registeredBlob(url), undefined);
  URL.revokeObjectURL(url);
});

test('only the latest blobs are remembered, so the registry does not grow without end', async () => {
  const { registerBlobUrl, registeredBlob } = await import('./blobRegistry.ts');
  const urls = Array.from({ length: 60 }, (_, index) => registerBlobUrl(new Blob([String(index)])));
  assert.equal(registeredBlob(urls[0]), undefined, 'the oldest was dropped');
  assert.ok(registeredBlob(urls[59]), 'the newest is kept');
  assert.ok(registeredBlob(urls[12]), 'the last 48 are kept');
  for (const url of urls) URL.revokeObjectURL(url);
});
