import test from 'node:test';
import assert from 'node:assert/strict';
import { nextAction } from './agentRoute.ts';
import { approveBrief, createRun, type RunLibrary } from './brief.ts';
import { NO_CHARACTERS_NOTE, bibleOf, defaultBible, draftBibleSection, mergeAiSection, withBible } from './bible.ts';
import { approveResearch, withResearch } from './research.ts';
import { DEFAULT_FRAME_RULES, type Bible, type Niche, type Run, type Structure } from './types.ts';

// APP-289: a film told by the narrator alone has no character besides the narrator. The model's empty answer is then right, and Run all must go on.

const stamp = { origin: 'import' as const, edited: false, createdAt: '', updatedAt: '' };
const niche: Niche = { ...stamp, id: 'History_Archaeology', name: 'History and Archaeology', defaultStructureId: 'Story_Arc', sections: { useWhen: [], must: ['Label what is fact.'], never: ['No invented words.'], research: [], bible: [], script: [], shots: [] } } as unknown as Niche;
const structure: Structure = { ...stamp, id: 'Story_Arc', name: 'Story arc', description: '', alsoSuggestedFor: [], beats: [
  { name: 'Hook', shareMin: 4, shareMax: 5, chapters: '1', card: 'none', mustDo: '' }, { name: 'Close', shareMin: 5, shareMax: 6, chapters: '1', card: 'end', mustDo: '' }] };
const lib: RunLibrary = { niches: [niche], structures: [structure], styles: [], frameRules: DEFAULT_FRAME_RULES };

const show = (extra: Array<{ what: string; kind: 'character' | 'environment' | 'prop' }> = []) => [
  { what: 'Qutb complex, Delhi', kind: 'environment' as const, why: 'where it stands', facts: [] },
  { what: 'Iron Pillar surface', kind: 'prop' as const, why: 'the evidence', facts: [] },
  ...extra.map((item) => ({ ...item, why: 'listed', facts: [] })),
];

/** A run whose research is approved and whose bible has the world and a place, so characters is the next section. */
const narratorOnlyRun = (extra: Array<{ what: string; kind: 'character' | 'environment' | 'prop' }> = []): Run => {
  let run = createRun('Why the Iron Pillar of Delhi does not rust', 'History_Archaeology', 'run-all', lib);
  Object.assign(run.brief, { promise: 'The viewer knows why', audience: 'Curious adults', visualStyle: 'engraving look', tone: 'calm', lengthSeconds: '64', productionFormat: 'explainer', aspectRatio: '16:9', narratorVoice: 'man' });
  run = approveBrief(run, lib);
  run = withResearch(run, {
    question: 'Why?', sources: [{ id: 'S1', url: 'https://en.wikipedia.org/wiki/Iron_pillar_of_Delhi', title: 'Iron pillar page', type: 'reference', why: 'ref', tags: 'iron', checked: true }],
    facts: [{ id: 'F1', fact: 'The pillar corrodes slowly.', sources: ['S1'], confidence: 'medium', notes: '' }], disputed: [], doNotClaim: ['x'], terms: [], show: show(extra), openItems: [],
  });
  run = approveResearch(run);
  const bible: Bible = defaultBible(run);
  Object.assign(bible.universe, { universeName: 'The pillar today' });
  Object.assign(bible.dna, { directorMode: 'documentary' });
  bible.places = [{ id: 'ENV-QUTB', name: 'Qutb complex, Delhi', description: 'A courtyard.', prompt: 'an empty courtyard of old stone', timeOfDay: 'day' }];
  return withBible(run, bible);
};

const context = { niche, structure };
const none = async () => JSON.stringify({ characters: [] });

test('an empty characters answer is accepted for a film with only a narrator, and the bible says so', async () => {
  const run = narratorOnlyRun();
  const result = await draftBibleSection(none, 'characters', run, context);
  assert.equal(result.bible.charactersNone, true);
  assert.deepEqual(result.bible.characters.map((c) => c.id), ['CH-NARRATOR']);
  assert.deepEqual(result.ignored, [NO_CHARACTERS_NOTE]);
  assert.equal(bibleOf(run).charactersNone, undefined, 'the run itself is untouched until the caller saves the result');
});

test('an answer that holds only the narrator counts as none too', async () => {
  const run = narratorOnlyRun();
  const ask = async () => JSON.stringify({ characters: [{ name: 'Narrator', description: 'The voice.', prompt: 'a voice' }] });
  const result = await draftBibleSection(ask, 'characters', run, context);
  assert.equal(result.bible.charactersNone, true);
});

test('it stays a failure when the research shows a character, when the film has no narrator, or when a written character was refused', async () => {
  const withCharacter = narratorOnlyRun([{ what: 'Meera', kind: 'character' }]);
  await assert.rejects(() => draftBibleSection(none, 'characters', withCharacter, context), /nothing usable/);
  const noNarrator = narratorOnlyRun();
  noNarrator.brief.narratorSetup = 'characters only';
  await assert.rejects(() => draftBibleSection(none, 'characters', noNarrator, context), /nothing usable/);
  const refused = async () => JSON.stringify({ characters: [{ name: 'Smith', description: '', prompt: '' }] });
  await assert.rejects(() => draftBibleSection(refused, 'characters', narratorOnlyRun(), context), /nothing usable/);
  await assert.rejects(() => draftBibleSection(async () => JSON.stringify({ places: [] }), 'characters', narratorOnlyRun(), context), /nothing usable/);
});

test('an empty answer never wipes characters that are already written', async () => {
  const run = narratorOnlyRun();
  const written = await draftBibleSection(async () => JSON.stringify({ characters: [{ name: 'Smith', description: 'A smith of about forty years old.', prompt: 'one smith alone on a plain background' }] }), 'characters', run, context);
  assert.ok(written.bible.characters.some((c) => c.id !== 'CH-NARRATOR'));
  await assert.rejects(() => draftBibleSection(none, 'characters', withBible(run, written.bible), context), /nothing usable/);
});

test('the note goes away when real characters are written later', () => {
  const flagged: Bible = { ...defaultBible(narratorOnlyRun()), charactersNone: true };
  const merged = mergeAiSection(flagged, 'characters', { characters: [{ name: 'Smith', description: 'A smith of about forty years old.', prompt: 'one smith alone on a plain background' }] }, narratorOnlyRun().brief);
  assert.ok(merged.bible.characters.some((c) => c.id !== 'CH-NARRATOR'));
  assert.equal(merged.bible.charactersNone, undefined);
});

test('Run all asks for the characters until the model has said there are none, then moves to the props', async () => {
  const run = narratorOnlyRun();
  const before = nextAction(run);
  assert.equal(before.action, 'draft');
  assert.equal((before as { step: string }).step, 'bible:characters');
  const result = await draftBibleSection(none, 'characters', run, context);
  const after = nextAction(withBible(run, result.bible));
  assert.equal(after.action, 'draft');
  assert.equal((after as { step: string }).step, 'bible:props', 'characters is done, the props are next');
});
