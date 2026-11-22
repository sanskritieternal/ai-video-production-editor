import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILT_IN_TEMPLATES, buildRewriteRequest, buildScenePromptRequest, cleanModelPrompt, exportScenes, groupSentences,
  isNarratorName, looksLikeDialogue, makeScenes, parseTemplateFile, runLimited, sceneLine, scenesNeedingNarration, scenesToRoughCut, scenesToShotInputs, scenesToVoiceText,
  splitDialogue, splitScript, templatesToFile, wordCount,
} from './scriptFlow.ts';
import { parseSpeakerLines } from './voiceSpeakers.ts';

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

const SCENE = [
  'INT. TEMPLE - NIGHT',
  '',
  'Meera (worried): Where is he? He should be back by now.',
  'It is almost midnight.',
  '',
  'Ravi: Do not worry.',
  '**Narrator:** The bell rang twice.',
  '[Meera]: Listen.',
].join('\n');

test('dialogue split: one scene per speaker turn, moods kept, continuation lines joined, heading kept', () => {
  const pieces = splitScript(SCENE, { mode: 'dialogue' });
  assert.deepEqual(pieces, [
    { text: 'Where is he? He should be back by now. It is almost midnight.', slugline: 'INT. TEMPLE - NIGHT', speaker: 'Meera', mood: 'worried' },
    { text: 'Do not worry.', slugline: 'INT. TEMPLE - NIGHT', speaker: 'Ravi' },
    { text: 'The bell rang twice.', slugline: 'INT. TEMPLE - NIGHT', speaker: 'Narrator' },
    { text: 'Listen.', slugline: 'INT. TEMPLE - NIGHT', speaker: 'Meera' },
  ]);
});

test('dialogue split: lines before a name are narration, a heading ends a turn, a long turn is cut at sentence ends', () => {
  const pieces = splitDialogue('The room was quiet.\nRavi: Hello.\nINT. GARDEN - DAY\nA bird sang.\nMeera: ' + 'This is a sentence that has quite a few words in it. '.repeat(6), 10);
  assert.deepEqual(pieces.slice(0, 3).map((piece) => [piece.speaker, piece.text, piece.slugline]), [
    [undefined, 'The room was quiet.', undefined],
    ['Ravi', 'Hello.', undefined],
    [undefined, 'A bird sang.', 'INT. GARDEN - DAY'],
  ]);
  const meera = pieces.filter((piece) => piece.speaker === 'Meera');
  assert.ok(meera.length > 1, 'cut into clip-sized pieces');
  assert.ok(meera.every((piece) => piece.slugline === 'INT. GARDEN - DAY' && wordCount(piece.text) <= 25));
  assert.equal(meera.map((piece) => piece.text).join(' '), 'This is a sentence that has quite a few words in it. '.repeat(6).trim());
  assert.deepEqual(splitDialogue('   \n\n'), []);
  assert.deepEqual(splitDialogue('Ravi:\n\nMeera:'), [], 'a name with nothing said makes no scene');
});

test('auto split picks dialogue when two or more people speak and there are no headings', () => {
  assert.equal(looksLikeDialogue('Ravi: Hi.\nMeera: Hello.'), true);
  assert.equal(looksLikeDialogue('Narrator: Once upon a time.\nIt was late.'), false, 'one speaker is a narration');
  assert.equal(looksLikeDialogue('Just a plain paragraph.\n\nAnother one.'), false);
  const auto = splitScript('Ravi: Hi.\nMeera: Hello.\nRavi: Bye.', { mode: 'auto' });
  assert.deepEqual(auto.map((piece) => piece.speaker), ['Ravi', 'Meera', 'Ravi']);
  const withHeading = splitScript('INT. HALL - DAY\nRavi: Hi.\nMeera: Hello.', { mode: 'auto' });
  assert.equal(withHeading.length, 1, 'headings still win in auto');
  assert.equal(splitScript('First.\n\nSecond.', { mode: 'auto' }).length, 2);
});

