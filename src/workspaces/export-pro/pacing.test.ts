import test from 'node:test';
import assert from 'node:assert/strict';
import type { MediaItem, TimelineClip, TimelineTrack } from '../../types.ts';
import { measurePacing, pacingLines } from './pacing.ts';

const tracks = [
  { id: 'v1', type: 'video', isLocked: false, isMuted: false },
  { id: 'v2', type: 'video', isLocked: false, isMuted: true },
  { id: 'a1', type: 'audio', isLocked: false, isMuted: false },
] as TimelineTrack[];
const media = [
  { id: 'm1', name: 'Wide', type: 'video', url: '', source: 'upload' },
  { id: 'm2', name: 'Close', type: 'image', url: '', source: 'upload' },
  { id: 'vo', name: 'Narration', type: 'audio', url: '', source: 'generated', speechRuns: [{ start: 0, end: 5 }] },
  { id: 'mu', name: 'Theme', type: 'audio', url: '', source: 'upload' },
] as MediaItem[];
const clip = (id: string, mediaId: string, trackId: string, start: number, end: number, extra: Partial<TimelineClip> = {}) =>
  ({ id, mediaId, trackId, start, end, duration: end - start, speed: 1, effect: null, ...extra }) as TimelineClip;

// A fixture counted by hand: shots of 4, 2, 6 and 8 s on V1 with a 1 s black gap between the second and the third.
const clips = [
  clip('s1', 'm1', 'v1', 0, 4),
  clip('s2', 'm2', 'v1', 4, 6),
  clip('s3', 'm1', 'v1', 7, 13),
  clip('s4', 'm1', 'v1', 13, 21),
  clip('hidden', 'm1', 'v2', 0, 30),
  clip('off', 'm1', 'v1', 40, 50, { disabled: true }),
  clip('v', 'vo', 'a1', 0, 6),
  clip('mu', 'mu', 'a1', 2, 15),
];

test('shots, average, cuts per minute, gaps and sound match a hand count', () => {
  const p = measurePacing(clips, tracks, media)!;
  assert.equal(p.shotCount, 4);
  assert.equal(p.spanSeconds, 21);
  assert.equal(p.averageShotSeconds, 5);
  assert.equal(p.medianShotSeconds, 5);
  assert.deepEqual(p.shortest, { seconds: 2, name: 'Close' });
  assert.deepEqual(p.longest, { seconds: 8, name: 'Wide' });
  assert.equal(p.cuts, 3);
  assert.equal(p.cutsPerMinute, 8.6);
  assert.equal(p.shotsUnder2s, 0);
  assert.equal(p.shotsOver8s, 0);
  assert.deepEqual(p.blackGaps, { count: 1, seconds: 1 });
  // the voice plays 0 to 6 of the 0 to 21 picture: 6 / 21; the sound plays 0 to 15, so 6 s are silent
  assert.equal(p.speechShare, 0.286);
  assert.equal(p.silentSeconds, 6);
});

test('a muted track, a disabled clip and a text clip are not shots; no picture gives nothing', () => {
  assert.equal(measurePacing(clips.filter((c) => c.trackId !== 'v1'), tracks, media), null);
  assert.equal(measurePacing([], tracks, media), null);
  const withText = measurePacing([...clips, clip('t', 'm1', 'v1', 21, 25, { textConfig: { text: 'x' } as TimelineClip['textConfig'] })], tracks, media)!;
  assert.equal(withText.shotCount, 4);
});

test('clips that start together are one cut; a single shot has no cut', () => {
  const layered = measurePacing([clip('a', 'm1', 'v1', 0, 5), clip('b', 'm2', 'v1', 0, 5), clip('c', 'm1', 'v1', 5, 10)], tracks, media)!;
  assert.equal(layered.shotCount, 3);
  assert.equal(layered.cuts, 1);
  const one = measurePacing([clip('a', 'm1', 'v1', 2, 12)], tracks, media)!;
  assert.equal(one.cuts, 0);
  assert.equal(one.cutsPerMinute, 0);
  assert.equal(one.spanSeconds, 10);
  assert.equal(one.shotsOver8s, 1);
});

test('the lines read back the same numbers', () => {
  const lines = pacingLines(measurePacing(clips, tracks, media)!);
  assert.equal(lines[0], '4 shots in 21 s · average 5 s (middle 5 s) · 3 cuts, 8.6 per minute');
  assert.equal(lines[1], 'Shortest 2 s (Close) · longest 8 s (Wide)');
  assert.ok(lines.includes('1 stretch with no picture (1 s in all)'));
  assert.ok(lines.includes('Voices speak for 29% of the picture · 6 s with no sound clip'));
});

test('a clip made by a voice maker counts as a voice even without word times, as the music lowering treats it', () => {
  const items = [
    { id: 'm1', name: 'Wide', type: 'video', url: '', source: 'upload' },
    { id: 'vo2', name: 'Line', type: 'audio', url: '', source: 'generated', generatedBy: 'Voiceover' },
    { id: 'mu2', name: 'Theme', type: 'audio', url: '', source: 'generated', generatedBy: 'Lyria music' },
  ] as MediaItem[];
  const p = measurePacing([clip('s1', 'm1', 'v1', 0, 10), clip('v', 'vo2', 'a1', 0, 5), clip('m', 'mu2', 'a1', 0, 10)], tracks, items);
  assert.ok(p);
  assert.equal(p.speechShare, 0.5);
});
