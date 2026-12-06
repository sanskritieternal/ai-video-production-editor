import test from 'node:test';
import assert from 'node:assert/strict';
import { pickSourceClip, trackTimes } from './trackTimes.ts';

test('trackTimes: ten looks a second, source time follows the source clip start, in-point and speed', () => {
  const { local, sourceTime } = trackTimes({ start: 10, duration: 1 }, { start: 8, end: 20, sourceIn: 5, speed: 2 });
  assert.equal(local.length, 11);
  assert.equal(local[0], 0);
  assert.equal(local[10], 1);
  assert.equal(sourceTime[0], 9, '5 + (10 - 8) * 2');
  assert.equal(sourceTime[10], 11, '5 + (11 - 8) * 2');
});

test('trackTimes: only where the source clip is under the follower', () => {
  const { local } = trackTimes({ start: 0, duration: 3 }, { start: 1, end: 2, sourceIn: 0, speed: 1 });
  assert.deepEqual([local[0], local[local.length - 1]], [1, 1.9]);
  assert.deepEqual(trackTimes({ start: 0, duration: 1 }, { start: 5, end: 6 }).local, []);
});

test('trackTimes: very long followers are capped', () => {
  assert.equal(trackTimes({ start: 0, duration: 600 }, { start: 0, end: 600 }).local.length, 240);
});

test('pickSourceClip picks another video clip under the follower start and never itself', () => {
  const clips = [
    { id: 'title', start: 2, end: 6, mediaId: 't' },
    { id: 'music', start: 0, end: 30, mediaId: 'm' },
    { id: 'film', start: 0, end: 10, mediaId: 'v' },
  ];
  assert.equal(pickSourceClip({ id: 'title', start: 2 }, clips, (c) => c.mediaId === 'v')?.id, 'film');
  assert.equal(pickSourceClip({ id: 'title', start: 12 }, clips, (c) => c.mediaId === 'v'), null);
});
