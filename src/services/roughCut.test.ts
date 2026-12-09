import test from 'node:test';
import assert from 'node:assert/strict';
import { applyRoughCut, describeResult, planRoughCut, subtitleLines, timeSubtitles, timelineEnd, type RoughCutOptions, type RoughCutScene } from './roughCut.ts';

const media = (id: string, type: 'video' | 'audio', duration?: number): any => ({ id, name: `${id}.${type === 'video' ? 'mp4' : 'mp3'}`, type, url: `data:${id}`, source: 'generated', duration });
const ALL: RoughCutOptions = { clips: true, voice: true, subtitles: true, crossFade: 0.5, pause: 0.5 };

test('subtitle lines stay short and follow sentences', () => {
  const lines = subtitleLines('Long ago, on the banks of a sacred river, a young sage sat in silent meditation. The first light touched the water.');
  assert.ok(lines.every((line) => line.length <= 42), JSON.stringify(lines));
  assert.ok(lines.some((line) => line.endsWith('meditation.')));
  assert.equal(lines.join(' '), 'Long ago, on the banks of a sacred river, a young sage sat in silent meditation. The first light touched the water.');
  const timed = timeSubtitles(['aaaa', 'aaaaaaaa'], 10, 3);
  assert.deepEqual(timed.map((line) => [line.start, line.end]), [[10, 11], [11, 13]]);
});

test('scenes follow the narration; long clips are trimmed, short ones slowed', () => {
  const scenes: RoughCutScene[] = [
    { label: 'Scene 1', text: 'One.', video: media('v1', 'video', 8), voice: media('a1', 'audio', 4) },
    { label: 'Scene 2', text: 'Two.', video: media('v2', 'video', 4), voice: media('a2', 'audio', 5.5) },
    { label: 'Scene 3', text: 'Three.', video: media('v3', 'video', 6) },
  ];
  const plan = planRoughCut(scenes, ALL, 20);
  assert.deepEqual(plan.scenes.map((scene) => [scene.start, scene.length]), [[20, 4.5], [24.5, 6], [30.5, 6]]);
  assert.deepEqual(plan.scenes[0].video, { media: scenes[0].video, speed: 1, sourceOut: 4.5, timelineLength: 4.5 });
  assert.equal(plan.scenes[1].video!.speed, 0.667);
  assert.equal(plan.scenes[1].video!.timelineLength, 6);
  assert.equal(plan.scenes[2].voice, undefined);
  assert.equal(plan.end, 36.5);
  assert.deepEqual(plan.warnings, []);
});

test('a clip that cannot stretch far enough is repeated to cover the scene, and reported', () => {
  const plan = planRoughCut([{ label: 'Scene 1', text: 'x', video: media('v', 'video', 4), voice: media('a', 'audio', 12) }], ALL);
  assert.equal(plan.scenes[0].video!.speed, 0.5);
  assert.equal(plan.scenes[0].video!.timelineLength, 8);
  assert.match(plan.warnings[0], /only stretches to 8\.0 s.*plays 2 times/);
  assert.deepEqual(plan.scenes[0].video!.repeats, [{ offset: 8, length: 4.5, sourceOut: 2.25 }]);
  const ctx: any = { getState: () => ({ timelineTracks: [], timelineClips: [], mediaItems: [] }), actions: { addMediaItem() {}, setTimelineTracks() {}, setTimelineClips(clips: any[]) { (ctx.out = clips); } } };
  applyRoughCut(ctx, plan, { ...ALL, subtitles: false, voice: false }, () => media('t', 'video'));
  const pieces = ctx.out.filter((clip: any) => clip.mediaId === 'v');
  assert.deepEqual(pieces.map((clip: any) => [clip.start, clip.end]), [[0, 8], [8, 12.5]]);
});

test('missing pieces: scenes without clip or voice', () => {
  const plan = planRoughCut([
    { label: 'Scene 1', text: 'Only narration here.', voice: media('a', 'audio', 3) },
    { label: 'Scene 2', text: '' },
  ], ALL);
  assert.equal(plan.scenes.length, 1);
  assert.match(plan.warnings.join(' '), /Scene 1: no filmed clip yet/);
  assert.match(plan.warnings.join(' '), /Scene 2: nothing to place/);
  const noVoice = planRoughCut([{ label: 'S', text: 'x', video: media('v', 'video', 5), voice: media('a', 'audio', 3) }], { ...ALL, voice: false });
  assert.equal(noVoice.scenes[0].length, 5);
});

