import assert from 'node:assert/strict';
import test from 'node:test';
import type { MediaItem, TimelineClip } from '../types';
import { earlierRoughCutClips, replaceRoughCutClips, roughCutShotOf } from './roughCutReplace.ts';

const media = (id: string, duration: number): MediaItem => ({ id, name: id, type: 'video', url: `blob:${id}`, source: 'generated', duration } as MediaItem);
const clip = (id: string, mediaId: string, trackId: string, start: number, end: number): TimelineClip =>
  ({ id, mediaId, trackId, start, end, duration: end - start, speed: 1, sourceIn: 0, sourceOut: end - start, effect: null } as TimelineClip);

const oldMedia = [media('video-shot-1-100', 8), media('video-shot-2-100', 8), media('video-shot-3-100', 8)];
const clips = [
  clip('rough-cut-100-0', 'video-shot-1-100', 'V1', 0, 8),
  clip('rough-cut-100-1', 'video-shot-2-100', 'V1', 8, 16),
  clip('rough-cut-100-2', 'video-shot-3-100', 'V1', 16, 24),
  clip('card-3', 'text-card-3', 'V2', 16, 24),
];

test('the shot of a rough-cut clip is read from its media id', () => {
  assert.equal(roughCutShotOf('video-shot-12-1795600000000'), 12);
  assert.equal(roughCutShotOf('upload-7'), null);
  assert.deepEqual([...earlierRoughCutClips(clips).keys()], [1, 2, 3]);
});

test('a shot filmed again takes the place of its clip; nothing is added twice', () => {
  const result = replaceRoughCutClips(clips, oldMedia, [media('video-shot-2-200', 8)]);
  assert.equal(result.clips.length, 4);
  assert.deepEqual(result.replaced, [2]);
  assert.equal(result.clips.find((c) => c.id === 'rough-cut-100-1')?.mediaId, 'video-shot-2-200');
  assert.ok(!result.mediaItems.some((m) => m.id === 'video-shot-2-100'));
  assert.ok(result.mediaItems.some((m) => m.id === 'video-shot-2-200'));
  assert.equal(result.mediaItems.length, 3);
});

test('a shorter clip moves the later clips and the text card that covers them', () => {
  const result = replaceRoughCutClips(clips, oldMedia, [media('video-shot-2-200', 6)]);
  const by = (id: string) => result.clips.find((c) => c.id === id)!;
  assert.deepEqual([by('rough-cut-100-1').start, by('rough-cut-100-1').end], [8, 14]);
  assert.deepEqual([by('rough-cut-100-2').start, by('rough-cut-100-2').end], [14, 22]);
  assert.deepEqual([by('card-3').start, by('card-3').end], [14, 22]);
  assert.equal(by('rough-cut-100-0').start, 0);
});

test('a card that covers the replaced shot follows its new length', () => {
  const result = replaceRoughCutClips(clips, oldMedia, [media('video-shot-3-200', 10)]);
  const by = (id: string) => result.clips.find((c) => c.id === id)!;
  assert.deepEqual([by('rough-cut-100-2').start, by('rough-cut-100-2').end], [16, 26]);
  assert.deepEqual([by('card-3').start, by('card-3').end], [16, 26]);
});

test('a shot with no clip yet is added after the last clip of the track', () => {
  const result = replaceRoughCutClips(clips, oldMedia, [media('video-shot-4-200', 8)]);
  assert.deepEqual(result.added, [4]);
  const added = result.clips.find((c) => c.mediaId === 'video-shot-4-200')!;
  assert.deepEqual([added.trackId, added.start, added.end], ['V1', 24, 32]);
});

test('a whole new export replaces every clip and keeps the count', () => {
  const fresh = [1, 2, 3].map((n) => media(`video-shot-${n}-300`, 8));
  const result = replaceRoughCutClips(clips, oldMedia, fresh);
  assert.equal(result.clips.length, 4);
  assert.deepEqual(result.replaced, [1, 2, 3]);
  assert.equal(result.mediaItems.length, 3);
});
