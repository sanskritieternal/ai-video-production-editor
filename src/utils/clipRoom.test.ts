import assert from 'node:assert/strict';
import test from 'node:test';
import { checkClipEnd, nextClipStart } from './clipRoom.ts';

const clip = (id: string, start: number, end: number, trackId = 'v1') => ({ id, trackId, start, end });

test('the next clip is the nearest one after the end, on the same track only (APP-198)', () => {
  const clips = [clip('a', 0, 4), clip('b', 6, 9), clip('c', 4, 5, 'v2'), clip('d', 12, 14)];
  assert.equal(nextClipStart(clips[0], clips), 6);
  assert.equal(nextClipStart(clips[1], clips), 12);
  assert.equal(nextClipStart(clips[3], clips), null);
});

test('a shorter clip, or a longer one with room, is allowed', () => {
  const clips = [clip('a', 0, 4), clip('b', 6, 9)];
  assert.deepEqual(checkClipEnd(clips[0], 3, clips), { ok: true });
  assert.deepEqual(checkClipEnd(clips[0], 6, clips), { ok: true });
  assert.deepEqual(checkClipEnd(clips[1], 20, clips), { ok: true });
});

test('a longer clip that would run into the next one is refused, with the room that is left', () => {
  const clips = [clip('a', 0, 4), clip('b', 6, 9)];
  const result = checkClipEnd(clips[0], 7.5, clips);
  assert.deepEqual(result, { ok: false, nextStart: 6, room: 6 });
});
