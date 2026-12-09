// Step 4, one shot's cast, voice and Leave out (APP-248): what is chosen on the shot card is kept in the draft, written into the shot's own
// lines of 5_Shots.md, read back by the importer and kept by Redo shot.
import test from 'node:test';
import assert from 'node:assert/strict';

import { parseProjectPackage, summarizeProjectPackage } from '../services/projectPackage.ts';
import { upsertShots } from '../services/projectAgentTools.ts';
import { bibleOf, withBible } from './bible.ts';
import { checkProject } from './checker/index.ts';
import { CAST_NOBODY, castChoices, castOf, chosenVoice, readCast, toggleCast, voiceChoices, writeCast } from './shotCast.ts';
import { buildShotsPrompt, chapterShots, emptyDraft, mergeAiShots, packageOf, redoShotWithAi, shotCast, shotCodes, shotPlan, shotsIssues, shotsOf, shotsToText, withShots, type ShotsAiContext } from './shots.ts';
import { ctx, niche, scriptedRun } from './testRun.ts';
import type { Run, ShotDraft } from './types.ts';

const context: ShotsAiContext = { niche };

/** The run with a draft for every narrated shot (a picture prompt each), and `patch` merged into the draft of one key. */
const withDrafts = (patches: Record<string, Partial<ShotDraft>> = {}): Run => {
  const run = scriptedRun();
  const shots = shotsOf(run);
  const drafts = { ...shots.drafts };
  for (const s of shotPlan(run).filter((x) => x.kind === 'narrated')) {
    drafts[s.key] = { ...emptyDraft(), action: `Action of ${s.label}.`, prompt: 'wide shot, Meera in a red scarf with braided hair on a rooftop, soft light', shotType: 'medium', ...patches[s.key] };
  }
  return withShots(run, { ...shots, drafts });
};

const parse = (run: Run) => {
  const files = packageOf(run);
  return parseProjectPackage([
    { name: '1_Brief.md', text: files.brief }, { name: '2_Research.md', text: files.research }, { name: '3_Production_Bible.md', text: files.bible },
    { name: '4_Script.txt', text: files.script }, { name: '5_Shots.md', text: files.shots },
  ]);
};
const shotOfNumber = (run: Run, key: string): Record<string, unknown> => {
  const number = shotPlan(run).find((s) => s.key === key)!.number;
  return parse(run).shots.find((s) => s.shot === number) as Record<string, unknown>;
};

test('cast codes: the scene\'s own set follows the script, a different set is kept, nobody is "none"', () => {
  const scene = ['CH-MEERA', 'PROP-KITE'];
  assert.equal(readCast(''), null);
  assert.equal(readCast(undefined), null);
  assert.deepEqual(readCast('none'), []);
  assert.deepEqual(readCast('CH-MEERA, PROP-KITE;CH-MEERA'), ['CH-MEERA', 'PROP-KITE']);
  assert.deepEqual(castOf(scene, ''), scene);
  assert.deepEqual(castOf(scene, 'CH-MEERA'), ['CH-MEERA']);
  assert.equal(writeCast(scene, ['PROP-KITE', 'CH-MEERA']), '', 'the same set in another order is still the scene\'s');
  assert.equal(writeCast(scene, ['CH-MEERA']), 'CH-MEERA');
  assert.equal(writeCast(scene, []), CAST_NOBODY);
  // Switching one chip off and on again comes back to following the script.
  const off = toggleCast(scene, '', 'PROP-KITE');
  assert.equal(off, 'CH-MEERA');
  assert.equal(toggleCast(scene, off, 'PROP-KITE'), '');
  assert.equal(toggleCast(scene, 'CH-MEERA', 'CH-MEERA'), CAST_NOBODY);
  assert.equal(toggleCast(scene, CAST_NOBODY, 'CH-NARRATOR'), 'CH-NARRATOR');
});

test('the choices come from the bible: every character (the narrator too) and every prop; only characters can speak', () => {
  const bible = bibleOf(scriptedRun());
  assert.deepEqual(castChoices(bible).map((c) => `${c.kind}:${c.code}:${c.name}`), ['character:CH-NARRATOR:Narrator', 'character:CH-MEERA:Meera', 'prop:PROP-KITE:The Kite']);
  assert.deepEqual(voiceChoices(bible).map((c) => c.code), ['CH-NARRATOR', 'CH-MEERA']);
  assert.deepEqual(chosenVoice(bible, 'CH-MEERA'), { id: 'CH-MEERA', type: 'character' });
  assert.deepEqual(chosenVoice(bible, 'CH-NARRATOR'), { id: 'CH-NARRATOR', type: 'narrator' });
  assert.equal(chosenVoice(bible, ''), null);
  assert.equal(chosenVoice(bible, 'CH-GONE'), null, 'a code the bible does not have is not a choice');
});