test('scenes keep speaker and mood; the prompt request says who speaks; shots name the matched character', () => {
  const scenes = makeScenes(splitScript(SCENE, { mode: 'dialogue' }));
  assert.deepEqual(scenes.map((scene) => [scene.speaker, scene.mood]), [['Meera', 'worried'], ['Ravi', undefined], ['Narrator', undefined], ['Meera', undefined]]);
  const request = buildScenePromptRequest({ template: BUILT_IN_TEMPLATES[0], scene: scenes[0], index: 0, total: 4 });
  assert.match(request, /spoken by Meera, worried/);
  assert.doesNotMatch(buildScenePromptRequest({ template: BUILT_IN_TEMPLATES[0], scene: { text: 'Plain.' }, index: 0, total: 1 }), /spoken by/);
  const shots = scenesToShotInputs(scenes, { firstShotNumber: 1, narration: true, characterIdFor: (name) => (name === 'Meera' ? 'char-meera' : undefined) });
  assert.deepEqual(shots.map((shot) => [(shot as any).speakerType, (shot as any).voiceCharacterId]), [['character', 'char-meera'], ['character', undefined], ['narrator', undefined], ['character', 'char-meera']], 'a Narrator is narration, not a character in the picture');
  assert.equal(isNarratorName('Narrator'), true);
  assert.equal(isNarratorName(' voice-over '), true);
  assert.equal(isNarratorName('V.O.'), true);
  assert.equal(isNarratorName('Ravi'), false);
  assert.doesNotMatch(request.replace(/This line is spoken by Meera[^\n]*/, ''), /spoken by/);
  assert.doesNotMatch(buildScenePromptRequest({ template: BUILT_IN_TEMPLATES[0], scene: scenes[2], index: 2, total: 4 }), /spoken by/, 'nobody is shown speaking a narration');
  assert.equal((scenesToShotInputs(makeScenes([{ text: 'Plain.' }]), { firstShotNumber: 1, narration: true })[0] as any).speakerType, 'narrator');
  assert.equal(sceneLine(scenes[1]), 'Ravi: Do not worry.');
  assert.equal(sceneLine({ text: ' Plain. ' }), 'Plain.');
});

test('scenes go to the Voice page as a script with names, moods, and a Narrator label where an unnamed line would continue a speaker', () => {
  assert.equal(scenesToVoiceText([{ text: 'One.' }, { text: 'Two.' }]), 'One.\n\nTwo.');
  const text = scenesToVoiceText([
    { text: 'The room was quiet.' },
    { text: 'Where is he?', speaker: 'Meera', mood: 'worried' },
    { text: 'A bird sang.' },
    { text: 'Do not worry.', speaker: 'Ravi' },
  ]);
  assert.equal(text, 'The room was quiet.\nMeera (worried): Where is he?\nNarrator: A bird sang.\nRavi: Do not worry.');
  assert.deepEqual(parseSpeakerLines(text).map((line) => [line.speaker, line.mood]), [[null, undefined], ['Meera', 'worried'], ['Narrator', undefined], ['Ravi', undefined]]);
});

test('a comment line is never a scene, in any way of splitting', () => {
  const comment = '// a note for the writer';
  const lines = ['First line.', comment, 'Second line.'].join('\n');
  assert.deepEqual(splitScript(lines, { mode: 'lines' }).map((piece) => piece.text), ['First line.', 'Second line.']);
  assert.deepEqual(splitScript(['First line.', comment, 'Second line.', '', comment, '', 'Third.'].join('\n'), { mode: 'paragraphs' }).map((piece) => piece.text), ['First line. Second line.', 'Third.']);
  assert.deepEqual(splitScript(['First sentence. Second sentence.', comment, 'Third sentence.'].join('\n'), { mode: 'words', targetWords: 40 }).map((piece) => piece.text).join(' ').includes('note'), false);
  const headings = ['INT. KITCHEN - DAY', 'Ravi cooks.', comment, 'EXT. STREET - NIGHT', 'Meera walks.'].join('\n');
  assert.deepEqual(splitScript(headings, { mode: 'headings' }).map((piece) => piece.text), ['Ravi cooks.', 'Meera walks.']);
  const dialogue = ['Ravi: Hello.', comment, 'Meera: Hi.', '// Ravi: not a line either'].join('\n');
  assert.deepEqual(splitScript(dialogue, { mode: 'dialogue' }).map((piece) => [piece.speaker, piece.text]), [['Ravi', 'Hello.'], ['Meera', 'Hi.']]);
  assert.deepEqual(splitScript(dialogue, { mode: 'auto' }).map((piece) => piece.speaker), ['Ravi', 'Meera']);
  assert.deepEqual(splitScript(`${comment}\n${comment}`, { mode: 'auto' }), []);
  assert.deepEqual(splitScript('See https://example.com for more.', { mode: 'lines' }).map((piece) => piece.text), ['See https://example.com for more.']);
});
