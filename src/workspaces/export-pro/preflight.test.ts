import test from 'node:test';
import assert from 'node:assert/strict';

import { ffmpegNotes, ffmpegPreflight } from './preflight.ts';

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

test('a transition kind the export cannot draw does not block, and is noted as a cross fade', () => {
  const clips = [clip({ transitionOut: { type: 'Dip to White', duration: 1 } })];
  assert.deepEqual(ffmpegPreflight(clips, media, tracks), []);
  const notes = ffmpegNotes(clips, media, tracks);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /"Dip to White" transition is exported as a Cross Fade/);
  assert.deepEqual(ffmpegNotes([clip({ transitionOut: { type: 'Cross Fade', duration: 1 } }), clip({ transitionOut: { type: 'None', duration: 1 } })], media, tracks), []);
});
