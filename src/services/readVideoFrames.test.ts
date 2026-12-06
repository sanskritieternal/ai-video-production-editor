import test from 'node:test';
import assert from 'node:assert/strict';
import { grayFromRgba } from './readVideoFrames.ts';

test('grayFromRgba turns pixels into grey values by luma weights', () => {
  const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]);
  const frame = grayFromRgba(rgba, 4, 1);
  assert.deepEqual([frame.width, frame.height], [4, 1]);
  assert.deepEqual(Array.from(frame.data), [76, 150, 29, 255]);
});
