import test from 'node:test';
import assert from 'node:assert/strict';
import { approveBible, bibleOf, defaultBible, extrasOf, registryOf, reopenBible, withBible } from './bible.ts';
import { approveBrief, createRun, reopenBrief, type RunLibrary } from './brief.ts';
import { contextFromLibrary } from './checker/index.ts';
import { approveResearch, reopenResearch, withResearch } from './research.ts';
import { approveScript, reopenScript, startScript, withScript } from './script.ts';
import {
  approveShots, bibleTextOf, buildShotsPrompt, chapterShots, draftShotsWithAi, emptyDraft, groupLines, marketingRows, mergeAiShots, packageOf, reopenShots, shotPlan, shotsApproved,
  shotsIssues, shotsOf, shotsToText, withShots, type ShotsAiContext,
} from './shots.ts';
import { DEFAULT_FRAME_RULES, type Beat, type Niche, type Run, type Structure } from './types.ts';
import { parseShots } from './checker/text.ts';

const stamp = { origin: 'import' as const, edited: false, createdAt: '', updatedAt: '' };
const beat = (name: string, min: number, max: number, card: Beat['card'], chapters: Beat['chapters'] = '1'): Beat => ({ name, shareMin: min, shareMax: max, chapters, card, mustDo: `${name} must do` });
const structure: Structure = { ...stamp, id: 'Story_Arc', name: 'Story arc', description: '', alsoSuggestedFor: [], beats: [
  beat('Hook', 4, 6, 'none'), beat('Promise', 6, 8, 'title'), beat('Rising story', 40, 50, 'banner', '1+'), beat('Close', 5, 7, 'end')] };
const niche: Niche = { ...stamp, id: 'Sanatan', name: 'Sanatan', defaultStructureId: 'Story_Arc', sections: { useWhen: [], must: [], never: [], research: [], bible: [], scriptAndShots: ['Open on the question.'], disclaimers: [], stopAndAsk: [], checklist: [] } };
const lib: RunLibrary = { niches: [niche], structures: [structure], styles: [], frameRules: DEFAULT_FRAME_RULES };
const ctx = contextFromLibrary({ niches: [niche], structures: [structure], settings: { frameRules: DEFAULT_FRAME_RULES } });
const aiContext: ShotsAiContext = { niche };

const SHEET = { backstory: 'b', characterGoals: 'g', characterArc: 'a', personalityNotes: 'p', voiceNotes: 'Girl, bright', speechStyle: 'bright, quick', gestureNotes: 'g', doDontRules: 'd', designNotes: 'd' };

