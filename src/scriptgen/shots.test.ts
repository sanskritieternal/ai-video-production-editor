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
import { CAMERA_RULES_BLOCK } from '../data/cameraRules.ts';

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
  bible.basics.logline = 'A girl learns why kites fly.';
  Object.assign(bible.dna, { directorMode: 'intimate', emotionalVector: 'tender', pacingMode: 'measured', characterEnergy: 'playful', cameraBehavior: 'gliding', editRhythm: 'motivated', lightingIntent: 'natural' });
  bible.characters[1].fields.description = 'A girl of about 10 years old in a red scarf.';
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

test('the package summary counts the same errors and warnings as the two lists', async () => {
  const { packageReport } = await import('./package.ts');
  const { approveShots } = await import('./shots.ts');
  const report = packageReport(approveShots(writtenRun(), ctx), ctx);
  const m = / — (\d+) errors, (\d+) warnings/.exec(report.summary);
  assert.ok(m, report.summary);
  assert.equal(Number(m![1]), report.errors.length);
  assert.equal(Number(m![2]), report.warnings.length);
});

test('step 5: the five files, the checker on all of them, and what the importer reads back', async () => {
  const { packageFiles, packageReport, approveCheck, reopenCheck, FILE_NAMES } = await import('./package.ts');
  const { approveShots } = await import('./shots.ts');
  const run = approveShots(writtenRun(), ctx);
  const files = packageFiles(run);
  assert.deepEqual(files.map((f) => f.name), [...FILE_NAMES]);
  assert.ok(files.every((f) => f.text.trim().length > 50));
  const report = packageReport(run, ctx);
  assert.deepEqual(report.errors, []);
  assert.ok(report.imported, 'the app\'s importer reads the package');
  assert.equal(report.imported!.shots, 8);
  assert.equal(report.imported!.scenes, 4);
  assert.ok(report.imported!.characters >= 2, 'Meera and the narrator');
  assert.match(report.summary, /8 shots in 4 scenes — 0 errors/);
  const closed = approveCheck(run, ctx);
  assert.deepEqual(closed.approved, [1, 2, 3, 4, 5]);
  assert.equal(reopenCheck(closed).approved.includes(5), false);
  assert.equal(reopenShots(closed).approved.includes(5), false, 'reopening the shots reopens the check');
  assert.throws(() => approveCheck(writtenRun(), ctx), /Approve steps 1 to 4/);
  const broken = withShots(run, { ...shotsOf(run), drafts: { ...shotsOf(run).drafts, '0.1': { ...shotsOf(run).drafts['0.1'], prompt: '' } } });
  assert.ok(packageReport(broken, ctx).errors.length > 0);
});

const youtubeRun = async (): Promise<Run> => {
  const { withYoutube, emptyYoutube } = await import('./extras.ts');
  const { approveCheck } = await import('./package.ts');
  let run = writtenRun();
  // 16 seconds for the first chapter: a chapter shorter than 10 seconds is an error on YouTube
  const script = { ...run.script!, scenes: run.script!.scenes.map((s, i) => (i === 0 ? { ...s, shots: 2, lines: [{ speaker: 'NARRATOR (V.O.)', text: 'Why do kites fly on one day. It is the wind.' }] } : s)), approved: false };
  run = approveScript(withScript(run, script));
  const drafts = { ...shotsOf(run).drafts, '0.2': { ...emptyDraft(), keyMessage: 'k', cameraAngle: 'wide', prompt: 'wide shot, Meera in a red scarf with braided hair on a rooftop, 3D animation', movement: 'none', sfx: 'Wind.' } };
  run = approveShots(withShots(run, { ...shotsOf(run), drafts }), ctx);
  run = approveCheck(run, ctx);
  run.brief = { ...run.brief, extras: 'youtube' };
  return withYoutube(run, {
    ...emptyYoutube(), titles: ['Why Kites Fly | A Short Story', 'The Wind and the Kite', 'A Girl and Her Kite'], recommended: 1, reason: 'Plain and true.', intro: 'Why do kites fly on one day? A short story about the wind.',
    covers: ['The wind', 'The kite'], aiLine: 'Visuals in this video were made with AI.', hashtags: ['#Kites', '#Wind', '#ShortStory'],
    tags: ['why kites fly', 'kite story', 'wind', 'makar sankranti', 'kite festival', 'short story', 'kids story', 'animation', 'family story', 'wind story'],
    thumbnailShot: 1, thumbnailRefs: ['CH-MEERA'], thumbnailText: 'Why Kites Fly', thumbnailPrompt: 'close shot of Meera looking up, clear space on the left, 3D animation look', pinnedComment: 'What was your first kite like?',
    videoLanguage: 'English', category: 'Film & Animation', madeForKids: 'no', madeForKidsReason: 'A general story for all ages.', aiDisclosure: 'required', aiDisclosureReason: 'The characters look realistic in places.',
  });
};

