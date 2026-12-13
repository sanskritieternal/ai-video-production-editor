/**
 * APP-794: frame-accurate editing outside 24 fps. The same frame must be the same time and the same label in the typed timecode field,
 * the MCP timeline tools, the one-frame trim, the markers and the exported edit points, at 24, 25, 30, 23.976, 29.97 DF and 59.94 DF,
 * on the first frames, at minute one and at minute ten. Extends the checks under APP-327 (the frame-rate model).
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import '../mcp/modules/timelineTools.ts';
import '../mcp/modules/cutTools.ts';
import { createMcpHarness, createTestContext } from '../mcp/mcpHarness.ts';
import { parseTimecodeInput } from '../workspaces/edit-pro/timecodeInput.ts';
import { formatTimecode, setActiveFrameRate, parseTimecode } from './timecode.ts';
import { getFrameRate } from './frameRate.ts';
import { buildEdl } from './edlExport.ts';
import type { MediaItem, TimelineClip } from '../types.ts';

const CASES = [
  { label: '24', id: '24', drop: false },
  { label: '25', id: '25', drop: false },
  { label: '30', id: '30', drop: false },
  { label: '23.976', id: '23.976', drop: false },
  { label: '29.97 DF', id: '29.97', drop: true },
  { label: '59.94 DF', id: '59.94', drop: true },
] as const;

/** Frames worth checking: the start, one frame, about half a second, one frame past minute one, one frame past minute ten. */
const framesFor = (id: string): number[] => {
  const rate = getFrameRate(id);
  return [0, 1, Math.round(rate.fps / 2), Math.round(rate.fps * 60) + 1, Math.round(rate.fps * 600) + 1];
};
const near = (actual: number, expected: number, message?: string) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message ?? ''} expected ${expected}, got ${actual}`);

test.afterEach(() => setActiveFrameRate('24', false));

test('the typed timecode field counts in the project rate: half a second at 30 fps is frame 15, +12 is 0.4 s', () => {
  setActiveFrameRate('30', false);
  near(parseTimecodeInput('00:00:00:15', undefined) as number, 0.5);
  near(parseTimecodeInput('+12', undefined, 0) as number, 0.4);
  assert.equal(formatTimecode(0.5), '00:00:00:15');
  setActiveFrameRate('25', false);
  near(parseTimecodeInput('+12', undefined, 0) as number, 0.48);
});

test('every rate: what the field shows is what typing it back means, and +1 / -1 move by exactly one integer frame', () => {
  for (const { label, id, drop } of CASES) {
    setActiveFrameRate(id, drop);
    const fps = getFrameRate(id).fps;
    for (const frame of framesFor(id)) {
      const seconds = frame / fps;
      const label2 = `${label} frame ${frame}`;
      const shown = formatTimecode(seconds);
      assert.equal(shown.includes(';'), drop, `${label2}: ${shown}`);
      near(parseTimecodeInput(shown, undefined) as number, seconds, `${label2} typed back`);
      near(parseTimecodeInput('+1', undefined, seconds) as number, (frame + 1) / fps, `${label2} +1`);
      if (frame > 0) near(parseTimecodeInput('-1', undefined, seconds) as number, (frame - 1) / fps, `${label2} -1`);
      near(parseTimecodeInput('+12', undefined, seconds) as number, (frame + 12) / fps, `${label2} +12`);
    }
  }
});

test('the parser does not round a fractional rate and does not take a semicolon as a generic separator', () => {
  setActiveFrameRate('29.97', false);
  // 30 typed frames at 29.97 is 30 real frames (1.001 s), not 1 s
  near(parseTimecodeInput('+30', undefined, 0) as number, 30 / getFrameRate('29.97').fps);
  // a non-drop project has no drop-frame marker
  assert.equal(parseTimecodeInput('00:01:00;02', undefined), null);
  setActiveFrameRate('29.97', true);
  // drop-frame: minute one starts at label ;02 and that is frame 1800
  near(parseTimecodeInput('00:01:00;02', undefined) as number, 1800 / getFrameRate('29.97').fps);
  // the semicolon belongs only before the frames
  assert.equal(parseTimecodeInput('00;01;00;02', undefined), null);
  // the old explicit-rate call still works for callers that count at a whole rate
  near(parseTimecodeInput('00:00:05:12', 24) as number, 5.5);
});

test('the shared parseTimecode helper follows the project rate too', () => {
  setActiveFrameRate('29.97', true);
  near(parseTimecode('00:10:00;00') as number, 17982 / getFrameRate('29.97').fps);
});

const media = (id: string, duration: number): MediaItem => ({ id, name: `${id}.mp4`, type: 'video', url: `blob:${id}`, source: 'upload', duration });
const clip = (id: string, mediaId: string, start: number, end: number, extra: Partial<TimelineClip> = {}): TimelineClip => ({
  id, mediaId, trackId: 'v1', start, end, duration: end - start, speed: 1, sourceIn: 0, sourceOut: end - start, effect: null, ...extra,
});

test('MCP timeline tools read the project rate on every call: typed seek, relative seek and markers, and a change of rate without reopening', async () => {
  const { ctx, state } = createTestContext({
    mediaItems: [media('ma', 4000)],
    timelineClips: [clip('a', 'ma', 0, 3000)],
    extras: { timelineFrameRate: '30', timelineDropFrame: false },
  });
  const mcp = await createMcpHarness(ctx);
  try {
    assert.equal((await mcp.call('timeline_marker_list')).fps, 30);
    near((await mcp.call('timeline_set_playhead', { time: '00:00:00:15' })).playhead as number, 0.5);
    near((await mcp.call('timeline_set_playhead', { time: '+12' })).playhead as number, 0.9);

    // the project changes rate while the editor stays open
    state.extras = { ...state.extras, timelineFrameRate: '25', timelineDropFrame: false };
    assert.equal((await mcp.call('timeline_marker_list')).fps, 25);
    near((await mcp.call('timeline_set_playhead', { time: '00:00:00:12' })).playhead as number, 0.48);
    near((await mcp.call('timeline_set_playhead', { time: '0' })).playhead as number, 0);

    for (const { label, id, drop } of CASES) {
      state.extras = { ...state.extras, timelineFrameRate: id, timelineDropFrame: drop, markers: [] };
      const fps = getFrameRate(id).fps;
      assert.equal((await mcp.call('timeline_marker_list')).fps, fps, `${label} rate reported`);
      for (const frame of framesFor(id)) {
        setActiveFrameRate(id, drop);
        const typed = formatTimecode(frame / fps);
        const added = await mcp.call('timeline_marker_add', { time: typed, name: `${label}-${frame}` });
        near((added.marker as { time: number }).time, frame / fps, `${label} marker ${typed}`);
        const moved = await mcp.call('timeline_set_playhead', { time: typed });
        near(moved.playhead as number, frame / fps, `${label} seek ${typed}`);
        const stepped = await mcp.call('timeline_set_playhead', { time: '+1' });
        near(stepped.playhead as number, (frame + 1) / fps, `${label} +1 from ${typed}`);
      }
    }
  } finally {
    mcp.dispose();
  }
});

test('a one-frame trim moves an edge by exactly one frame of the project rate, early and late in the timeline', async () => {
  for (const { label, id, drop } of CASES) {
    const fps = getFrameRate(id).fps;
    for (const frame of framesFor(id)) {
      const end = Math.max(frame, 30) / fps;
      const { ctx, state } = createTestContext({
        mediaItems: [media('ma', 4000), media('mb', 4000)],
        timelineClips: [clip('a', 'ma', 0, end), clip('b', 'mb', end + 5, end + 9)],
        extras: { timelineFrameRate: id, timelineDropFrame: drop },
      });
      const mcp = await createMcpHarness(ctx);
      try {
        const out = await mcp.call('cut_trim', { mode: 'trim', clipId: 'a', edge: 'out', frames: 1 });
        assert.equal(out.appliedFrames, 1, `${label} at ${frame}`);
        near(state.timelineClips.find((entry) => entry.id === 'a')!.end - end, 1 / fps, `${label} at ${frame}: one frame, not 1/24`);
        const back = await mcp.call('cut_trim', { mode: 'trim', clipId: 'a', edge: 'out', frames: -1 });
        assert.equal(back.appliedFrames, -1);
        near(state.timelineClips.find((entry) => entry.id === 'a')!.end, end, `${label} back at ${frame}`);
      } finally {
        mcp.dispose();
      }
    }
  }
});

test('exported edit points use the same timecode as the field: EDL source and record labels match the project clock', () => {
  const tracks = [{ id: 'v1', name: 'V1', type: 'video' as const, isLocked: false, isMuted: false }];
  for (const { label, id, drop } of CASES) {
    setActiveFrameRate(id, drop);
    const rate = getFrameRate(id);
    for (const frame of framesFor(id)) {
      const seconds = frame / rate.fps;
      const clips = [clip('c', 'm', 0, 2, { sourceIn: seconds, sourceOut: seconds + 2 })];
      const text = buildEdl({ fps: rate.fps, dropFrame: drop, mediaItems: [media('m', 4000)], timelineClips: clips, timelineTracks: tracks }).text;
      const event = text.split('\n').find((line) => /^001 /.test(line)) as string;
      const codes = event.match(/\d\d:\d\d:\d\d[:;]\d\d/g) as string[];
      assert.equal(codes[0], formatTimecode(seconds), `${label} source in at frame ${frame}`);
      assert.equal(codes[1], formatTimecode(seconds + 2), `${label} source out at frame ${frame}`);
      assert.equal(codes[2], formatTimecode(3600), `${label} record in starts at one hour`);
      assert.equal(text.includes('FCM: DROP FRAME'), drop, label);
    }
  }
});