test('a shot that makes none of the choices is written exactly as before: no new lines, nothing different', () => {
  const plain = shotsToText(withDrafts());
  const empty = shotsToText(withDrafts(Object.fromEntries(shotPlan(scriptedRun()).filter((s) => s.kind === 'narrated').map((s) => [s.key, { cast: '', voice: '', leaveOut: '' }]))));
  assert.equal(empty, plain);
  assert.ok(!plain.includes('leaveOut:'), 'leaveOut is written only when filled');
});

test('Leave out is written as a line of the shot, read back by the importer and counted in the preview', () => {
  const run = withDrafts({ '1.1': { leaveOut: 'no text, a logo' } });
  const text = shotsToText(run);
  assert.equal(text.match(/^leaveOut:/gm)?.length, 1, 'only the shot that has one');
  assert.match(text, /^leaveOut: no text, a logo$/m);
  assert.equal(shotOfNumber(run, '1.1').leaveOut, 'no text, a logo');
  assert.equal(shotOfNumber(run, '1.2').leaveOut, undefined);
  assert.equal(summarizeProjectPackage(parse(run)).leaveOuts, 1);
  // Not unknown to the generator's checker, and the picture prompt of the shot is untouched (the app adds the "Do not include" line itself).
  const result = checkProject(packageOf(run), ctx);
  assert.deepEqual(result.warnings.filter((w) => /leaveOut/.test(w)), []);
  assert.ok(!text.includes('Do not include'), 'the file keeps the things; the app writes the sentence');
});

test('a leave-out on a card is not written (cards are drawn by the app)', () => {
  const run = withDrafts();
  const shots = shotsOf(run);
  const withCard = withShots(run, { ...shots, drafts: { ...shots.drafts, '1.card.title': { ...emptyDraft(), leaveOut: 'x' } } });
  assert.ok(!shotsToText(withCard).includes('leaveOut:'));
});

// GEN-010: the narrator is part of the cast of every shot they voice; these checks are about who else is in the shot.
const inFrameOf = (shot: { characters?: string[] }): string[] => (shot.characters ?? []).filter((name) => name !== 'Narrator');

test('cast: the characters and products lines follow the shot\'s own choice, only on that shot', () => {
  const base = withDrafts();
  const run = withDrafts({ '1.1': { cast: 'CH-MEERA' }, '1.2': { cast: CAST_NOBODY } });
  // The scene has Meera and the kite in all three of its shots.
  assert.deepEqual(inFrameOf(shotOfNumber(base, '1.1')), ['Meera']);
  assert.deepEqual(shotOfNumber(base, '1.1').products, ['The Kite']);
  assert.deepEqual(inFrameOf(shotOfNumber(run, '1.1')), ['Meera']);
  assert.deepEqual(shotOfNumber(run, '1.1').products ?? [], [], 'the kite is out of the first shot');
  assert.deepEqual(inFrameOf(shotOfNumber(run, '1.2')), []);
  assert.deepEqual(shotOfNumber(run, '1.2').products ?? [], []);
  // Shots of the other scenes are untouched.
  assert.deepEqual(inFrameOf(shotOfNumber(run, '0.1')), ['Meera']);
  // The narrator can be put in a frame too (the mockup shows [Pip] [Narrator]); it is a character of the bible.
  const withNarrator = withDrafts({ '0.1': { cast: 'CH-MEERA, CH-NARRATOR' } });
  assert.deepEqual(shotOfNumber(withNarrator, '0.1').characters, ['Meera', 'Narrator']);
  // GEN-010: a shot the narrator voices lists the narrator with its characters, even when the shot's own cast does not; nobody-in-frame still lists the narrator who speaks.
  assert.deepEqual(shotOfNumber(run, '0.1').characters, ['Meera', 'Narrator']);
  assert.deepEqual(shotOfNumber(run, '1.2').characters, ['Narrator']);
});

test('the card line under a shot names the shot\'s own cast and voice', () => {
  const run = withDrafts({ '1.1': { cast: 'PROP-KITE', voice: 'CH-MEERA' } });
  const first = shotPlan(run).find((s) => s.key === '1.1')!;
  const second = shotPlan(run).find((s) => s.key === '1.2')!;
  assert.deepEqual(shotCast(run, first), { inFrame: ['The Kite'], voice: 'Meera' });
  assert.deepEqual(shotCast(run, second), { inFrame: ['Meera', 'The Kite'], voice: 'NARRATOR (V.O.)' });
  assert.deepEqual(shotCodes(run, first.sceneIndex, shotsOf(run).drafts['1.1']), ['PROP-KITE']);
});

