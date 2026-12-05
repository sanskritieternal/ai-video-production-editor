import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEdl, secondsToTimecode } from './edlExport.ts';
import { buildSrt, buildVtt, cuesFromTimeline } from './subtitleExport.ts';
import type { MediaItem, TimelineClip, TimelineTrack } from '../types.ts';

const media = (id: string, name: string, type: 'video' | 'audio' = 'video'): MediaItem => ({ id, name, type, url: '' }) as MediaItem;
const clip = (id: string, mediaId: string, trackId: string, start: number, end: number, extra: Partial<TimelineClip> = {}): TimelineClip =>
  ({ id, mediaId, trackId, start, end, duration: end - start, speed: 1, sourceIn: 0, sourceOut: end - start, effect: null, ...extra }) as TimelineClip;
const tracks: TimelineTrack[] = [{ id: 'v1', type: 'video', name: 'V1' }, { id: 'v2', type: 'video', name: 'V2' }, { id: 'a1', type: 'audio', name: 'A1' }] as TimelineTrack[];

test('timecode is non-drop-frame, with an optional record offset', () => {
  assert.equal(secondsToTimecode(0, 24), '00:00:00:00');
  assert.equal(secondsToTimecode(1.5, 24), '00:00:01:12');
  assert.equal(secondsToTimecode(3661, 25), '01:01:01:00');
  assert.equal(secondsToTimecode(0, 24, 3600), '01:00:00:00');
  assert.equal(secondsToTimecode(-5, 24), '00:00:00:00');
});

test('an EDL lists the cuts of the first video track with source and record timecodes', () => {
  const { text, events, skipped } = buildEdl({
    title: 'My Film', fps: 24, mediaItems: [media('m1', 'harbor shot.mp4'), media('m2', 'boat.mp4')], timelineTracks: tracks,
    timelineClips: [clip('c2', 'm2', 'v1', 2, 5, { sourceIn: 10 }), clip('c1', 'm1', 'v1', 0, 2)],
  });
  assert.equal(events, 2);
  assert.match(text, /^TITLE: My Film\nFCM: NON-DROP FRAME\n/);
  const eventLines = text.split('\n').filter((l) => /^\d{3} /.test(l));
  assert.equal(eventLines.length, 2);
  assert.match(eventLines[0], /^001 {2}HARBORSH V {5}C {8}00:00:00:00 00:00:02:00 01:00:00:00 01:00:02:00$/);
  assert.match(eventLines[1], /^002 {2}BOAT {5}V {5}C {8}00:00:10:00 00:00:13:00 01:00:02:00 01:00:05:00$/);
  assert.match(text, /\* FROM CLIP NAME: harbor shot\.mp4/);
  assert.deepEqual(skipped, []);
});

test('a speed change adds an M2 line and lengthens the source range; disabled, muted and title clips are left out', () => {
  const { text, events } = buildEdl({
    fps: 25, mediaItems: [media('m1', 'a.mp4')], timelineTracks: [{ id: 'v1', type: 'video', name: 'V1' }, { id: 'v9', type: 'video', name: 'V9', isMuted: true }] as TimelineTrack[],
    timelineClips: [clip('c1', 'm1', 'v1', 0, 2, { speed: 2 }), clip('off', 'm1', 'v1', 3, 4, { disabled: true }), clip('mut', 'm1', 'v9', 0, 1), clip('t', 'm1', 'v1', 5, 6, { textConfig: { content: 'x' } as never })],
  });
  assert.equal(events, 1);
  assert.match(text, /00:00:00:00 00:00:04:00 01:00:00:00 01:00:02:00/, 'two seconds on the timeline at double speed read four seconds of source');
  assert.match(text, /M2 {3}A {8}050\.0 {16}00:00:00:00/);
});

