import test from 'node:test';
import assert from 'node:assert/strict';
import { replacePositionKeyframes, trackToKeyframes } from './trackToKeyframes.ts';
import type { TrackedPoint } from './pointTracker.ts';

const pt = (index: number, x: number, y: number, lost = false): TrackedPoint => ({ index, x, y, difference: 0, lost });

test('trackToKeyframes turns the good part of a track into x and y keyframes in percent', () => {
  const points = [pt(0, 60, 45), pt(1, 90, 45), pt(2, 120, 90), pt(3, 120, 90, true)];
  const frames = trackToKeyframes(points, { frameWidth: 120, frameHeight: 90, times: [0, 0.5, 1, 1.5], idPrefix: 't' });
  assert.deepEqual(frames.filter((k) => k.property === 'x').map((k) => [k.time, k.value]), [[0, 50], [0.5, 75], [1, 100]]);
  assert.deepEqual(frames.filter((k) => k.property === 'y').map((k) => [k.time, k.value]), [[0, 50], [0.5, 50], [1, 100]]);
  assert.ok(frames.every((k) => k.easing === 'linear'));
  assert.equal(new Set(frames.map((k) => k.id)).size, frames.length, 'unique ids');
});

test('trackToKeyframes applies the offset, thins long tracks, and gives nothing for a track that was lost at once', () => {
  const long = Array.from({ length: 300 }, (_, i) => pt(i, i % 100, 10));
  const thinned = trackToKeyframes(long, { frameWidth: 100, frameHeight: 100, times: long.map((_, i) => i / 30), maxKeyframes: 20, offsetY: -8 });
  assert.equal(thinned.filter((k) => k.property === 'x').length, 20);
  assert.equal(thinned.find((k) => k.property === 'y')?.value, 2);
  assert.deepEqual(trackToKeyframes([pt(0, 5, 5), pt(1, 5, 5, true)], { frameWidth: 10, frameHeight: 10, times: [0, 1] }), []);
});

test('replacePositionKeyframes keeps the other keyframes and replaces the old x and y', () => {
  const existing = [
    { id: 'a', property: 'x' as const, time: 0, value: 10, easing: 'linear' as const },
    { id: 'b', property: 'opacity' as const, time: 0, value: 1, easing: 'linear' as const },
  ];
  const next = replacePositionKeyframes(existing, [{ id: 'n', property: 'y', time: 0, value: 5, easing: 'linear' }]);
  assert.deepEqual(next.map((k) => k.id), ['b', 'n']);
});