test('voice: a chosen character voices the line, the file says so, the importer reads it; the script is not changed', () => {
  const run = withDrafts({ '1.1': { voice: 'CH-MEERA' } });
  const text = shotsToText(run);
  const shot = shotOfNumber(run, '1.1');
  assert.equal(shot.voiceCharacterName, 'Meera');
  assert.equal(shot.speakerType, 'character');
  assert.match(text, /AUDIO: The character speaks the line\./);
  assert.equal(shotOfNumber(run, '1.2').voiceCharacterName, 'Narrator', 'the next shot still follows the script');
  assert.equal(shotOfNumber(run, '1.2').speakerType, 'narrator');
  assert.equal(shotPlan(run).find((s) => s.key === '1.1')!.speaker, 'NARRATOR (V.O.)', 'the script\'s speaker of the line is as it was');
  // Choosing the narrator again is the same as following the script.
  assert.equal(shotsToText(withDrafts({ '1.1': { voice: 'CH-NARRATOR' } })), shotsToText(withDrafts()));
});

test('voice: a line whose speaker is not in the bible gets its voice from the choice; a choice the bible lost is a warning, not a silent change', () => {
  const run = withDrafts();
  const plan = shotPlan(run);
  const key = plan.find((s) => s.key === '1.1')!.key;
  // Rewrite the speaker of the line to a name the bible does not have.
  const script = JSON.parse(JSON.stringify(run.script));
  script.scenes[1].lines[0].speaker = 'STRANGER';
  const broken = { ...run, script } as Run;
  const brokenIssues = shotsIssues(broken, ctx).filter((i) => /"STRANGER"/.test(i.text));
  assert.ok(brokenIssues.length >= 1, 'without a choice the unknown speaker is an error');
  const fixed = withShots(broken, { ...shotsOf(broken), drafts: { ...shotsOf(broken).drafts, [key]: { ...shotsOf(broken).drafts[key], voice: 'CH-MEERA' } } });
  assert.deepEqual(shotsIssues(fixed, ctx).filter((i) => /"STRANGER"/.test(i.text) && i.text.includes('S02-02')), [], 'a chosen voice answers it');
  // A voice code that is no longer in the bible is a warning on the shot.
  const stale = withDrafts({ '1.1': { voice: 'CH-GONE' } });
  assert.ok(shotsIssues(stale, ctx).some((i) => i.level === 'warning' && /S02-02: the voice CH-GONE chosen for this shot is not a character of the bible/.test(i.text)));
});

test('outfits are checked against the people in THIS shot', () => {
  const base = scriptedRun();
  const bible = bibleOf(base);
  bible.characters.find((c) => c.id === 'CH-MEERA')!.fields.outfits = 'Festival wrap = saffron wrap';
  const run = withBible(base, bible);
  const make = (patch: Partial<ShotDraft>) => {
    const shots = shotsOf(run);
    return withShots(run, { ...shots, drafts: { ...shots.drafts, ...Object.fromEntries(shotPlan(run).filter((s) => s.kind === 'narrated').map((s) => [s.key, { ...emptyDraft(), prompt: 'wide shot, Meera', action: 'a', ...(s.key === '1.1' ? patch : {}) }])) } });
  };
  const wearing = make({ outfits: 'Meera = Festival wrap' });
  assert.deepEqual(shotsIssues(wearing, ctx).filter((i) => /outfit choice/.test(i.text)), []);
  const offFrame = make({ outfits: 'Meera = Festival wrap', cast: 'PROP-KITE' });
  assert.ok(shotsIssues(offFrame, ctx).some((i) => /S02-02: the outfit choice Meera is not in frame in this scene/.test(i.text)), 'Meera was taken out of the frame of this shot');
});

