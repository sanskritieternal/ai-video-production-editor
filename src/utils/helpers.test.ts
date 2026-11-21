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
