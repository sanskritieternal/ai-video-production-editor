import test from 'node:test';
import assert from 'node:assert/strict';
import { codeFor } from './bible.ts';
import { createRun } from './brief.ts';
import { applyFix, fixAll, fixCardSources, fixFor, fixGlossary, fixSound, fixTitles, shortMeaning, shortTitle } from './fixes.ts';
import { researchOf, withResearch } from './research.ts';
import { startScript, withScript } from './script.ts';
import { emptyDraft, shotPlan, shotsOf, withShots } from './shots.ts';
import { bibleOf, defaultBible, withBible } from './bible.ts';
import { DEFAULT_FRAME_RULES, type Run } from './types.ts';

// APP-290: the warnings a real model leaves in step 5 that now have a repair without a model.

const structure = { id: 'S', name: 'S', description: '', alsoSuggestedFor: [], origin: 'import', edited: false, createdAt: '', updatedAt: '', beats: [
  { name: 'Hook', shareMin: 4, shareMax: 50, chapters: '1', card: 'title', mustDo: '' }, { name: 'Close', shareMin: 5, shareMax: 60, chapters: '1', card: 'banner', mustDo: '' }] } as never;
const lib = { niches: [], structures: [structure], styles: [], frameRules: DEFAULT_FRAME_RULES };
const words = (n: number, w = 'word'): string => Array.from({ length: n }, (_, i) => `${w}${i}`).join(' ');

const filmWithCard = (): Run => {
  let run = createRun('t', 'General', 'step-by-step', lib);
  Object.assign(run.brief, { lengthSeconds: '120', secondsPerShot: '8', productionFormat: 'explainer', structure: 'S', titleCardSeconds: '8', bannerSeconds: '8', cardNarration: 'on' });
  run.snapshots = { ...run.snapshots, structure } as never;
  run = withResearch(run, { ...researchOf(run), sources: [
    { id: 'S1', url: 'https://a.example/one', title: 'One', type: 'reference', why: 'w', tags: 'a', checked: true },
    { id: 'S2', url: 'https://b.example/two', title: 'Two', type: 'reference', why: 'w', tags: 'b', checked: false }],
  facts: [{ id: 'F1', fact: 'f', sources: ['S1', 'S2'], confidence: 'medium', notes: '' }] });
  const script = startScript(run);
  script.scenes = [{ chapter: 0, slugline: 'EXT. A - DAY', action: 'x', environment: '', characters: [], facts: ['F1'], shots: 2, lines: [{ speaker: 'NARRATOR (V.O.)', text: 'One.' }, { speaker: 'NARRATOR (V.O.)', text: 'Two.' }] }];
  return withScript(run, script);
};

test('each new message gets its repair', () => {
  assert.deepEqual(fixFor('S05-01: has narration but cites no source'), { kind: 'card-sources', target: 'S05-01', ai: false });
  assert.deepEqual(fixFor("5_Shots.md S10-01: the preview line after the title may state a fact; list its sources under 'Sources cited by this shot' (a line 'No factual claim' if it states none)"), { kind: 'card-sources', target: 'S10-01', ai: false });
  assert.equal(fixFor("5_Shots.md: 4 narrated shots have both 'Sound - Music cue' and 'Sound - SFX / ambience' blank (S60-01, S61-01); the app now reads both fields")?.kind, 'sound');
  assert.equal(fixFor("3_Production_Bible.md §14: source title 'The Iron Pillar of Delhi and its Sanskri' should be about 3-10 words")?.kind, 'titles');
  assert.deepEqual(fixFor("3_Production_Bible.md §4 glossary: meaning of 'Phosphorus' is over 25 words"), { kind: 'glossary', target: 'Phosphorus', ai: false });
});

