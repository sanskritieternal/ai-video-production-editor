import test from 'node:test';
import assert from 'node:assert/strict';

import { applyPlannedTransitions, clipForShot, placeSounds, shotSpans } from './cueTimeline.ts';

const makeCtx = () => {
  const state: any = {
    mediaItems: [
      { id: 'm1', type: 'video', name: 'shot_01_video.mp4', url: 'file:///p/media/videos/storyboards/shot_01_video.mp4', duration: 8 },
      { id: 'm2', type: 'video', name: 'shot_02_video.mp4', url: 'file:///p/media/videos/storyboards/shot_02_video.mp4', duration: 8 },
    ],
    timelineTracks: [{ id: 'v1', type: 'video', name: 'V1', isLocked: false }, { id: 'a1', type: 'audio', name: 'A1', isLocked: false }],
    timelineClips: [
      { id: 'c1', mediaId: 'm1', trackId: 'v1', start: 0, end: 8, duration: 8, speed: 1, effect: null },
      { id: 'c2', mediaId: 'm2', trackId: 'v1', start: 8, end: 16, duration: 8, speed: 1, effect: null },
    ],
    projectPath: null, playheadPosition: 0, selectedClipId: null, activeWorkspace: 'PROJECTS', extras: {},
  };
  const ctx: any = {
    getState: () => state,
    actions: {
      setTimelineClips: (clips: any) => { state.timelineClips = clips; },
      setTimelineTracks: (tracks: any) => { state.timelineTracks = tracks; },
      addMediaItem: (item: any) => { state.mediaItems = [...state.mediaItems, item]; },
    },
  };
  return { state, ctx };
};
const shots = [{ shot: 1, videoUrl: 'file:///p/media/videos/storyboards/shot_01_video.mp4' }, { shot: 2, videoUrl: 'https://cdn/x/shot_02_video.mp4?sig=1' }, { shot: 3 }];

test('a shot is found on the timeline by its video file', () => {
  const { state } = makeCtx();
  assert.equal(clipForShot(state, shots[0])?.id, 'c1');
  assert.equal(clipForShot(state, shots[1])?.id, 'c2');
  assert.equal(clipForShot(state, shots[2]), undefined);
  const spans = shotSpans(state, shots);
  assert.deepEqual([...spans.entries()], [[1, { start: 0, end: 8 }], [2, { start: 8, end: 16 }]]);
});

test('after a save and reopen the clip is found by the name of its media item', () => {
  const { state } = makeCtx();
  state.mediaItems = state.mediaItems.map((item: any, index: number) => ({ ...item, url: `file:///p/media/imported/${index}-copy.mp4`, name: `Shot ${index + 1}: 00${index + 1} / S01-0${index + 1} | planned 8s` }));
  const shots = [{ shot: 1, videoUrl: 'file:///p/media/videos/storyboards/shot_01_video.mp4' }, { shot: 2, videoUrl: 'file:///p/media/videos/storyboards/shot_02_video.mp4' }, { shot: 10, videoUrl: 'file:///p/media/videos/storyboards/shot_10_video.mp4' }];
  assert.equal(clipForShot(state, shots[0])?.id, 'c1');
  assert.equal(clipForShot(state, shots[1])?.id, 'c2');
  assert.equal(clipForShot(state, shots[2]), undefined, 'Shot 10 must not match Shot 1');
});

