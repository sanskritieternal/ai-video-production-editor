import test from 'node:test';
import assert from 'node:assert/strict';
import type { Keyframe, TimelineClip } from '../types.ts';
import { DUCK, DUCK_ID_PREFIX, applyOriginalSound, duckKeyframes, mergeWindows } from './voiceDuck.ts';

const clip = (extra: Partial<TimelineClip> = {}): TimelineClip => ({ id: 'orig', mediaId: 'm', trackId: 'v1', start: 8, end: 28, duration: 20, speed: 1, effect: null, ...extra });
const points = (frames: Keyframe[]) => frames.map((frame) => [frame.time, frame.value]);

test('lines close together share one dip, and lines far apart do not', () => {
  assert.deepEqual(mergeWindows([{ start: 2, end: 3 }, { start: 3.3, end: 4.5 }]), [{ start: 2, end: 4.5 }]);
  assert.deepEqual(mergeWindows([{ start: 2, end: 3 }, { start: 3.6, end: 4.5 }]), [{ start: 2, end: 3 }, { start: 3.6, end: 4.5 }]);
  assert.deepEqual(mergeWindows([{ start: 5, end: 6 }, { start: 1, end: 2 }, { start: 3, end: 3 }, { start: NaN, end: 4 }]), [{ start: 1, end: 2 }, { start: 5, end: 6 }]);
  assert.deepEqual(mergeWindows([]), []);
});

test('the sound goes down just before a line and comes back just after it, in clip time', () => {
  const frames = duckKeyframes([{ start: 10, end: 12 }], clip());
  assert.deepEqual(points(frames), [[1.85, 1], [2, 0.15], [4, 0.15], [4.35, 1]]);
  assert.ok(frames.every((frame) => frame.property === 'volume' && frame.easing === 'linear' && frame.id.startsWith(DUCK_ID_PREFIX)));
  assert.equal(new Set(frames.map((frame) => frame.id)).size, frames.length);
  assert.equal(DUCK.level, 0.15);
});

test('close lines make one dip, and the keyframes follow the clip speed and its own volume', () => {
  const one = duckKeyframes([{ start: 10, end: 11 }, { start: 11.3, end: 12.5 }], clip());
  assert.deepEqual(points(one), [[1.85, 1], [2, 0.15], [4.5, 0.15], [4.85, 1]]);
  const fast = duckKeyframes([{ start: 10, end: 12 }], clip({ speed: 2 }));
  assert.deepEqual(points(fast), [[3.7, 1], [4, 0.15], [8, 0.15], [8.7, 1]]);
  const quiet = duckKeyframes([{ start: 10, end: 12 }], clip(), { base: 0.8 });
  assert.deepEqual(points(quiet).map(([, value]) => value), [0.8, 0.12, 0.12, 0.8]);
});

test('a line at the very start of the clip, one past its end, and one outside it', () => {
  const start = duckKeyframes([{ start: 8, end: 9 }], clip());
  assert.deepEqual(points(start), [[0, 0.15], [1, 0.15], [1.35, 1]]);
  const end = duckKeyframes([{ start: 27, end: 30 }], clip());
  assert.deepEqual(points(end), [[18.85, 1], [19, 0.15], [20, 0.15]], 'a line that runs past the end has nothing to come back to');
  assert.deepEqual(duckKeyframes([{ start: 40, end: 42 }, { start: 1, end: 3 }], clip()), []);
});

test('lowering puts the dips in, keeps other keyframes, and replaces dips made earlier', () => {
  const scale: Keyframe = { id: 'kf-scale', time: 1, value: 1.2, property: 'scale', easing: 'linear' };
  const first = applyOriginalSound(clip({ keyframes: [scale] }), 'lower', [{ start: 10, end: 12 }]);
  assert.equal(first.clip.keyframes?.filter((frame) => frame.id.startsWith(DUCK_ID_PREFIX)).length, 4);
  assert.ok(first.clip.keyframes?.some((frame) => frame.id === 'kf-scale'));
  assert.match(first.note, /drops to 15%/);
  const again = applyOriginalSound(first.clip, 'lower', [{ start: 14, end: 16 }]);
  assert.equal(again.clip.keyframes?.filter((frame) => frame.id.startsWith(DUCK_ID_PREFIX)).length, 4);
  assert.equal(again.clip.keyframes?.find((frame) => frame.id === `${DUCK_ID_PREFIX}2`)?.time, 6);
});