test('a long source title and a long glossary meaning are cut to a label and a sentence', () => {
  const title = 'R. Balasubramaniam and A. V. Ramesh Kumar, Characterization of Delhi iron pillar rust by X-ray diffraction, Fourier transform infrared spectroscopy and Mossbauer spectroscopy';
  assert.equal(shortTitle(title).split(/\s+/).length <= 10, true);
  assert.equal(shortTitle('A short title is kept'), 'A short title is kept');
  assert.equal(shortTitle(words(14)).split(/\s+/).length, 10);
  assert.equal(shortMeaning(`A short first sentence. ${words(30)}.`), 'A short first sentence.');
  assert.equal(shortMeaning(words(40)).split(/\s+/).length, 25);
  let run = createRun('t', 'General', 'step-by-step', lib);
  run = withResearch(run, { ...researchOf(run), sources: [{ id: 'S1', url: 'https://a.example', title, type: 'reference', why: 'w', tags: 'a', checked: true }] });
  assert.equal(fixTitles(run).changed, 1);
  assert.equal(fixTitles(fixTitles(run).run).changed, 0, 'a second pass changes nothing');
  const bible = { ...defaultBible(run), glossary: [{ term: 'Phosphorus', meaning: words(40) }] };
  const fixed = fixGlossary(withBible(run, bible), 'Phosphorus');
  assert.equal(fixed.changed, true);
  assert.equal(bibleOf(fixed.run).glossary[0].meaning.split(/\s+/).length, 25);
  assert.equal(fixGlossary(fixed.run, 'Phosphorus').changed, false);
});

test('a card cites the opened sources of its chapter, or says no factual claim', () => {
  const run = filmWithCard();
  const card = shotPlan(run).find((s) => s.kind !== 'narrated');
  assert.ok(card, `the film has a card: ${shotPlan(run).map((s) => s.kind).join(',')}`);
  const fixed = fixCardSources(run, card.label);
  assert.equal(fixed.changed, true);
  assert.equal(shotsOf(fixed.run).drafts[card.key].sources, 'https://a.example/one | One | a', 'only the opened source with a link');
  const none = withScript(run, { ...(run.script as never), scenes: (run.script as { scenes: Array<{ facts: string[] }> }).scenes.map((s) => ({ ...s, facts: [] })) } as never);
  assert.equal(shotsOf(fixCardSources(none, card.label).run).drafts[card.key].sources, 'No factual claim');
  assert.equal(fixCardSources(fixed.run, card.label).changed, false, 'the same repair twice changes nothing');
});

test('a narrated shot with no cue carries on the music of the shot before it', () => {
  let run = filmWithCard();
  const narrated = shotPlan(run).filter((s) => s.kind === 'narrated');
  const drafts: Record<string, ReturnType<typeof emptyDraft>> = {};
  narrated.forEach((s, i) => { drafts[s.key] = { ...emptyDraft(), prompt: 'p', music: i === 0 ? 'soft flute' : '' }; });
  run = withShots(run, { ...shotsOf(run), drafts });
  const fixed = fixSound(run);
  assert.equal(fixed.changed, 1);
  assert.equal(shotsOf(fixed.run).drafts[narrated[1].key].music, 'soft flute');
  assert.equal(fixSound(fixed.run).changed, 0);
});

test('Fix all applies the new repairs without a model', async () => {
  const run = filmWithCard();
  const card = shotPlan(run).find((s) => s.kind !== 'narrated')!;
  const result = await fixAll(null, run, [`S0-01: has narration but cites no source`.replace('S0-01', card.label)]);
  assert.equal(result.failure, null);
  assert.equal(result.notes.length, 1);
  assert.equal((await applyFix(null, run, { kind: 'titles', target: '', ai: false })).note, 'No title to change.');
});

test('a cut code never ends on a small word', () => {
  assert.equal(codeFor('PROP', 'Sanskrit inscription on the pillar', []), 'PROP-SANSKRIT-INSCRIPTION');
  assert.equal(codeFor('PROP', 'Iron Pillar surface', []), 'PROP-IRON-PILLAR-SURFACE', 'a short name is untouched');
  assert.equal(codeFor('PROP', 'Of the on', []), 'PROP-OF-THE-ON', 'short names keep their small words');
});