test('what an EDL cannot hold is reported: other tracks, titles, transitions', () => {
  const { skipped, events } = buildEdl({
    fps: 24, mediaItems: [media('m1', 'a.mp4'), media('m2', 'b.mp4'), media('s', 'song.wav', 'audio')], timelineTracks: tracks,
    timelineClips: [clip('a', 'm1', 'v1', 0, 2, { transitionOut: { type: 'CROSS_FADE', duration: 0.5 } as never }), clip('b', 'm2', 'v2', 0, 2), clip('t', 'm1', 'v1', 3, 4, { textConfig: { content: 'Title' } as never }), clip('s', 's', 'a1', 0, 2)],
  });
  assert.equal(events, 2, 'one video event and one audio event');
  assert.ok(skipped.some((s) => /1 more video track/.test(s)));
  assert.ok(skipped.some((s) => /titles/.test(s)));
  assert.ok(skipped.some((s) => /transitions/.test(s)));
});

test('SRT and VTT cues come from titles and subtitles in time order, without disabled clips', () => {
  const clips = [
    clip('b', 'm', 'v1', 4, 6, { textConfig: { content: 'Second line' } as never }),
    clip('a', 'm', 'v1', 1.5, 3.25, { textConfig: { content: 'First\nline' } as never }),
    clip('off', 'm', 'v1', 7, 8, { textConfig: { content: 'hidden' } as never, disabled: true }),
    clip('empty', 'm', 'v1', 9, 10, { textConfig: { content: '   ' } as never }),
    clip('video', 'm', 'v1', 0, 10),
  ];
  const cues = cuesFromTimeline(clips);
  assert.deepEqual(cues.map((c) => c.text), ['First\nline', 'Second line']);
  assert.equal(buildSrt(cues), '1\n00:00:01,500 --> 00:00:03,250\nFirst\nline\n\n2\n00:00:04,000 --> 00:00:06,000\nSecond line\n');
  assert.equal(buildVtt(cues), 'WEBVTT\n\n00:00:01.500 --> 00:00:03.250\nFirst\nline\n\n00:00:04.000 --> 00:00:06.000\nSecond line\n');
});

test('text that would break a cue is made safe, and hours roll over correctly', () => {
  const cues = [{ start: 3661.5, end: 3662, text: 'a\n\n\nb --> c' }];
  assert.equal(buildSrt(cues), '1\n01:01:01,500 --> 01:01:02,000\na\nb → c\n');
  assert.equal(buildSrt([]), '');
  assert.equal(buildVtt([]), 'WEBVTT\n\n');
});

test('a 29.97 list is counted at the real rate and can be written as drop-frame', async () => {
  const { buildEdl, secondsToTimecode } = await import('./edlExport.ts');
  // 60 real seconds at 29.97 is 1798.2 frames: non-drop counts it as 00:00:59:28, drop-frame as 00:01:00;00 is frame 1800 so one second short
  assert.equal(secondsToTimecode(60, 29.97), '00:00:59:28');
  assert.equal(secondsToTimecode(1800 / (30000 / 1001), 29.97, 0, true), '00:01:00;02');
  assert.equal(secondsToTimecode(1, 25), '00:00:01:00');
  assert.equal(secondsToTimecode(1, 12), '00:00:01:00');
  const media = [{ id: 'm', name: 'A.mp4', type: 'video' as const, url: '', source: 'upload' as const }];
  const clips = [{ id: 'c', mediaId: 'm', trackId: 'v', start: 0, end: 2, duration: 2, speed: 1, effect: null, sourceIn: 0, sourceOut: 2 }];
  const tracks = [{ id: 'v', name: 'V1', type: 'video' as const, isLocked: false, isMuted: false }];
  assert.match(buildEdl({ fps: 29.97, dropFrame: true, mediaItems: media, timelineClips: clips as never, timelineTracks: tracks }).text, /FCM: DROP FRAME/);
  assert.match(buildEdl({ fps: 29.97, mediaItems: media, timelineClips: clips as never, timelineTracks: tracks }).text, /NON-DROP FRAME/);
  assert.match(buildEdl({ fps: 25, dropFrame: true, mediaItems: media, timelineClips: clips as never, timelineTracks: tracks }).text, /NON-DROP FRAME/);
});
