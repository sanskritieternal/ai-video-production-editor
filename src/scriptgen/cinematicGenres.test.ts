// C-035 (APP-536): the Library ships niches and structures for cinematic genres, each with rules, camera notes and a default structure, and a Library
// seeded before them gets them once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import type { ImportBundle } from './importers.ts';
import { structureSaveProblems } from './libraryEdit.ts';
import { createRun } from './brief.ts';
import { CINEMATIC_GENRE_IDS, addCinematicGenresIfNeeded, seedLibraryIfEmpty } from './seed.ts';
import { nicheCameraNotes } from './sidePanel.ts';
import { buildShotsPrompt, type ShotsAiContext } from './shots.ts';
import { createMemoryBackend, createScriptGenStore } from './store.ts';
import { scriptedRun } from './testRun.ts';
import { DEFAULT_FRAME_RULES, type Niche } from './types.ts';

const seed = JSON.parse(readFileSync(new URL('./seed/librarySeed.json', import.meta.url), 'utf8')) as ImportBundle;
const nicheOf = (id: string): Niche => seed.niches.find((niche) => niche.id === id)!;

test('the seed has a niche for each cinematic genre, with must, never, camera notes and a default structure that exists', () => {
  assert.deepEqual(CINEMATIC_GENRE_IDS, ['Horror', 'Thriller', 'Romance', 'Comedy', 'Action', 'Mystery', 'Music_Video', 'Anime']);
  const structureIds = new Set(seed.structures.map((structure) => structure.id));
  for (const id of CINEMATIC_GENRE_IDS) {
    const niche = nicheOf(id);
    assert.ok(niche, `${id} is in the seed`);
    assert.ok(niche.sections.useWhen.length >= 1, `${id}: useWhen`);
    assert.ok(niche.sections.must.length >= 3, `${id}: must`);
    assert.ok(niche.sections.never.length >= 3, `${id}: never`);
    assert.ok(niche.sections.checklist.length >= 3, `${id}: checklist`);
    assert.ok(nicheCameraNotes(niche).length >= 3, `${id}: camera notes`);
    assert.ok(niche.defaultStructureId && structureIds.has(niche.defaultStructureId), `${id}: default structure ${niche.defaultStructureId} exists`);
    assert.ok(niche.sections.scriptAndShots.some((line) => line.includes(`\`${niche.defaultStructureId}\``)), `${id}: the script rules name the default structure`);
    assert.ok(niche.sections.bible.every((line) => /^§\d+ /.test(line)), `${id}: every bible rule starts with its section`);
  }
});

test('every new structure passes the Library editor\'s own checks and has a closing end card', () => {
  for (const id of CINEMATIC_GENRE_IDS) {
    const structure = seed.structures.find((entry) => entry.id === nicheOf(id).defaultStructureId)!;
    assert.deepEqual(structureSaveProblems(structure.beats), [], `${structure.id}: ${structureSaveProblems(structure.beats).join('; ')}`);
    assert.ok(structure.beats.length >= 7, `${structure.id}: beats`);
    assert.equal(structure.beats[structure.beats.length - 1].card, 'end', `${structure.id} closes with the end card`);
    assert.ok(structure.alsoSuggestedFor.includes(id));
  }
});

test('the ids of the seed are still unique and the old niches and structures are all still there', () => {
  assert.equal(new Set(seed.niches.map((niche) => niche.id)).size, seed.niches.length);
  assert.equal(new Set(seed.structures.map((structure) => structure.id)).size, seed.structures.length);
  assert.equal(seed.niches.length, 26 + 8);
  assert.equal(seed.structures.length, 22 + 8);
  for (const id of ['Sanatan', 'Cartoon', 'Security_Crime']) assert.ok(nicheOf(id));
});

test('a run with niche horror gets the horror camera notes in the shots prompt, and its default structure', () => {
  const library = { niches: seed.niches, structures: seed.structures, styles: [], frameRules: DEFAULT_FRAME_RULES };
  const fresh = createRun('A lighthouse that calls the fishermen home', 'Horror', 'step-by-step', library);
  assert.equal(fresh.brief.niche, 'Horror');
  assert.equal(fresh.brief.structure, 'Horror_Arc', 'the brief starts with the genre\'s default structure');
  const horror = nicheOf('Horror');
  const prompt = buildShotsPrompt(scriptedRun(), 0, { niche: horror } as ShotsAiContext);
  assert.match(prompt, /Niche \(Horror\) rules for the script and shots/);
  assert.match(prompt, /### Camera notes/);
  assert.match(prompt, /Locked or very slow push-in on a doorway/);
});

test('a Library seeded before the genres gets the missing ones once, never over an item with the same id, and an emptied Library stays empty', async () => {
  const old: ImportBundle = { ...seed, niches: seed.niches.filter((niche) => !CINEMATIC_GENRE_IDS.includes(niche.id)), structures: seed.structures.filter((s) => !seed.niches.some((n) => CINEMATIC_GENRE_IDS.includes(n.id) && n.defaultStructureId === s.id)) };
  const store = createScriptGenStore(createMemoryBackend());
  await seedLibraryIfEmpty(store, async () => old);
  assert.equal((await store.niches.list()).length, 26);
  const mine = { ...nicheOf('Horror'), origin: 'manual' as const, edited: true, name: 'My own horror' };
  await store.niches.put(mine);
  const added = await addCinematicGenresIfNeeded(store, async () => seed);
  assert.deepEqual(added, { niches: 7, structures: 7 });
  const niches = await store.niches.list();
  assert.equal(niches.length, 26 + 8);
  assert.equal(niches.find((niche) => niche.id === 'Horror')!.name, 'My own horror', 'the person\'s own Horror is not replaced');
  assert.ok((await store.structures.list()).some((structure) => structure.id === 'Anime_Arc'));
  assert.deepEqual(await addCinematicGenresIfNeeded(store, async () => seed), { niches: 0, structures: 0 }, 'only once');
  assert.equal((await store.getSettings()).cinematicGenresAdded, true);

  const emptied = createScriptGenStore(createMemoryBackend());
  await seedLibraryIfEmpty(emptied, async () => old);
  for (const niche of await emptied.niches.list()) await emptied.niches.remove(niche.id);
  assert.deepEqual(await addCinematicGenresIfNeeded(emptied, async () => seed), { niches: 0, structures: 0 });
  assert.equal((await emptied.niches.list()).length, 0, 'a Library emptied by hand is not refilled');
});

test('a fresh install already has the genres, so adding them later adds nothing', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  await seedLibraryIfEmpty(store, async () => seed);
  assert.deepEqual(await addCinematicGenresIfNeeded(store, async () => seed), { niches: 0, structures: 0 });
});

test('a niche checklist reaches the shots prompt (audit C-010)', () => {
  const horror = nicheOf('Horror');
  assert.ok(horror.sections.checklist.length >= 3);
  const shots = buildShotsPrompt(scriptedRun(), 0, { niche: horror } as ShotsAiContext);
  assert.match(shots, /Check each of these before you answer \(Horror checklist\)/);
  assert.ok(shots.includes(`- ${horror.sections.checklist[0]}`));
  const without = buildShotsPrompt(scriptedRun(), 0, { niche: { ...horror, sections: { ...horror.sections, checklist: [] } } } as ShotsAiContext);
  assert.doesNotMatch(without, /Check each of these before you answer/);
});
