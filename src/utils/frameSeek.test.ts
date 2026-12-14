/**
 * APP-811: the Program monitor showed the frame before the one the timecode box named at some frames (29.97 DF: ;16 showed 315 instead of 316).
 * A video element shown a paused time exactly on a frame boundary can land just before it and show the previous frame. The paused seek
 * must land inside the wanted frame. (A real Chromium video with a burned-in counter: seeking to n/fps showed n-1 at 29.97 frames 316 and
 * 1801, at 24 frames 100 and 241, at 59.94 frames 632 and 3602; seeking to (n+0.5)/fps showed n everywhere.)
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { frameSeekTime, getFrameRate } from './frameRate.ts';

const RATES = ['23.976', '24', '25', '29.97', '30', '59.94', '60'];

test('a paused seek on a frame boundary lands inside that frame, at every rate', () => {
  for (const id of RATES) {
    const fps = getFrameRate(id).fps;
    for (const frame of [0, 1, 3, 16, 100, 241, 316, 632, 1801, 3602, 17982, 107892]) {
      const target = frameSeekTime(frame / fps, fps);
      const position = target * fps;
      assert.ok(position >= frame + 0.25 && position <= frame + 0.75, `${id} fps frame ${frame}: ${position - frame} frames into it`);
      // A decoder that drops the last digits of the time still lands in the same frame.
      assert.equal(Math.floor((Math.floor(target * 1e6) / 1e6) * fps), frame, `${id} fps frame ${frame} after truncation`);
    }
  }
});

test('a time that is not on a frame boundary is left alone (a trimmed clip keeps its exact source time)', () => {
  assert.equal(frameSeekTime(1.234, 29.97), 1.234);
  assert.equal(frameSeekTime(10.51, 24), 10.51);
});

test('bad input passes through', () => {
  assert.equal(frameSeekTime(Number.NaN, 24), Number.NaN);
  assert.equal(frameSeekTime(5, 0), 5);
});