test('step 6: the chapters are calculated, the file is in the generators layout and the checker is satisfied', async () => {
  const { chapterLines, youtubeToText, descriptionOf, youtubeOf, extrasIssues, packageWithExtras } = await import('./extras.ts');
  const run = await youtubeRun();
  assert.deepEqual(chapterLines(run).map((c) => `${c.time} ${c.title}`), ['00:00 Part A', '00:16 Part B', '00:40 Part C', '00:56 Part D']);
  const desc = descriptionOf(run, youtubeOf(run));
  assert.match(desc, /Chapters:\n00:00 Part A\n00:16 Part B/);
  assert.match(desc, /Sources:\nhttps:\/\/en\.wikipedia\.org\/wiki\/Kite/);
  assert.match(desc, /#Kites #Wind #ShortStory$/);
  const text = youtubeToText(run);
  assert.match(text, /^# YouTube metadata — Why Kites Fly\n\n## Titles\n\n```\n1\. Why Kites Fly \| A Short Story/);
  assert.match(text, /basedOnShot: 1\nreferences: CH-MEERA/);
  assert.match(text, /## To decide by hand\n\n- The chapter times are calculated/);
  assert.deepEqual(extrasIssues(run, ctx).filter((i) => i.level === 'error'), []);
  assert.ok(packageWithExtras(run).youtube);
});

test('step 6: the generators rules on the file show on the screen', async () => {
  const { extrasIssues, withYoutube, youtubeOf } = await import('./extras.ts');
  const run = await youtubeRun();
  const y = youtubeOf(run);
  const texts = (next: Partial<typeof y>) => extrasIssues(withYoutube(run, { ...y, ...next }), ctx).filter((i) => i.level === 'error').map((i) => i.text);
  assert.ok(texts({ titles: ['a', 'b', 'x'.repeat(101)] }).some((t) => /title 3 is 101 characters/.test(t)));
  assert.ok(texts({ thumbnailShot: 99 }).some((t) => /basedOnShot '99'/.test(t)));
  assert.ok(texts({ thumbnailText: '' }).some((t) => /thumbnailText is empty/.test(t)));
  assert.ok(texts({ hashtags: Array.from({ length: 61 }, (_, i) => `#t${i}`) }).some((t) => /61 hashtags/.test(t)));
  assert.ok(texts({ caution: 'See https://example.org/nope for more' }).some((t) => /link not in bible §14/.test(t)));
  const none = extrasIssues({ ...run, extras: null }, ctx);
  assert.match(none[0].text, /not written yet/);
});

test('step 6: reading an answer keeps to the lists', async () => {
  const { mergeAiYoutube, draftYoutubeWithAi, buildYoutubePrompt } = await import('./extras.ts');
  const run = await youtubeRun();
  const { youtube, ignored } = mergeAiYoutube(run, {
    titles: ['One', 'Two'], recommended: 2, intro: 'Intro.', hashtags: ['Kites', '#two words', '#a', '#b', '#c', '#d', '#e'], tags: ['Wind', 'wind', '#Kite'], thumbnailShot: 500, thumbnailRefs: ['ch-meera', 'CH-GHOST'],
    madeForKids: 'maybe', aiDisclosure: 'always', videoLanguage: 'Hindi',
  });
  assert.deepEqual(youtube.titles, ['Why Kites Fly | A Short Story', 'The Wind and the Kite', 'A Girl and Her Kite'], 'two titles are not three');
  assert.equal(youtube.recommended, 2);
  assert.deepEqual(youtube.hashtags, ['#Kites', '#twowords', '#a', '#b', '#c']);
  assert.deepEqual(youtube.tags, ['wind', 'kite']);
  assert.equal(youtube.thumbnailShot, 1, 'an unknown shot leaves the old one');
  assert.deepEqual(youtube.thumbnailRefs, ['CH-MEERA']);
  assert.equal(youtube.madeForKids, 'no');
  assert.equal(youtube.aiDisclosure, 'required');
  assert.equal(youtube.videoLanguage, 'Hindi');
  assert.ok(ignored.some((t) => /2 titles/.test(t)) && ignored.some((t) => /CH-GHOST/.test(t)) && ignored.some((t) => /maybe/.test(t)) && ignored.some((t) => /always/.test(t)));
  const prompt = buildYoutubePrompt(run, { niche });
  assert.match(prompt, /00:16 Part B/);
  assert.match(prompt, /CH-MEERA/);
  const reply = JSON.stringify({ titles: ['a', 'b', 'c'], intro: 'x', tags: ['t'] });
  assert.equal((await draftYoutubeWithAi(async () => reply, run, { niche })).youtube.titles[1], 'b');
  await assert.rejects(draftYoutubeWithAi(async () => 'nope', run, { niche }), /did not return JSON/);
  await assert.rejects(draftYoutubeWithAi(async () => '{}', run, { niche }), /changed nothing/);
});

test('step 6: approve and reopen; the package carries the YouTube file', async () => {
  const { approveExtras, reopenExtras } = await import('./extras.ts');
  const { packageFiles, packageReport, YOUTUBE_NAME } = await import('./package.ts');
  const run = await youtubeRun();
  assert.deepEqual(packageFiles(run).map((f) => f.name).slice(-2), ['5_Shots.md', YOUTUBE_NAME]);
  assert.deepEqual(packageReport(run, ctx).errors, []);
  const done = approveExtras(run, ctx);
  assert.deepEqual(done.approved, [1, 2, 3, 4, 5, 6]);
  assert.equal(reopenExtras(done).approved.includes(6), false);
  assert.equal(reopenShots(done).approved.includes(6), false);
  assert.throws(() => approveExtras({ ...run, approved: [1, 2, 3, 4] }, ctx), /Approve steps 1 to 5/);
  assert.throws(() => approveExtras({ ...run, extras: { youtube: { ...run.extras!.youtube!, thumbnailText: '' } } }, ctx), /still has errors/);
  assert.throws(() => approveExtras({ ...run, extras: { youtube: { ...run.extras!.youtube!, titles: ['a', '', ''] } } }, ctx), /still has errors/);
  const without = { ...run, extras: null, brief: { ...run.brief, extras: 'none' } };
  assert.equal(packageFiles(without).length, 5);
  assert.ok(approveExtras(without, ctx), 'no YouTube asked for: nothing to check');
});

// ---- step 7: import into the open project ---------------------------------------------------------------------------------

const emptyProject = async () => {
  const state = { storyBible: { logline: '', characters: [], plotBeats: '', script: '' } as never, references: [], shotPrompts: [], sceneWall: null };
  return state as import('../services/projectPackage.ts').ProjectPackageState;
};

test('step 7: the preview reads the package the way the folder import does and says what an empty project gets', async () => {
  const { previewImport, importReady } = await import('./importStep.ts');
  const run = await youtubeRun();
  assert.equal(importReady(run), true);
  const preview = previewImport(run, await emptyProject());
  assert.ok(preview.summary.shots > 0);
  assert.equal(preview.summary.updatedShots, 0);
  assert.equal(preview.summary.newShots, preview.summary.shots);
  assert.equal(preview.projectHasContent, false);
  assert.deepEqual(preview.summary.overwrites, []);
  assert.ok(preview.summary.characters >= 1);
  assert.ok(preview.pkg.story.publishDetails, 'the YouTube file is read too');
});

test('step 7: the import writes shots, references, the script and the title into the project state', async () => {
  const { applyImport, previewImport } = await import('./importStep.ts');
  const run = await youtubeRun();
  const state = await emptyProject();
  const result = applyImport(run, state);
  const preview = previewImport(run, state);
  assert.equal(result.state.shotPrompts.length, preview.summary.shots);
  assert.ok(result.state.references.length >= preview.summary.characters);
  assert.ok(result.state.storyBible.script.trim().length > 20);
  assert.ok(result.state.storyBible.title);
});

test('step 7: a second import merges by shot number and name; nothing doubles and the preview says so', async () => {
  const { applyImport, previewImport } = await import('./importStep.ts');
  const run = await youtubeRun();
  const first = applyImport(run, await emptyProject());
  const again = previewImport(run, first.state);
  assert.equal(again.projectHasContent, true);
  assert.equal(again.summary.newShots, 0);
  assert.equal(again.summary.updatedShots, again.summary.shots);
  assert.equal(again.summary.newReferences, 0);
  const second = applyImport(run, first.state);
  assert.equal(second.state.shotPrompts.length, first.state.shotPrompts.length);
  assert.equal(second.state.references.length, first.state.references.length);
});

test('step 7: a project with another title is told it will be replaced', async () => {
  const { previewImport } = await import('./importStep.ts');
  const run = await youtubeRun();
  const state = await emptyProject();
  const other = { ...state, storyBible: { ...state.storyBible, title: 'Something else', script: 'An older script of the project.' } };
  const preview = previewImport(run, other);
  assert.ok(preview.summary.overwrites.some((entry) => entry.field === 'title' && entry.before === 'Something else'));
  assert.equal(preview.summary.replacesScript, true);
  assert.equal(preview.projectHasContent, true);
});

test('step 7: approve, reopen, and every earlier reopen takes the import back too', async () => {
  const { approveImport, reopenImport, importReady } = await import('./importStep.ts');
  const { reopenCheck } = await import('./package.ts');
  const { reopenExtras, approveExtras } = await import('./extras.ts');
  const run = await youtubeRun();
  const record = { at: '2026-11-29T00:00:00Z', projectName: 'Kites', shots: 12, scenes: 4, references: 3, scriptWords: 200 };
  const done = approveImport(approveExtras(run, ctx), record);
  assert.deepEqual(done.approved, [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(done.projectImport, record);
  const reopened = reopenImport(done);
  assert.deepEqual(reopened.approved, [1, 2, 3, 4, 5, 6]);
  assert.equal(reopened.projectImport, null);
  assert.equal(reopenExtras(done).approved.includes(7), false);
  assert.equal(reopenCheck(done).approved.includes(7), false);
  assert.equal(reopenShots(done).approved.includes(7), false);
  // The extras are optional: the import opens after step 5 alone.
  assert.equal(importReady({ ...run, approved: [1, 2, 3, 4, 5] }), true);
  assert.equal(importReady({ ...run, approved: [1, 2, 3, 4] }), false);
  assert.throws(() => approveImport({ ...run, approved: [1, 2, 3, 4] }, record), /Approve steps 1 to 5/);
  assert.throws(() => approveImport({ ...run, approved: [1, 2, 3, 4] }, record), /Approve steps 1 to 5/);
});

test('step 7: the import refuses a run whose package is not approved', async () => {
  const { applyImport } = await import('./importStep.ts');
  const run = await youtubeRun();
  assert.throws(() => applyImport({ ...run, approved: [1, 2, 3, 4] }, { storyBible: { logline: '', characters: [], plotBeats: '', script: '' } as never, references: [], shotPrompts: [], sceneWall: null }), /Approve steps 1 to 5/);
});

test('the shot-writing prompt carries the camera rules block once, and it is short', () => {
  const prompt = buildShotsPrompt(scriptedRun(), 0, aiContext);
  assert.equal(prompt.split(CAMERA_RULES_BLOCK).length - 1, 1);
  assert.ok(CAMERA_RULES_BLOCK.length < 900);
});

// ---- publishing: the YouTube extra reaches the project and the Publishing tab -------------------------------------------------

test('publishing: step 7 stores the YouTube extra in the project and the tab rows show every field with its reasons', async () => {
  const { applyImport } = await import('./importStep.ts');
  const { publishingRows, hasPublishing } = await import('./publishing.ts');
  const run = await youtubeRun();
  const state = await emptyProject();
  assert.equal(hasPublishing((state.storyBible as { publishDetails?: never }).publishDetails), false, 'an old project has none');
  const stored = applyImport(run, state).state.storyBible.publishDetails;
  assert.ok(stored, 'saved with the project data');
  assert.equal(hasPublishing(stored), true);
  const rows = publishingRows(stored!);
  const row = (id: string) => rows.find((entry) => entry.id === id);
  assert.equal(row('title-1')!.label, 'Title 1 (recommended)');
  assert.equal(row('title-2')!.label, 'Title 2');
  assert.equal(row('reason')!.value, 'Plain and true.');
  assert.match(row('description')!.value, /Chapters:\n00:00 Part A/);
  assert.match(row('tags')!.value, /why kites fly, kite story/);
  assert.equal(row('thumbnail-text')!.copy, 'Why Kites Fly');
  assert.match(row('thumbnail-prompt')!.value, /clear space on the left/);
  assert.equal(row('pinned')!.value, 'What was your first kite like?');
  assert.equal(row('category')!.value, 'Film & Animation');
  assert.equal(row('kids')!.value, 'no');
  assert.equal(row('kids')!.note, 'A general story for all ages.');
  assert.equal(row('ai')!.value, 'required');
  assert.equal(row('ai')!.note, 'The characters look realistic in places.');
  assert.match(stored!.toDecide!.join(' '), /chapter times are calculated/);
});

test('publishing: a run without the YouTube extra leaves the project as it was', async () => {
  const { applyImport } = await import('./importStep.ts');
  const run = await youtubeRun();
  const without = { ...run, extras: null, brief: { ...run.brief, extras: 'none' } };
  assert.equal(applyImport(without, await emptyProject()).state.storyBible.publishDetails, undefined);
});

test('publishing: step 6 lists the extras with their state, step 7 names the target', async () => {
  const { extrasList, importTarget } = await import('./publishing.ts');
  const { approveExtras } = await import('./extras.ts');
  const run = await youtubeRun();
  assert.deepEqual(extrasList(run), [{ id: 'youtube', name: 'YouTube', status: 'draft' }]);
  assert.equal(extrasList(approveExtras(run, ctx))[0].status, 'approved');
  assert.equal(extrasList({ ...run, extras: null, brief: { ...run.brief, extras: 'none' } })[0].status, 'not asked for');
  assert.equal(extrasList({ ...run, extras: { youtube: null }, brief: { ...run.brief, extras: 'youtube' } })[0].status, 'not started');
  assert.equal(importTarget(false).mode, 'new');
  assert.equal(importTarget(true).mode, 'update');
});

test('a replaced preset id is rewritten before the check, so its warning goes away and the check wording is not touched', () => {
  const run = writtenRun();
  const before = shotsIssues(run, ctx).filter((issue) => /lightingPresetId 'golden_hour'/.test(issue.text));
  assert.ok(before.length > 0, 'the unknown lighting id is flagged without an alias');
  assert.match(before[0].text, /is not in PRESET_IDS\.md/);
  assert.equal(shotsIssues(run, { ...ctx, presetAliases: { golden_hour: 'golden' } }).filter((issue) => /golden_hour/.test(issue.text)).length, 0);
  assert.equal(Object.values(shotsOf(run).drafts)[0].lighting, 'golden_hour', 'the run itself is not changed');
  assert.ok(shotsIssues(run, { ...ctx, presetAliases: { golden_hour: 'not-a-real-id' } }).some((issue) => /golden_hour/.test(issue.text)), 'an alias to an id the list does not have is ignored');
});

test('the package files and the shots text write the replaced preset id; without an alias nothing changes', async () => {
  const { packageFiles } = await import('./package.ts');
  const run = writtenRun();
  const plain = shotsToText(run);
  assert.match(plain, /lightingPresetId: golden_hour/);
  const aliases = { golden_hour: 'golden' };
  const aliased = shotsToText(run, aliases);
  assert.match(aliased, /lightingPresetId: golden\b/);
  assert.doesNotMatch(aliased, /golden_hour/);
  assert.equal(shotsToText(run, {}), plain, 'no alias, same text');
  assert.equal(shotsToText(run, { other_id: 'studio' }), plain, 'an alias that matches nothing, same text');
  const shotsFile = (files: Array<{ name: string; text: string }>) => files.find((file) => file.name === '5_Shots.md')!.text;
  assert.equal(shotsFile(packageFiles(run)), plain);
  assert.equal(shotsFile(packageFiles(run, aliases)), aliased);
  assert.equal(packageFiles(run, aliases).filter((file) => file.name !== '5_Shots.md').map((file) => file.text).join(), packageFiles(run).filter((file) => file.name !== '5_Shots.md').map((file) => file.text).join(), 'only the shots file changes');
  assert.equal(Object.values(shotsOf(run).drafts)[0].lighting, 'golden_hour', 'the run itself is not changed');
});
