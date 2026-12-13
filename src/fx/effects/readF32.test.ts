import test from 'node:test';
import assert from 'node:assert/strict';

import { f32FromBuffer } from './readF32.ts';

test('f32FromBuffer reads only the view bytes when the buffer has a nonzero offset (APP-799)', () => {
  const pool = new ArrayBuffer(16384);
  const expected = new Float32Array([1.5, -2, 3.25, 4]);
  const view = new Uint8Array(pool, 4096, expected.byteLength);
  view.set(new Uint8Array(expected.buffer));
  new Uint8Array(pool, 0, 4096).fill(0xff);
  const out = f32FromBuffer(view);
  assert.equal(out.length, 4);
  assert.deepEqual(Array.from(out), Array.from(expected));
});

test('f32FromBuffer on a Node Buffer slice of a pooled allocation', () => {
  const b = Buffer.from(new Float32Array([7, 8, 9]).buffer);
  assert.deepEqual(Array.from(f32FromBuffer(b)), [7, 8, 9]);
});
