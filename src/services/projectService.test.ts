import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeDataUrl } from './dataUrl.ts';

test('decodeDataUrl decodes base64 media without fetch', () => {
  const result = decodeDataUrl('data:image/jpeg;base64,AQIDBA==');
  assert.equal(result.mime, 'image/jpeg');
  assert.deepEqual([...new Uint8Array(result.buffer)], [1, 2, 3, 4]);
});

test('decodeDataUrl decodes percent-encoded media without fetch', () => {
  const result = decodeDataUrl('data:text/plain;charset=utf-8,hello%20world');
  assert.equal(result.mime, 'text/plain');
  assert.equal(new TextDecoder().decode(result.buffer), 'hello world');
});