/** A run with the script approved: 4 scenes (15 shots planned; the film has a title card, a banner and an end card). */
const scriptedRun = (cardNarration = 'on'): Run => {
  let run = createRun('Why kites fly', 'Sanatan', 'step-by-step', lib);
  Object.assign(run.brief, { promise: 'p', audience: 'a', visualStyle: 'look', tone: 'warm', lengthSeconds: '120', productionFormat: 'short', aspectRatio: '9:16', narratorVoice: 'woman', cardNarration });
  run = approveBrief(run, lib);
  run = withResearch(run, { question: 'q', sources: [{ id: 'S1', url: 'https://en.wikipedia.org/wiki/Kite', title: 'Kite page', type: 'reference', why: 'w', tags: 'kite', checked: true }],
    facts: [{ id: 'F1', fact: 'The Sun enters Makara.', sources: ['S1'], confidence: 'medium', notes: '' }], disputed: [], doNotClaim: [], terms: [], show: [], openItems: [] });
  run = approveResearch(run);
  const bible = defaultBible(run);
  bible.places = [{ id: 'ENV-ROOFTOP', name: 'Rooftop', description: 'd', prompt: 'p', timeOfDay: 'day' }, { id: 'ENV-GHAT', name: 'Ghat', description: 'd', prompt: 'p', timeOfDay: 'day' }];
  bible.characters.push({ id: 'CH-MEERA', fields: { id: 'CH-MEERA', name: 'Meera', consistencyLocks: 'red scarf; braided hair', prompt: 'a girl in a red scarf', ...SHEET } });
  bible.props = [{ id: 'PROP-KITE', type: 'prop', name: 'The Kite', description: 'd', prompt: 'p', propStatePrompt: '', brandingColorNotes: '', brandingApplicationPrompt: '' }];
  bible.basics.title = 'Why Kites Fly';
  run = approveBible(withBible(run, bible));
  const script = startScript(run);
  script.chapters.forEach((c, i) => { c.title = `Part ${'ABCD'[i]}`; c.preview = `What ${'ABCD'[i]} holds`; });
  script.titlePreview = 'A story about the wind';
  const line = (text: string) => ({ speaker: 'NARRATOR (V.O.)', text });
  script.scenes = [
    { chapter: 0, slugline: 'EXT. ROOFTOP - DAWN', action: 'Meera looks up.', environment: 'ENV-ROOFTOP', characters: ['CH-MEERA'], facts: ['F1'], shots: 1, lines: [line('Why do kites fly on one day.')] },
    { chapter: 1, slugline: 'EXT. ROOFTOP - DAY', action: 'Meera holds a kite.', environment: 'ENV-ROOFTOP', characters: ['CH-MEERA', 'PROP-KITE'], facts: [], shots: 2, lines: [line('The Sun turns north. The wind rises. Kites climb.')] },
    { chapter: 2, slugline: 'EXT. GHAT - DAY', action: 'The ghat is full.', environment: 'ENV-GHAT', characters: [], facts: ['F1'], shots: 1, lines: [line('Everyone gathers by the river.')] },
    { chapter: 3, slugline: 'EXT. ROOFTOP - SUNSET', action: 'Meera smiles.', environment: 'ENV-ROOFTOP', characters: ['CH-MEERA'], facts: [], shots: 1, lines: [line('And so the day ends.')] },
  ];
  script.approved = false;
  return approveScript(withScript(run, script));
};

/** Every narrated shot written, with the locked look repeated. */
const writtenRun = (run: Run = scriptedRun()): Run => {
  const shots = shotsOf(run);
  const drafts = { ...shots.drafts };
  for (const s of shotPlan(run).filter((x) => x.kind === 'narrated')) {
    drafts[s.key] = { ...emptyDraft(), action: `Action of ${s.label}.`, prompt: `wide shot, Meera in a red scarf with braided hair on a rooftop, soft light, 3D family animation`, keyMessage: 'Key', cameraAngle: 'wide, eye level',
      shotType: 'medium', lighting: 'golden_hour', movement: 'dolly-in', motionPrompt: 'Slow push in.', music: s.key.endsWith(".1") ? 'Soft strings' : '', sfx: 'Wind in the air.', transition: 'CROSS_FADE' };
  }
  return withShots(run, { ...shots, drafts });
};

