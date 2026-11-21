import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILT_IN_TEMPLATES, buildRewriteRequest, buildScenePromptRequest, cleanModelPrompt, exportScenes, groupSentences,
  makeScenes, parseTemplateFile, runLimited, scenesNeedingNarration, scenesToRoughCut, scenesToShotInputs, splitScript, templatesToFile,
} from './scriptFlow.ts';

test('auto split uses scene headings when the script has them', () => {
  const script = 'INT. TEMPLE - NIGHT\nA lamp flickers.\n\nEXT. RIVER - DAWN\nThe sun rises over the water.';
  const pieces = splitScript(script, { mode: 'auto' });
  assert.equal(pieces.length, 2);
  assert.match(pieces[0].slugline || '', /TEMPLE/);
  assert.match(pieces[1].text, /sun rises/);
});

test('auto split falls back to paragraphs and joins wrapped lines', () => {
  const pieces = splitScript('First idea\ncontinues here.\n\n\nSecond idea.', { mode: 'auto' });
  assert.deepEqual(pieces.map((piece) => piece.text), ['First idea continues here.', 'Second idea.']);
});

test('line and length modes', () => {
  assert.equal(splitScript('a\n\nb\nc', { mode: 'lines' }).length, 3);
  const long = Array.from({ length: 12 }, (_, i) => `This is sentence number ${i} of the story.`).join(' ');
  const pieces = splitScript(long, { mode: 'words', targetWords: 16 });
  assert.ok(pieces.length >= 5 && pieces.length <= 7, `got ${pieces.length}`);
  assert.ok(pieces.every((piece) => piece.text.endsWith('.')));
});

test('sentence grouping never cuts a sentence and keeps all text', () => {
  const text = 'One two three. Four five six seven eight nine ten eleven twelve! Short? यह हिंदी वाक्य है।';
  const groups = groupSentences(text, 5);
  assert.equal(groups.join(' '), text);
});

test('scene prompt request carries template, context and rules', () => {
  const request = buildScenePromptRequest({
    template: BUILT_IN_TEMPLATES[0], scene: { text: 'The city wakes up.', slugline: 'EXT. CITY' },
    index: 1, total: 4, previousText: 'Night falls.', nextText: 'Traffic builds.', styleNotes: 'Warm palette', aspectRatio: '9:16', clipSeconds: 8,
  });
  assert.match(request, /documentary/i);
  assert.match(request, /scene 2 of 4/);
  assert.match(request, /about 8 seconds/);
  assert.match(request, /vertical/);
  assert.match(request, /Warm palette/);
  assert.match(request, /Night falls/);
  assert.match(request, /The city wakes up/);
  assert.doesNotMatch(request, /\n\n\n/);
});

test('model output is cleaned', () => {
  assert.equal(cleanModelPrompt('```\nPrompt: "Wide shot of a lake."\n```'), 'Wide shot of a lake.');
  assert.equal(cleanModelPrompt('**Scene 3:** Close-up of hands.'), 'Close-up of hands.');
  assert.equal(cleanModelPrompt('Plain prompt.'), 'Plain prompt.');
  assert.match(buildRewriteRequest('Wide shot.'), /Wide shot\./);
});

test('VEO Studio template files import and export round-trip', () => {
  const veo = JSON.stringify([
    { name: 'Dark', description: 'Moody', content: 'Be dark.', category: 'Fiction', is_default: false },
    { name: '', content: 'skip me' },
  ]);
  const templates = parseTemplateFile(veo);
  assert.equal(templates.length, 1);
  assert.equal(templates[0].category, 'Fiction');
  assert.equal(parseTemplateFile(templatesToFile(templates))[0].content, 'Be dark.');
  assert.throws(() => parseTemplateFile('nope'), /not valid JSON/);
  assert.throws(() => parseTemplateFile('[]'), /No template/);
});

test('exports in every format', () => {
  const scenes = makeScenes([{ text: 'Say "hi".' }, { text: 'Bye.' }]);
  scenes[0].prompt = 'Wide shot,\nwaving.';
  assert.equal(exportScenes(scenes, 'txt'), 'Wide shot, waving.');
  assert.match(exportScenes(scenes, 'numbered'), /Scene 2: \(no prompt yet\)/);
  assert.equal(JSON.parse(exportScenes(scenes, 'json'))[0].narration, 'Say "hi".');
  assert.match(exportScenes(scenes, 'csv'), /"Say ""hi""\."/);
});

test('scenes become numbered storyboard shots with narration', () => {
  const scenes = makeScenes([{ text: 'A.', slugline: 'INT. A' }, { text: 'B.' }]);
  scenes[0].prompt = 'Prompt A';
  const shots = scenesToShotInputs(scenes, { firstShotNumber: 5, narration: true });
  assert.deepEqual(shots.map((shot) => shot.shot), [5, 6]);
  assert.equal(shots[0].prompt, 'Prompt A');
  assert.equal(shots[1].prompt, 'B.');
  assert.equal(shots[0].voiceoverText, 'A.');
  assert.equal(scenesToShotInputs(scenes, { firstShotNumber: 1, narration: false })[0].voiceoverText, undefined);
});

test('runLimited keeps order, limits concurrency and records failures', async () => {
  let running = 0;
  let peak = 0;
  const results = await runLimited([1, 2, 3, 4, 5], 2, async (n) => {
    running += 1; peak = Math.max(peak, running);
    await new Promise((resolve) => setTimeout(resolve, 5));
    running -= 1;
    if (n === 3) throw new Error('boom');
    return n * 10;
  });
  assert.equal(peak, 2);
  assert.deepEqual(results.map((r) => (r?.status === 'fulfilled' ? r.value : 'x')), [10, 20, 'x', 40, 50]);
});

test('narration is redone when the scene text changed, and scenes map to rough-cut pieces', () => {
  const scenes = makeScenes([{ text: 'One.' }, { text: 'Two.' }, { text: 'Three.' }]);
  scenes[0] = { ...scenes[0], voiceUrl: 'data:a', voiceMediaId: 'a1', voiceText: 'One.', voiceDuration: 2, videoUrl: 'data:v', videoMediaId: 'v1' };
  scenes[1] = { ...scenes[1], voiceUrl: 'data:b', voiceText: 'Old text.' };
  assert.deepEqual(scenesNeedingNarration(scenes).map((scene) => scene.text), ['Two.', 'Three.']);
  const media = [{ id: 'v1', url: 'data:v', type: 'video' as const, name: 'v.mp4', duration: 6, source: 'generated' as const }];
  const pieces = scenesToRoughCut(scenes, media, 8);
  assert.equal(pieces[0].video?.duration, 6);
  assert.equal(pieces[0].voice?.duration, 2);
  assert.equal(pieces[1].voice, null, 'stale narration is not used');
  assert.equal(pieces[2].video, null);
  assert.equal(pieces[2].label, 'Scene 3');
});