const context = (clips: any[] = [], tracks: any[] = [{ id: 'v1', type: 'video', name: 'V1', isLocked: false }, { id: 'a1', type: 'audio', name: 'A1', isLocked: false }]) => {
  const state: any = { timelineClips: clips, timelineTracks: tracks, mediaItems: [], playheadPosition: 0, extras: {} };
  const ctx: any = {
    getState: () => state,
    actions: {
      setTimelineClips: (next: any) => { state.timelineClips = next; },
      setTimelineTracks: (next: any) => { state.timelineTracks = next; },
      addMediaItem: (item: any) => { state.mediaItems = [...state.mediaItems, item]; },
    },
  };
  return { state, ctx };
};
const textMedia = (name: string, duration: number): any => ({ id: 'text-1', name, type: 'image', url: 'data:png', source: 'generated', duration });

test('applying places clips, narration, subtitles and a looped music bed after existing work', () => {
  const { state, ctx } = context([{ id: 'old', mediaId: 'm0', trackId: 'v1', start: 0, end: 10, duration: 10, speed: 1, effect: null }]);
  const scenes: RoughCutScene[] = [
    { label: 'Scene 1', text: 'Hello there. This is the first scene.', video: media('v1', 'video', 8), voice: media('a1', 'audio', 3.5) },
    { label: 'Scene 2', text: 'And the second.', video: media('v2', 'video', 8), voice: media('a2', 'audio', 2.5) },
  ];
  const options = { ...ALL, music: media('m', 'audio', 5) };
  const plan = planRoughCut(scenes, options, timelineEnd(state.timelineClips));
  const result = applyRoughCut(ctx, plan, options, textMedia);
  assert.equal(result.start, 10);
  assert.equal(result.end, 17);
  assert.deepEqual(result.placed, { video: 2, voice: 2, subtitles: 2, music: 2 });

  const byKind = (kind: string) => state.timelineClips.filter((clip: any) => clip.id.startsWith(`rough-${kind}`));
  const video = byKind('video');
  assert.equal(video[0].trackId, 'v1', 'the old V1 clip ends at 10, so V1 is free for the cut and is reused');
  assert.equal(video[0].start, 10);
  assert.equal(video[0].transitionOut.type, 'Cross Fade');
  assert.equal(video[1].transitionOut, undefined);
  assert.equal(byKind('voice')[0].trackId, 'a1');
  const subtitles = byKind('subtitle');
  assert.ok(subtitles.every((clip: any) => clip.textConfig.position === 'bottom-center'));
  assert.notEqual(subtitles[0].trackId, video[0].trackId);
  const music = byKind('music');
  assert.notEqual(music[0].trackId, 'a1');
  assert.deepEqual(music.map((clip: any) => [clip.start, clip.end]), [[10, 15], [15, 17]]);
  assert.ok(music.every((clip: any) => clip.volume === 0.25));
  assert.ok(state.mediaItems.some((item: any) => item.id === 'text-1'));
  assert.match(describeResult(result), /2 clips, 2 narration lines, 2 subtitles, a music bed \(7 s\)/);
});

test('measured lengths replace placeholder lengths; failures keep the recorded one', async () => {
  const { withMeasuredDurations } = await import('./roughCut.ts');
  const scenes: RoughCutScene[] = [
    { label: 'A', text: '', video: media('v4', 'video', 5) },
    { label: 'B', text: '', video: media('v6', 'video', 5), voice: media('bad', 'audio', 3) },
  ];
  const lengths: Record<string, number> = { 'data:v4': 4, 'data:v6': 6.02 };
  const out = await withMeasuredDurations(scenes, async (url) => { if (!(url in lengths)) throw new Error('no'); return lengths[url]; });
  assert.equal(out[0].video!.duration, 4);
  assert.equal(out[1].video!.duration, 6.02);
  assert.equal(out[1].voice!.duration, 3);
});