test('the shot list: the cards where the structure puts them, the scene\'s shots, the labels and the seconds', () => {
  const plan = shotPlan(scriptedRun());
  assert.deepEqual(plan.map((s) => `${s.label} ${s.kind}`), [
    'S01-01 narrated', 'S02-01 title', 'S02-02 narrated', 'S02-03 narrated', 'S03-01 chapter', 'S03-02 narrated', 'S04-01 narrated', 'S04-02 end']);
  assert.deepEqual(plan.map((s) => s.number), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(plan.map((s) => s.key), ['0.1', '1.card.title', '1.1', '1.2', '2.card.chapter', '2.1', '3.1', '3.card.end']);
  assert.ok(plan.every((s) => s.seconds === 8));
});

test('spoken cards: the title, then the preview, in the narrator\'s voice; the end card is silent; none when cardNarration is off', () => {
  const plan = shotPlan(scriptedRun());
  assert.equal(plan.find((s) => s.kind === 'title')!.text, 'Why Kites Fly. A story about the wind.');
  assert.equal(plan.find((s) => s.kind === 'chapter')!.text, 'Part C. What C holds.');
  assert.equal(plan.find((s) => s.kind === 'end')!.text, '');
  assert.ok(shotPlan(scriptedRun('off')).filter((s) => s.kind !== 'narrated').every((s) => s.text === ''));
});

test('the lines of a scene are shared among its shots, one speaker to a shot, split at sentence ends', () => {
  const two = groupLines([{ speaker: 'NARRATOR (V.O.)', text: 'One two three. Four five six. Seven eight nine.' }], 2);
  assert.equal(two.length, 2);
  assert.equal(two.map((g) => g.text).join(' '), 'One two three. Four five six. Seven eight nine.');
  const speakers = groupLines([{ speaker: 'NARRATOR (V.O.)', text: 'Hello there.' }, { speaker: 'MEERA', text: 'Hi.' }], 1);
  assert.deepEqual(speakers.map((g) => g.speaker), ['NARRATOR (V.O.)', 'MEERA'], 'two speakers cannot share a shot');
  assert.deepEqual(groupLines([], 2), []);
});

test('5_Shots.md: the layout, the 28 fields, the card lines and the voice fields', () => {
  const text = shotsToText(writtenRun());
  assert.match(text, /^# Shots — Why Kites Fly\n\n8 shots in 4 scenes, planned at 8 seconds each, 64 seconds\./);
  const shots = parseShots(text);
  assert.equal(shots.length, 8);
  const title = shots[1];
  assert.match(title.fields.get('description') ?? '', /CARD: title \| "Why Kites Fly" \| drawn: video/);
  assert.equal(title.fields.get('cameraMovementPreset'), 'none');
  assert.equal(title.fields.get('voiceoverText'), 'Why Kites Fly. A story about the wind.');
  assert.equal(title.fields.get('voiceCharacterId'), 'CH-NARRATOR');
  assert.equal(title.fields.get('speakerType'), 'narrator');
  assert.match(title.fields.get('prompt') ?? '', /the words "Why Kites Fly"/);
  const end = shots[7];
  assert.match(end.fields.get('description') ?? '', /CARD: end/);
  assert.equal(end.fields.get('voiceoverText'), '');
  const first = shots[0];
  assert.equal(first.fields.get('characters'), 'CH-MEERA');
  assert.equal(first.fields.get('voiceCharacterId'), 'CH-NARRATOR');
  assert.equal(first.fields.get('cameraMovementPreset'), 'dolly-in');
  assert.match(first.fields.get('voiceoverDurationSeconds') ?? '', /^\d+\.\d$/);
  assert.equal(shots[2].fields.get('products'), 'PROP-KITE');
  assert.equal(shots[1].fields.get('Sound — Music cue'), 'Soft strings', 'the music cue is written once per scene, on its first shot (here the title card)');
  assert.equal(shots[1].fields.get('Sound — SFX / ambience'), 'Soft ambience under the narrator.', 'a spoken card has a sound line');
  assert.equal(shots[2].fields.get('Sound — Music cue') ?? '', '');
  assert.equal(shots[0].fields.get('Sound — Music cue'), 'Soft strings');
  assert.ok(first.sources.some((line) => line.startsWith('https://en.wikipedia.org/wiki/Kite | Kite page')), 'the sources of the scene\'s facts');
  assert.equal(shots[2].sources.length, 0, 'a scene with no fact cites nothing');
});

test('cards drawn by the app keep their words out of the prompt', () => {
  const run = writtenRun();
  const app = withShots(run, { ...shotsOf(run), cardDrawn: 'app' });
  const title = parseShots(shotsToText(app))[1];
  assert.match(title.fields.get('description') ?? '', /drawn: app/);
  assert.ok(!(title.fields.get('prompt') ?? '').includes('Why Kites Fly'));
});

test('the checks: a fully written film has no error, an unwritten one says so once', () => {
  const written = writtenRun();
  const errors = shotsIssues(written, ctx).filter((i) => i.level === 'error');
  assert.deepEqual(errors, []);
  const none = shotsIssues(scriptedRun(), ctx);
  const errs = none.filter((i) => i.level === 'error').map((i) => i.text);
  assert.equal(errs.length, 1);
  assert.match(errs[0], /5 of 5 narrated shots have no picture prompt yet/);
});

test('the checks: the generator\'s rules on the shots show up on the screen', () => {
  const run = writtenRun();
  const shots = shotsOf(run);
  const bad = withShots(run, { ...shots, drafts: { ...shots.drafts, '0.1': { ...shots.drafts['0.1'], prompt: 'a lone girl on a rooftop', movement: 'warp', shotType: 'Close Up' } } });
  const texts = shotsIssues(bad, ctx).map((i) => i.text);
  assert.ok(texts.some((t) => /repeat none of its consistencyLocks/.test(t)), 'the locks must be repeated');
  const long = withShots(run, { ...shots, drafts: { ...shots.drafts, '0.1': { ...shots.drafts['0.1'], prompt: Array(45).fill('word').join(' ') } } });
  assert.ok(shotsIssues(long, ctx).some((i) => i.level === 'error' && /S01-01: prompt has 45 words/.test(i.text)));
  const noVoice = withShots(run, { ...shots });
  const script = { ...run.script!, scenes: run.script!.scenes.map((s, i) => (i === 3 ? { ...s, lines: [{ speaker: 'STRANGER', text: 'Hi.' }] } : s)), approved: false };
  assert.ok(shotsIssues(withScript(noVoice, script), ctx).some((i) => i.level === 'error' && /speaker "STRANGER"/.test(i.text)));
});

test('the bible gets the registry, the thumbnail row and the chapter ranges from the script and the shots', () => {
  const run = writtenRun();
  assert.deepEqual(registryOf(run), { 'ENV-ROOFTOP': 'Chapter 1 / Scene 1', 'CH-MEERA': 'Chapter 1 / Scene 1', 'CH-NARRATOR': 'Chapter 1 / Scene 1 (voice)', 'PROP-KITE': 'Chapter 2 / Scene 2', 'ENV-GHAT': 'Chapter 3 / Scene 3' });
  const text = bibleTextOf(run);
  assert.match(text, /\| CH-MEERA \| character \| Meera \| Chapter 1 \/ Scene 1 \|/);
  assert.match(text, /\| CH-NARRATOR \| character \| Narrator \| Chapter 1 \/ Scene 1 \(voice\) \|/);
  assert.match(text, /\| thumbnail \| Why Kites Fly — thumbnail v1 \| CH-MEERA \| 1 \| Why do kites fly on one day\. \| 9:16 \|/);
  assert.equal(marketingRows(run)[0].shots, '1');
  const chosen = withShots(run, { ...shotsOf(run), thumbnailShot: 3 });
  assert.equal(marketingRows(chosen)[0].shots, '3');
  assert.equal(marketingRows(chosen)[0].concepts, 'CH-MEERA, PROP-KITE');
  assert.equal(extrasOf(run).marketing, undefined, 'the bible step alone does not know the shots');
  assert.match(packageOf(run).bible!, /thumbnail v1/);
});

test('the prompt names every shot with the locked look and the ids the app has', () => {
  const run = scriptedRun();
  const prompt = buildShotsPrompt(run, 1, aiContext);
  assert.match(prompt, /key 1\.1 \(shot S02-02/);
  assert.match(prompt, /key 1\.2 \(shot S02-03/);
  assert.ok(!prompt.includes('key 0.1'), 'only the chapter\'s shots');
  assert.match(prompt, /CH-MEERA Meera: locked look "red scarf; braided hair"/);
  assert.match(prompt, /dolly-in/);
  assert.match(prompt, /CROSS_FADE/);
  assert.match(prompt, /Open on the question\./);
  assert.deepEqual(chapterShots(run, 1).map((s) => s.key), ['1.1', '1.2']);
});

test('reading an answer: unknown keys and ids are left out and said, values are clamped, a word becomes its id', () => {
  const run = scriptedRun();
  const answer = { shots: [
    { key: '1.1', action: 'Meera lifts the kite.', prompt: 'wide shot, Meera in a red scarf', keyMessage: 'k', cameraAngle: 'wide', shotType: 'Close Up', lighting: 'nonsense', camera: 'ARRI Alexa 35', lens: 'auto', yaw: 400, pitch: -90, motionPrompt: 'slow', movement: 'Dolly In', music: 'm', sfx: 's', transition: 'cross fade' },
    { key: '1.2', prompt: 'p2', movement: 'warp', transition: 'sparkle' },
    { key: '9.9', prompt: 'x' },
    { key: '0.1', prompt: 'another chapter' },
  ] };
  const { shots, ignored } = mergeAiShots(run, 1, answer);
  const d = shots.drafts['1.1'];
  assert.equal(d.shotType, 'closeup');
  assert.equal(d.lighting, '');
  assert.equal(d.camera, 'arri-alexa35');
  assert.equal(d.lens, '', 'auto means no hint');
  assert.equal(d.yaw, 180);
  assert.equal(d.pitch, -60);
  assert.equal(d.movement, 'dolly-in');
  assert.equal(d.transition, 'CROSS_FADE');
  assert.equal(shots.drafts['1.2'].movement, 'none');
  assert.equal(shots.drafts['1.2'].transition, '');
  assert.equal(shots.drafts['9.9'], undefined);
  assert.equal(shots.drafts['0.1'], undefined, 'a shot of another chapter is not touched');
  assert.ok(ignored.some((t) => /lighting "nonsense"/.test(t)));
  assert.ok(ignored.some((t) => /"warp"/.test(t)));
  assert.ok(ignored.some((t) => /sparkle/.test(t)));
  assert.ok(ignored.some((t) => /9\.9/.test(t)));
});

test('one round trip, and the failures keep what is there', async () => {
  const run = scriptedRun();
  const reply = JSON.stringify({ shots: [{ key: '1.1', prompt: 'p', movement: 'none' }, { key: '1.2', prompt: 'q' }] });
  const result = await draftShotsWithAi(async () => reply, run, 1, aiContext);
  assert.equal(result.shots.drafts['1.1'].prompt, 'p');
  await assert.rejects(draftShotsWithAi(async () => 'not json', run, 1, aiContext), /did not return JSON/);
  await assert.rejects(draftShotsWithAi(async () => JSON.stringify({ shots: [{ key: '7.7', prompt: 'x' }] }), run, 1, aiContext), /no usable shot/);
  await assert.rejects(draftShotsWithAi(async () => '{}', run, 99, aiContext), /no scenes/);
});

test('approving and reopening: the shots follow the script, and every earlier step reopens them', () => {
  const run = writtenRun();
  assert.equal(shotsApproved(run), false);
  const approved = approveShots(run, ctx);
  assert.equal(shotsApproved(approved), true);
  assert.deepEqual(approved.approved, [1, 2, 3, 4]);
  assert.equal(shotsApproved(reopenShots(approved)), false);
  assert.equal(shotsApproved(reopenScript(approved)), false);
  assert.equal(shotsApproved(reopenBible(approved)), false);
  assert.equal(shotsApproved(reopenResearch(approved)), false);
  assert.equal(shotsApproved(reopenBrief(approved, lib)), false);
  assert.throws(() => approveShots(scriptedRun(), ctx), /still have errors/);
  assert.throws(() => approveShots(withScript(run, { ...run.script!, approved: false }), ctx), /Approve the brief/);
  assert.ok(bibleOf(run).characters.length > 0);
});