test('sounds go on a free audio track, and a new track is added when none is free', () => {
  const { state, ctx } = makeCtx();
  const music = { id: 'mu', type: 'audio', name: 'music', url: 'x', duration: 16 };
  const sfx = { id: 'sf', type: 'audio', name: 'sfx', url: 'y', duration: 6 };
  const result = placeSounds(ctx, [{ media: music as any, start: 0, kind: 'music' }, { media: sfx as any, start: 2, kind: 'sfx' }]);
  assert.deepEqual(result, { placed: 2, tracksAdded: 1 });
  const audioClips = state.timelineClips.filter((clip: any) => clip.id.startsWith('cue-'));
  assert.equal(audioClips.length, 2);
  assert.equal(audioClips[0].trackId, 'a1');
  assert.notEqual(audioClips[1].trackId, 'a1');
  assert.equal(audioClips[0].volume, 0.3);
  assert.equal(audioClips[1].volume, 0.6);
  assert.equal(state.timelineTracks.filter((track: any) => track.type === 'audio').length, 2);
  assert.ok(state.mediaItems.some((item: any) => item.id === 'mu'));
});

test('a locked audio track is not used', () => {
  const { state, ctx } = makeCtx();
  state.timelineTracks = state.timelineTracks.map((track: any) => (track.id === 'a1' ? { ...track, isLocked: true } : track));
  const result = placeSounds(ctx, [{ media: { id: 'mu', type: 'audio', name: 'm', url: 'x', duration: 4 } as any, start: 0, kind: 'music' }]);
  assert.equal(result.tracksAdded, 1);
});

test('planned transitions are set on the clip of each shot and shots without a clip are reported', () => {
  const { state, ctx } = makeCtx();
  const result = applyPlannedTransitions(ctx, shots, [
    { shot: 1, type: 'Cross Fade', duration: 1 },
    { shot: 3, type: 'Cross Fade', duration: 1 },
  ]);
  assert.deepEqual(result, { applied: 1, noClip: [3] });
  assert.deepEqual(state.timelineClips.find((clip: any) => clip.id === 'c1').transitionOut, { type: 'Cross Fade', duration: 1 });
  assert.equal(state.timelineClips.find((clip: any) => clip.id === 'c2').transitionOut, undefined);
});

test('text cards become text clips held for the whole shot, above the picture', async () => {
  const { placeTextCards } = await import('./cueTimeline.ts');
  const { state, ctx } = makeCtx();
  const result = placeTextCards(
    ctx,
    [{ text: 'Living in Rhythm', start: 0, duration: 8, style: { font: 'Georgia', size: 96, color: '#F6EEDD' } }],
    (name, duration) => ({ id: `t-${name}`, type: 'image', name, url: 'data:image/png;base64,AA', duration, source: 'generated' }) as any,
  );
  assert.deepEqual(result, { placed: 1, tracksAdded: 1 }, 'V1 is busy with the clip, so a new video track is added');
  const card = state.timelineClips.find((clip: any) => clip.id.startsWith('card-'));
  assert.equal(card.textConfig.content, 'Living in Rhythm');
  assert.equal(card.end - card.start, 8);
  assert.equal(state.timelineTracks.filter((track: any) => track.type === 'video').length, 2);
});

test('clips are appended in order after what is on the track', async () => {
  const { appendClipsInOrder } = await import('./cueTimeline.ts');
  const { state, ctx } = makeCtx();
  const items: any[] = [
    { id: 'n1', type: 'video', name: 'a.mp4', url: 'data:a', duration: 8 },
    { id: 'n2', type: 'video', name: 'b.mp4', url: 'data:b' },
  ];
  const result = appendClipsInOrder(ctx, items, 6);
  assert.deepEqual(result, { placed: 2, start: 16, end: 30 });
  const added = state.timelineClips.slice(-2);
  assert.deepEqual(added.map((clip: any) => [clip.mediaId, clip.trackId, clip.start, clip.end]), [['n1', 'v1', 16, 24], ['n2', 'v1', 24, 30]]);
  assert.ok(state.mediaItems.some((item: any) => item.id === 'n2'));
  const voice = appendClipsInOrder(ctx, [{ id: 'v', type: 'audio', name: 'v.mp3', url: 'data:v', duration: 3 } as any]);
  assert.equal(voice.start, 0);
  assert.equal(state.timelineClips.at(-1).trackId, 'a1');
});