test('subtitles follow the narration when it has word times, and fall back to text length when it has none', () => {
  const timedVoice = { ...media('a1', 'audio', 5), wordTimings: [
    { text: 'Hello', start: 0.1, end: 0.5 }, { text: 'there', start: 0.5, end: 0.9 },
    { text: 'This', start: 2.0, end: 2.3 }, { text: 'is', start: 2.3, end: 2.5 }, { text: 'timed', start: 2.5, end: 3.2 },
  ], wordTimingSource: 'edge' };
  const text = 'Hello there. This is timed.';
  const plan = planRoughCut([
    { label: 'Scene 1', text, video: media('v1', 'video', 8), voice: timedVoice },
    { label: 'Scene 2', text, video: media('v2', 'video', 8), voice: media('a2', 'audio', 5) },
  ], ALL, 10);
  // Scene 1 starts at 10 s: its cues sit where the words were spoken, not spread evenly over the 5 s.
  assert.equal(plan.scenes[0].subtitleTiming, 'voice');
  assert.deepEqual(plan.scenes[0].subtitles, [
    { start: 10.1, end: 10.9, text: 'Hello there.' },
    { start: 12, end: 13.2, text: 'This is timed.' },
  ]);
  // Scene 2 has no word times: the old behaviour, by text length.
  assert.equal(plan.scenes[1].subtitleTiming, 'text');
  assert.equal(plan.scenes[1].subtitles[0].start, 15.5);
});

test('narration without a known length does not use word times for subtitles', () => {
  const plan = planRoughCut([{ label: 'Scene 1', text: 'Hello there.', video: media('v', 'video', 6), voice: { ...media('a', 'audio'), wordTimings: [{ text: 'Hello', start: 0, end: 0.4 }] } }], ALL);
  assert.equal(plan.scenes[0].subtitleTiming, 'text');
});

test('a music bed that dips: quiet while the narrator speaks, back up between the lines, and the same level when it is not asked for', () => {
  const scenes: RoughCutScene[] = [
    { label: 'Scene 1', text: 'Hello there.', video: media('v1', 'video', 8), voice: media('a1', 'audio', 3.5) },
    { label: 'Scene 2', text: 'And the second.', video: media('v2', 'video', 8), voice: media('a2', 'audio', 2.5) },
  ];
  const run = (extra: Partial<RoughCutOptions>) => {
    const { state, ctx } = context([]);
    const options = { ...ALL, music: media('m', 'audio', 5), ...extra };
    const plan = planRoughCut(scenes, options, 0);
    const result = applyRoughCut(ctx, plan, options, textMedia);
    return { result, music: state.timelineClips.filter((clip: any) => clip.id.startsWith('rough-music')) };
  };

  const dipped = run({ duckMusic: true });
  assert.equal(dipped.result.musicDucked, true);
  assert.match(describeResult(dipped.result), /a music bed that dips under the narration/);
  assert.ok(dipped.music.every((clip: any) => clip.volume === 0.5), 'the level between the lines is 0.5 when the music dips');
  const first = dipped.music[0];
  const frames = first.keyframes as Array<{ time: number; value: number; property: string }>;
  assert.ok(frames.length >= 3 && frames.every((frame) => frame.property === 'volume'));
  assert.ok(frames[0].value < 0.5 / 2, 'the bed starts under the narrator: the first line begins at the start of the cut');
  assert.ok(frames.some((frame) => frame.time > 3.5 && frame.value === 0.5), 'it comes back up after the first line, before the second begins');
  assert.ok(frames.every((frame, index) => index === 0 || frame.time >= frames[index - 1].time), 'keyframe times only go forward');
  assert.ok(frames.every((frame) => frame.time <= first.duration), 'and stay inside the piece');

  const steady = run({});
  assert.equal(steady.result.musicDucked, undefined);
  assert.ok(steady.music.every((clip: any) => clip.volume === 0.25 && !clip.keyframes), 'without the option the bed is the steady 0.25 it always was');
  assert.doesNotMatch(describeResult(steady.result), /dips/);

  const chosen = run({ duckMusic: true, musicVolume: 0.3 });
  assert.ok(chosen.music.every((clip: any) => clip.volume === 0.3), 'a level given is used');

  const noVoice = run({ duckMusic: true, voice: false });
  assert.equal(noVoice.result.musicDucked, undefined, 'with no narration placed there is nothing to dip for');
  assert.ok(noVoice.music.every((clip: any) => !clip.keyframes));
});