test('Redo shot asks about the people in the shot, and keeps what was chosen on the card (cast, voice, leave out)', async () => {
  const run = withDrafts({ '1.1': { cast: 'PROP-KITE', voice: 'CH-MEERA', leaveOut: 'text' } });
  const key = '1.1';
  const prompt = buildShotsPrompt(run, 1, context, [key]);
  const line = prompt.split('\n').find((l) => l.startsWith('  in frame:'))!;
  assert.match(line, /PROP-KITE The Kite/);
  assert.ok(!/CH-MEERA/.test(line), 'Meera was taken out of this shot, so the model is not told to draw her');
  assert.ok(!/leave out|text/i.test(line));
  assert.ok(prompt.split('\n').some((l) => /^  not in this shot: Meera\. .*do not draw them/.test(l)), 'the model is told by name who was taken out of this shot');
  assert.ok(!buildShotsPrompt(withDrafts(), 1, context, [key]).includes('not in this shot'), 'a shot with no choice gets no such line');
  const onlyAdded = buildShotsPrompt(withDrafts({ '0.1': { cast: 'CH-MEERA, CH-NARRATOR' } }), 0, context, ['0.1']);
  assert.ok(!onlyAdded.includes('not in this shot'), 'adding someone takes nobody out, so there is nothing to say');
  // The whole chapter prompt keeps the scene's cast for the shots that made no choice.
  const chapter = buildShotsPrompt(run, 1, context);
  assert.match(chapter.split('\n').filter((l) => l.startsWith('  in frame:')).slice(1).join('\n'), /CH-MEERA Meera/);
  const answer = { shots: [{ key, action: 'a', prompt: 'a kite in the sky', keyMessage: 'k', cameraAngle: 'wide', shotType: 'medium', lighting: 'natural', camera: 'auto', lens: 'auto', yaw: 0, pitch: 0, movement: 'none', motionPrompt: 'm', music: '', sfx: '', transition: '' }] };
  const result = await redoShotWithAi(async () => JSON.stringify(answer), run, key, context);
  const draft = result.shots.drafts[key];
  assert.equal(draft.prompt, 'a kite in the sky', 'the model\'s picture prompt replaced the old one');
  assert.deepEqual([draft.cast, draft.voice, draft.leaveOut], ['PROP-KITE', 'CH-MEERA', 'text'], 'what the person chose is still there');
  // The same holds for the chapter draft.
  const merged = mergeAiShots(run, 1, answer);
  assert.deepEqual([merged.shots.drafts[key].cast, merged.shots.drafts[key].voice, merged.shots.drafts[key].leaveOut], ['PROP-KITE', 'CH-MEERA', 'text']);
});

test('the preview of an import counts the shots with a Leave out line, and a package without any says zero', () => {
  assert.equal(summarizeProjectPackage(parse(withDrafts())).leaveOuts, 0);
  assert.equal(summarizeProjectPackage(parse(withDrafts({ '0.1': { leaveOut: 'a' }, '1.2': { leaveOut: 'b' } }))).leaveOuts, 2);
});

test('the upsert tool sets a shot\'s leaveOut like any text field and the import applies it to the project\'s shot', () => {
  const { shots } = upsertShots([], [{ shot: 1, prompt: 'p', leaveOut: 'text, a logo' }]);
  assert.equal(shots[0].leaveOut, 'text, a logo');
  const again = upsertShots(shots, [{ shot: 1, leaveOut: '' }]);
  assert.equal(again.shots[0].leaveOut, '', 'an empty text clears it');
  const kept = upsertShots(shots, [{ shot: 1, prompt: 'q' }]);
  assert.equal(kept.shots[0].leaveOut, 'text, a logo', 'a shot update that does not mention it keeps it');
  // The package path: parse, then upsert as the import does.
  const run = withDrafts({ '0.1': { leaveOut: 'a clock' } });
  const imported = upsertShots([], parse(run).shots as Array<Record<string, unknown>>);
  assert.equal(imported.shots.find((s) => s.shot === 1)!.leaveOut, 'a clock');
});

test('plan: the chapter of the shot decides which prompt is asked (sanity for the cast edit above)', () => {
  const run = withDrafts();
  assert.equal(chapterShots(run, 1).some((s) => s.key === '1.1'), true);
});

test('GEN-010: the narrator joins the cast of a shot they voice, once, and only then', async () => {
  const { withNarratorCast } = await import('./shotCast.ts');
  const bible = { characters: [{ id: 'CH-MEERA' }, { id: 'CH-NARRATOR' }] } as never;
  const narrator = { id: 'CH-NARRATOR', type: 'narrator' };
  assert.deepEqual(withNarratorCast(['CH-MEERA'], narrator, true, bible), ['CH-MEERA', 'CH-NARRATOR']);
  assert.deepEqual(withNarratorCast(['CH-MEERA', 'CH-NARRATOR'], narrator, true, bible), ['CH-MEERA', 'CH-NARRATOR']);
  assert.deepEqual(withNarratorCast(['CH-MEERA'], narrator, false, bible), ['CH-MEERA'], 'no line, no narrator');
  assert.deepEqual(withNarratorCast(['CH-MEERA'], { id: 'CH-MEERA', type: 'character' }, true, bible), ['CH-MEERA'], 'another voice speaks it');
  assert.deepEqual(withNarratorCast([], narrator, true, { characters: [{ id: 'CH-MEERA' }] } as never), [], 'a bible without a narrator');
});
