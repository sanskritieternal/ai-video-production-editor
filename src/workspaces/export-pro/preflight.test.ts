import test from 'node:test';
import assert from 'node:assert/strict';

import { ffmpegPreflight } from './preflight.ts';

const media: any[] = [{ id: 'v', name: 'Clip', type: 'video', url: 'x' }, { id: 't', name: 'Title', type: 'image', url: 'y' }];
const tracks: any[] = [{ id: 'tv', type: 'video', name: 'V1' }];
const clip = (patch: Record<string, unknown>) => ({ id: 'c', mediaId: 'v', trackId: 'tv', start: 0, end: 2, duration: 2, speed: 1, effect: null, ...patch }) as any;

test('text clips are no longer reported, and neither are cross fades or fades to black', () => {
  const issues = ffmpegPreflight([
    clip({ id: 'a', mediaId: 't', textConfig: { content: 'Title', font: 'Arial', size: 48, color: '#fff', position: 'center' } }),
    clip({ id: 'b', transitionOut: { type: 'Cross Fade', duration: 1 } }),
    clip({ id: 'c', transitionOut: { type: 'Fade to Black', duration: 1 } }),
  ], media, tracks);
  assert.deepEqual(issues, []);
});

test('transition kinds the export cannot draw are still reported by name', () => {
  const issues = ffmpegPreflight([clip({ transitionOut: { type: 'Whip Pan', duration: 1 } })], media, tracks);
  assert.equal(issues.length, 1);
  assert.match(issues[0].message, /"Whip Pan" transition/);
});
