import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSoundtrackFromCues, costLine, describeCost, isAlreadyBuilt, soundItemName, soundShotsFor } from './cueBuild.ts';
import { answerMusicChoices, getMusicChoiceQuestions } from './musicChoice.ts';
import { normalizeProjectMusicSources, setProjectMusicSources } from './musicSource.ts';
import { planSoundItems } from './cuePlan.ts';

const makeCtx = () => {
  const state: any = {
    mediaItems: [1, 2, 3].map((n) => ({ id: `m${n}`, type: 'video', name: `shot_0${n}_video.mp4`, url: `file:///p/shot_0${n}_video.mp4`, duration: 4 })),
    timelineTracks: [{ id: 'v1', type: 'video', name: 'V1', isLocked: false }, { id: 'a1', type: 'audio', name: 'A1', isLocked: false }],
    timelineClips: [1, 2, 3].map((n) => ({ id: `c${n}`, mediaId: `m${n}`, trackId: 'v1', start: (n - 1) * 4, end: n * 4, duration: 4, speed: 1, effect: null })),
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
const shotList = (over: Record<string, unknown> = {}): any[] => [
  { shot: 1, videoUrl: 'file:///p/shot_01_video.mp4', musicCue: 'soft piano', sfxCue: 'birds', plannedTransition: 'cross fade, 1 s', filmedNoMusic: true, ...over },
  { shot: 2, videoUrl: 'file:///p/shot_02_video.mp4', musicCue: 'soft piano', sfxCue: 'steps', plannedTransition: 'fade to black', filmedNoMusic: true, ...over },
  { shot: 3, videoUrl: 'file:///p/shot_03_video.mp4', musicCue: '', sfxCue: 'wind', filmedNoMusic: true, ...over },
];
const fakeSound = (calls: string[]) => async (prompt: string, kind: 'music' | 'sfx', seconds: number) => {
  calls.push(`${kind}:${prompt}:${seconds}`);
  return { id: `gen-${calls.length}`, name: 'x', type: 'audio' as const, url: `blob:${calls.length}`, duration: seconds, source: 'generated' as const };
};

test('the automatic run uses only shots set to Build from my cues; the button skips only those set to No music', () => {
  const sources = normalizeProjectMusicSources('model', undefined);
  const shots = shotList().map((shot, index) => (index === 0 ? { ...shot, musicSource: 'cues' } : index === 1 ? { ...shot, musicSource: 'none' } : shot));
  assert.deepEqual(soundShotsFor(shots, sources, 'auto').map((shot) => [shot.shot, shot.musicCue, shot.sfxCue]), [[1, 'soft piano', 'birds'], [2, '', ''], [3, '', '']]);
  assert.deepEqual(soundShotsFor(shots, sources, 'manual').map((shot) => [shot.shot, shot.musicCue, shot.sfxCue]), [[1, 'soft piano', 'birds'], [2, '', ''], [3, '', 'wind']]);
});

test('a piece is named by its kind and shots, and counted for the cost line', () => {
  assert.equal(soundItemName({ kind: 'music', shots: [1, 2] }), 'Music · shots 1, 2');
  assert.equal(soundItemName({ kind: 'sfx', shots: [3] }), 'SFX · shot 3');
  assert.equal(describeCost(costLine([{ kind: 'music' }, { kind: 'sfx' }, { kind: 'sfx' }])), '1 music piece and 2 sound effects');
});

test('the automatic run makes the pieces, places them, sets the transitions, and a second run makes nothing new', async () => {
  setProjectMusicSources('cues', undefined);
  const { state, ctx } = makeCtx();
  const calls: string[] = [];
  const first = await buildSoundtrackFromCues({ shots: shotList(), context: ctx, mode: 'auto', cancel: { current: false }, makeSound: fakeSound(calls) });
  assert.equal(first.status, 'built');
  assert.deepEqual(calls, ['music:soft piano:8', 'sfx:birds:4', 'sfx:steps:4', 'sfx:wind:4']);
  assert.equal(first.placed, 4);
  assert.equal(first.transitions, 2);
  const names = state.mediaItems.filter((item: any) => item.type === 'audio').map((item: any) => item.name);
  assert.deepEqual(names, ['Music · shots 1, 2', 'SFX · shot 1', 'SFX · shot 2', 'SFX · shot 3']);
  assert.ok(state.timelineClips.some((clip: any) => clip.transitionOut), 'a transition is set');
  const again = await buildSoundtrackFromCues({ shots: shotList(), context: ctx, mode: 'auto', cancel: { current: false }, makeSound: fakeSound(calls) });
  assert.equal(again.status, 'nothing');
  assert.equal(calls.length, 4, 'nothing was made the second time');
  const plan = planSoundItems(shotList(), new Map([[1, { start: 0, end: 4 }], [2, { start: 4, end: 8 }], [3, { start: 8, end: 12 }]]));
  assert.ok(plan.items.every((item) => isAlreadyBuilt(state, item)));
  setProjectMusicSources(undefined, undefined);
});

test('the transitions do not wipe the pieces when the Timeline state lands a moment late (as React state does)', async () => {
  setProjectMusicSources('cues', undefined);
  const { state } = makeCtx();
  // Changes show up in getState() only after a short delay, like a React state update.
  const lagged: any = { ...state };
  const lateCtx: any = {
    getState: () => lagged,
    actions: {
      setTimelineClips: (clips: any) => { setTimeout(() => { lagged.timelineClips = clips; }, 20); },
      setTimelineTracks: (tracks: any) => { setTimeout(() => { lagged.timelineTracks = tracks; }, 20); },
      addMediaItem: (item: any) => { setTimeout(() => { lagged.mediaItems = [...lagged.mediaItems, item]; }, 20); },
    },
  };
  const calls: string[] = [];
  const run = await buildSoundtrackFromCues({ shots: shotList(), context: lateCtx, mode: 'auto', cancel: { current: false }, makeSound: fakeSound(calls) });
  assert.equal(run.status, 'built');
  await new Promise((resolve) => setTimeout(resolve, 200));
  const audioClips = lagged.timelineClips.filter((clip: any) => String(clip.id).startsWith('cue-'));
  assert.equal(audioClips.length, 4, 'the four pieces are still on the Timeline after the transitions were set');
  assert.ok(lagged.timelineClips.some((clip: any) => clip.transitionOut), 'and the transitions are set');
  setProjectMusicSources(undefined, undefined);
});

test('a film set to the model\'s own music builds nothing by itself', async () => {
  setProjectMusicSources('model', undefined);
  const { ctx } = makeCtx();
  const calls: string[] = [];
  const run = await buildSoundtrackFromCues({ shots: shotList(), context: ctx, mode: 'auto', cancel: { current: false }, makeSound: fakeSound(calls) });
  assert.equal(run.status, 'nothing');
  assert.deepEqual(calls, []);
});

test('no clip on the Timeline: nothing is made', async () => {
  setProjectMusicSources('cues', undefined);
  const { state, ctx } = makeCtx();
  state.timelineClips = [];
  const calls: string[] = [];
  const run = await buildSoundtrackFromCues({ shots: shotList(), context: ctx, mode: 'auto', cancel: { current: false }, makeSound: fakeSound(calls) });
  assert.equal(run.status, 'no-clips');
  assert.deepEqual(calls, []);
  setProjectMusicSources(undefined, undefined);
});

test('clips that may have the model\'s music: one list; keep skips the shot, replace removes the clip sound first', async () => {
  setProjectMusicSources('cues', undefined);
  const { ctx } = makeCtx();
  const calls: string[] = [];
  const stripped: string[] = [];
  const changes: any[] = [];
  const shots = shotList({ filmedNoMusic: undefined });
  const pending = buildSoundtrackFromCues({
    shots, context: ctx, mode: 'auto', cancel: { current: false }, makeSound: fakeSound(calls), projectPath: '/p',
    stripSound: async (_path: any, url: any) => { stripped.push(url); return { ok: true } as any; },
    setShotPrompts: ((update: any) => { changes.push(update(shots)); }) as any,
  });
  await new Promise((resolve) => setTimeout(resolve, 10));
  const question = getMusicChoiceQuestions()[0];
  assert.deepEqual(question.rows.map((row) => row.shot), [1, 2], 'only shots with a music cue are asked about');
  answerMusicChoices(question.id, { 1: 'replace', 2: 'keep' });
  const run = await pending;
  assert.equal(run.status, 'built');
  assert.deepEqual(stripped, ['file:///p/shot_01_video.mp4']);
  // shot 1 gets its cues; shot 2 keeps the model's music so its cues are skipped; shot 3 has only a sound-effect cue and is not asked about
  assert.deepEqual(calls, ['music:soft piano:4', 'sfx:birds:4', 'sfx:wind:4']);
  const kept = changes.flat().filter((entry: any) => entry.shot === 2 && entry.musicSource === 'model');
  assert.ok(kept.length > 0, 'shot 2 is saved as the model\'s own music');
  setProjectMusicSources(undefined, undefined);
});

test('cancelling the list stops the run before anything is made', async () => {
  setProjectMusicSources('cues', undefined);
  const { ctx } = makeCtx();
  const calls: string[] = [];
  const pending = buildSoundtrackFromCues({ shots: shotList({ filmedNoMusic: undefined }), context: ctx, mode: 'auto', cancel: { current: false }, makeSound: fakeSound(calls) });
  await new Promise((resolve) => setTimeout(resolve, 10));
  answerMusicChoices(getMusicChoiceQuestions()[0].id, null);
  assert.equal((await pending).status, 'cancelled');
  assert.deepEqual(calls, []);
  setProjectMusicSources(undefined, undefined);
});
