import test from 'node:test';
import assert from 'node:assert/strict';
import { clipFile, videoFile, draftFiles, draftHasWork, draftName, isSafeDraftFile, isSafeDraftId, newDraftId, pictureFile, sanitiseDraft, summariseDraft, type ExplainerDraft } from './explainerDraft.ts';

const draft = (over: Partial<ExplainerDraft> = {}): ExplainerDraft => ({
  version: 1, id: 'd-abc123', name: 'Why the sky is blue', savedAt: 1000,
  settings: { kind: 'stickman', mode: 'script', topic: '', topicScenes: 5, script: 'One two three. Four five six.', language: 'en', styleId: 'chalkboard', aspect: '9:16', speed: 'fast', sceneCount: 2, voiceName: 'en-AU-NatashaNeural', captionsOn: false, captionStyleId: 'clean-white', routeId: 'nano-banana-2', videoRouteId: 'gemini-omni', keepFigure: false },
  planned: { scenes: [{ index: 0, text: 'One two three.', firstWord: 0, wordCount: 3 }, { index: 1, text: 'Four five six.', firstWord: 3, wordCount: 3 }], cues: [[{ prompt: 'a sun', anchor: 'One' }, { prompt: 'a cloud', anchor: 'three' }], [{ prompt: 'a bird', anchor: 'Four' }]] },
  plannedFrom: 'One two three. Four five six.',
  track: {
    clips: [{ index: 0, url: '', offset: 0.35, duration: 2, timing: 'voice' }, { index: 1, url: '', offset: 2.6, duration: 2, timing: 'voice' }],
    words: [{ text: 'One', start: 0.35, end: 0.6 }], lines: [], totalSeconds: 5.4, clipMimes: ['audio/mpeg', 'audio/mpeg'],
  },
  pictures: { '0-0': pictureFile('0-0'), '1-0': pictureFile('1-0') }, failed: { '0-1': 'Quota used up' },
  clips: { '0': videoFile(0), '1': videoFile(1) }, clipsFailed: {},
  ...over,
});

test('a draft that was written is read back as it was', () => {
  const back = sanitiseDraft(JSON.parse(JSON.stringify(draft())));
  assert.deepEqual(back, draft());
});

test('what is not a draft, or is damaged, is dropped or put right and never throws', () => {
  assert.equal(sanitiseDraft(null), null);
  assert.equal(sanitiseDraft('text'), null);
  assert.equal(sanitiseDraft({ ...draft(), id: '../evil' }), null);
  assert.equal(sanitiseDraft({ ...draft(), id: 'a/b' }), null);
  const odd = sanitiseDraft({ ...draft(), settings: { styleId: 'nope', aspect: 'tall', speed: 'warp', language: 'xx', topicScenes: 'many', captionsOn: 7 }, planned: { scenes: 'x' } });
  assert.ok(odd);
  assert.equal(odd.settings.styleId, 'doodle-explainer');
  assert.equal(odd.settings.aspect, '16:9');
  assert.equal(odd.settings.speed, 'normal');
  assert.equal(odd.settings.language, 'en');
  assert.equal(odd.settings.topicScenes, 5);
  assert.equal(odd.planned, null);
  // without a plan there is no voice and there are no pictures: they would belong to nothing
  assert.equal(odd.track, null);
  assert.deepEqual(odd.pictures, {});
});

test('a picture file or a place that is not the draft\'s own is not kept', () => {
  const back = sanitiseDraft({ ...draft(), pictures: { '0-0': 'pic-0-0', '1-0': '../../secret', 'x': 'pic-x' }, failed: { '0-0': 'dup', '5-1': 'Blocked', 'bad key': 'x' } });
  assert.ok(back);
  assert.deepEqual(back.pictures, { '0-0': 'pic-0-0' });
  assert.deepEqual(back.failed, { '5-1': 'Blocked' });
});

test('a voice that does not have one clip for each scene is not kept', () => {
  const short = draft();
  short.track!.clips = short.track!.clips.slice(0, 1);
  assert.equal(sanitiseDraft(short)!.track, null);
});

test('ids and file names are plain, and the files of a draft are its clips and pictures', () => {
  assert.ok(isSafeDraftId(newDraftId()));
  for (const bad of ['', 'ab', '../x', 'a b', '.hidden', 'a'.repeat(80), null, 5]) assert.equal(isSafeDraftId(bad), false, String(bad));
  assert.ok(isSafeDraftFile('pic-0-1') && isSafeDraftFile('clip-3'));
  for (const bad of ['draft.json', 'pic-0', '../pic-0-1', 'pic-0-1.png', 'clip-', 'clip-1/2']) assert.equal(isSafeDraftFile(bad), false, bad);
  assert.deepEqual(draftFiles(draft()).sort(), [clipFile(0), clipFile(1), 'pic-0-0', 'pic-1-0', 'vid-0', 'vid-1']);
  assert.ok(isSafeDraftFile('vid-3'));
  for (const bad of ['vid-', 'vid-1.mp4', '../vid-1']) assert.equal(isSafeDraftFile(bad), false, bad);
});

test('a name comes from the topic, or the first words of the narration, and an empty page is not worth keeping', () => {
  assert.equal(draftName({ topic: 'Why the sky is blue', script: 'x' }), 'Why the sky is blue');
  assert.equal(draftName({ topic: '', script: 'Plants make their own food from sunlight every single day' }), 'Plants make their own food from sunlight…');
  assert.equal(draftName({ topic: ' ', script: ' ' }), 'Untitled explainer');
  assert.equal(draftHasWork({ topic: '', script: '  ' }, null), false);
  assert.equal(draftHasWork({ topic: 'x', script: '' }, null), true);
  assert.equal(draftHasWork({ topic: '', script: '' }, { scenes: [] }), true);
  assert.deepEqual(summariseDraft(draft()), { id: 'd-abc123', name: 'Why the sky is blue', savedAt: 1000, styleId: 'chalkboard', kind: 'stickman', scenes: 2, pictures: 2, clips: 2, hasVoice: true });
});

test('a draft from before the stickman path reads as a whiteboard draft with no clips, and a clip that is not a scene of the plan is not kept', () => {
  const old = JSON.parse(JSON.stringify(draft()));
  delete old.settings.kind; delete old.settings.videoRouteId; delete old.clips; delete old.clipsFailed;
  const back = sanitiseDraft(old)!;
  assert.equal(back.settings.kind, 'whiteboard');
  assert.equal(back.settings.videoRouteId, '');
  assert.deepEqual(back.clips, {});
  assert.deepEqual(back.clipsFailed, {});
  const odd = sanitiseDraft({ ...draft(), clips: { '0': 'vid-0', '1': '../vid-1', '5': 'vid-5', 'x': 'vid-x' }, clipsFailed: { '0': 'dup', '1': 'Video model busy', '9': 'no such scene' } })!;
  assert.deepEqual(odd.clips, { '0': 'vid-0' });
  assert.deepEqual(odd.clipsFailed, { '1': 'Video model busy' });
});

test('keeping the figure steady is a saved choice: kept as given, and on for a draft from before it existed', () => {
  assert.equal(sanitiseDraft(draft())!.settings.keepFigure, false);
  const old = JSON.parse(JSON.stringify(draft()));
  delete old.settings.keepFigure;
  assert.equal(sanitiseDraft(old)!.settings.keepFigure, true);
});