test('the clip\'s own volume keyframes are never replaced', () => {
  const own: Keyframe = { id: 'mine', time: 2, value: 0.5, property: 'volume', easing: 'linear' };
  const original = clip({ keyframes: [own] });
  const result = applyOriginalSound(original, 'lower', [{ start: 10, end: 12 }]);
  assert.equal(result.clip, original);
  assert.match(result.note, /own volume keyframes/);
  const muted = applyOriginalSound(original, 'mute', []);
  assert.equal(muted.clip.volume, 0);
  assert.ok(muted.clip.keyframes?.some((frame) => frame.id === 'mine'));
});

test('muting sets the volume to 0 and removes the dips; keeping takes the dips out; lowering after muting starts from full volume', () => {
  const lowered = applyOriginalSound(clip(), 'lower', [{ start: 10, end: 12 }]).clip;
  const muted = applyOriginalSound(lowered, 'mute', []);
  assert.equal(muted.clip.volume, 0);
  assert.equal(muted.clip.keyframes, undefined);
  const kept = applyOriginalSound(lowered, 'keep', []);
  assert.equal(kept.clip.keyframes, undefined);
  assert.match(kept.note, /taken out/);
  assert.equal(applyOriginalSound(clip(), 'keep', []).note, '');
  const back = applyOriginalSound(muted.clip, 'lower', [{ start: 10, end: 12 }]);
  assert.equal(back.clip.volume, 1);
  assert.deepEqual(points(back.clip.keyframes!), [[1.85, 1], [2, 0.15], [4, 0.15], [4.35, 1]]);
  assert.match(applyOriginalSound(clip(), 'lower', [{ start: 40, end: 42 }]).note, /No dub line falls inside/);
});

test('music fades: up from silence at the start, down to silence at the end, never longer than half the clip', async () => {
  const { fadeKeyframes, mergeVolumeKeyframes } = await import('./voiceDuck.ts');
  const clip = { start: 10, end: 40, speed: 1 };
  const frames = fadeKeyframes(clip, { base: 0.5, fadeIn: 2, fadeOut: 3 });
  assert.deepEqual(frames.map((f) => [f.time, f.value]), [[0, 0], [2, 0.5], [27, 0.5], [30, 0]]);
  assert.deepEqual(fadeKeyframes(clip, { base: 0.5 }), []);
  assert.equal(fadeKeyframes({ start: 0, end: 4, speed: 1 }, { base: 1, fadeIn: 10 })[1].time, 2, 'a fade is at most half the clip');
});

test('fades and dips merge into one list in time order; at the same time the lower value wins', async () => {
  const { fadeKeyframes, duckKeyframes, mergeVolumeKeyframes } = await import('./voiceDuck.ts');
  const clip = { start: 0, end: 30, speed: 1 };
  const merged = mergeVolumeKeyframes(duckKeyframes([{ start: 10, end: 12 }], clip, { base: 0.5 }), fadeKeyframes(clip, { base: 0.5, fadeIn: 2, fadeOut: 2 }));
  assert.deepEqual(merged.map((f) => f.time), [...merged.map((f) => f.time)].sort((a, b) => a - b));
  assert.equal(merged[0].value, 0);
  assert.equal(merged.at(-1)!.value, 0);
  assert.ok(merged.every((f) => f.property === 'volume'));
  const clash = mergeVolumeKeyframes([{ id: 'a-1', time: 1, value: 0.4, property: 'volume', easing: 'linear' }], [{ id: 'b-1', time: 1, value: 0.1, property: 'volume', easing: 'linear' }]);
  assert.equal(clash.length, 1);
  assert.equal(clash[0].value, 0.1);
});
