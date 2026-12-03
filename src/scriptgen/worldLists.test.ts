// Plan 48, slice 4 (APP-273): the World page: map regions, factions, places of the world, lore details, looks of the world, the story blend.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyProjectPackage, parseProjectPackage, type ProjectPackageState } from '../services/projectPackage.ts';
import { bibleJsonSchema, bibleOf, bibleToText, buildBiblePrompt, extrasOf, mergeAiSection, withBible } from './bible.ts';
import { packageOf } from './shots.ts';
import { scriptedRun } from './testRun.ts';
import type { Run } from './types.ts';

const withWorld = (): Run => {
  const run = scriptedRun();
  const bible = bibleOf(run);
  bible.universe.subGenre = 'heist, slow-burn mystery';
  bible.universe.lookStyleIds = 'Kite Dawn';
  bible.glossary = [{ term: 'Makara', meaning: 'the sun enters it', category: 'event', details: 'a festival day', visualCue: 'a gold sun over the rooftops', usage: 'It is Makara today.' }, { term: 'Plain', meaning: 'no extras' }];
  bible.world = {
    regions: [{ name: 'Old City', kind: 'city', summary: 'where the kites fly', climate: 'dry', terrain: 'rooftops', notes: '' }, { name: 'River Plain', kind: 'wildlands', summary: 's', climate: 'c', terrain: 't', notes: '' }],
    factions: [{ name: 'Kite Guild', archetype: 'guild', influence: 'high', leader: 'Meera', baseRegionId: 'Old City', agenda: 'keep the craft', beliefs: 'the wind is kind', allies: 'River folk', rivals: '', notes: 'saffron sashes' }],
    spots: [{ name: 'The Ghat Stairs', containerType: 'settlement', linkedRegionId: 'River Plain', biome: 'river bank', mood: 'calm', purpose: 'gathering', description: 'wide stone steps', hazards: 'slippery', resources: 'water', notes: 'warm stone' }],
    looks: [{ label: 'Kite Dawn', prompt: 'warm saffron light, flat paper colours', avoid: 'neon, text' }],
  };
  return withBible(run, bible);
};
const files = (run: Run) => { const f = packageOf(run); return [{ name: '3_Production_Bible.md', text: f.bible }, { name: '4_Script.txt', text: f.script }, { name: '5_Shots.md', text: f.shots }]; };
const emptyState = () => ({ storyBible: { logline: '', characters: [], plotBeats: '', script: '' } as never, references: [], shotPrompts: [], sceneWall: null }) as unknown as ProjectPackageState;

test('without a world the bible has none of the new tables or columns', () => {
  const text = bibleToText(bibleOf(scriptedRun()), extrasOf(scriptedRun()));
  assert.ok(!/^Regions:|^Factions:|Custom looks \(world\)|`meaning` \| `category`/m.test(text));
});

test('the bible writes the lists and the lore columns, and the importer reads every one', () => {
  const run = withWorld();
  const text = packageOf(run).bible;
  assert.match(text, /^Regions:$/m);
  assert.match(text, /^Factions:$/m);
  assert.match(text, /^Custom looks \(world\):$/m);
  assert.match(text, /\| `term` \| `meaning` \| `category` \| `details` \| `visualCue` \| `usage` \|/);
  const parsed = parseProjectPackage(files(run));
  const world = parsed.world as Record<string, any>;
  assert.equal(world.subGenre, 'heist, slow-burn mystery');
  assert.deepEqual(world.lookStyleIds, ['Kite Dawn']);
  assert.deepEqual(world.mapRegions.map((r: any) => [r.name, r.kind, r.climate]), [['Old City', 'city', 'dry'], ['River Plain', 'wildlands', 'c']]);
  assert.equal(world.factions[0].baseRegionId, 'Old City');
  assert.equal(world.factions[0].notes, 'saffron sashes');
  assert.deepEqual(world.environments.map((e: any) => [e.name, e.containerType, e.linkedRegionId, e.hazards]), [['The Ghat Stairs', 'settlement', 'River Plain', 'slippery']]);
  assert.deepEqual(world.customLooks, [{ label: 'Kite Dawn', prompt: 'warm saffron light, flat paper colours', avoid: 'neon, text' }]);
  assert.deepEqual(world.glossary[0], { term: 'Makara', meaning: 'the sun enters it', category: 'event', details: 'a festival day', visualCue: 'a gold sun over the rooftops', usage: 'It is Makara today.' });
  assert.deepEqual(parsed.warnings.filter((w) => /Region|Faction|World place|Glossary|category/i.test(w)), []);
});

test('the import links factions and places to regions, and the look labels to the custom looks', () => {
  const { state, report } = applyProjectPackage(emptyState(), parseProjectPackage(files(withWorld())));
  assert.deepEqual(report.skipped, []);
  const world = state.storyBible.worldbuilding!;
  const city = world.mapRegions.find((r) => r.name === 'Old City')!;
  assert.equal(world.factions[0].baseRegionId, city.id);
  assert.equal(world.environments[0].linkedRegionId, world.mapRegions.find((r) => r.name === 'River Plain')!.id);
  assert.equal(world.subGenre, 'heist, slow-burn mystery');
  assert.equal(world.customLooks![0].label, 'Kite Dawn');
  assert.deepEqual(world.lookStyleIds, [world.customLooks![0].id]);
  assert.equal(world.glossary.find((g) => g.term === 'Makara')!.category, 'event');
  assert.equal(world.glossary.find((g) => g.term === 'Plain')!.category, undefined);
});

test('a kind, type, category or region that the app does not have is said by the importer', () => {
  const run = withWorld();
  const bible = bibleOf(run);
  bible.world!.regions[0].kind = 'planet';
  bible.world!.factions[0].baseRegionId = 'Moon';
  bible.world!.spots[0].containerType = 'castle';
  bible.glossary[0].category = 'spell';
  const parsed = parseProjectPackage(files(withBible(run, bible)));
  for (const word of ['kind "planet"', 'base region "Moon"', 'type "castle"', 'category "spell"']) assert.ok(parsed.warnings.some((w) => w.includes(word)), word);
});

test('the world draft asks for the lists only when the story needs them, and the schema has them', () => {
  const run = scriptedRun();
  const prompt = buildBiblePrompt('world', run, { niche: null } as never);
  assert.match(prompt, /regions, factions, worldPlaces and customLooks: ONLY when the story turns on a world/);
  const schema = JSON.stringify(bibleJsonSchema('world'));
  for (const key of ['"regions"', '"factions"', '"worldPlaces"', '"customLooks"', '"visualCue"']) assert.ok(schema.includes(key), key);
});

test('reading the world answer: kinds, links, names and looks are checked, the rest is kept', () => {
  const run = scriptedRun();
  const answer = {
    title: 't', logline: 'l', universe: { universeName: 'U', subGenre: 'heist', lookStyleIds: 'Kite Dawn, Nope' }, dna: {},
    glossary: [{ term: 'Makara', meaning: 'm', category: 'event', details: 'd' }, { term: 'Bad', meaning: 'm', category: 'spell' }],
    regions: [{ name: 'Old City', kind: 'city' }, { name: 'Old City', kind: 'city' }, { name: 'Odd', kind: 'planet' }, { kind: 'city' }],
    factions: [{ name: 'Guild', baseRegionId: 'Old City' }, { name: 'Lost', baseRegionId: 'Moon' }],
    worldPlaces: [{ name: 'Stairs', containerType: 'castle', linkedRegionId: 'Old City' }],
    customLooks: [{ label: 'Kite Dawn', prompt: 'warm light', avoid: 'neon' }, { label: 'No prompt' }],
  };
  const merged = mergeAiSection(bibleOf(run), 'world', answer, run.brief);
  const world = merged.bible.world!;
  assert.deepEqual(world.regions.map((r) => [r.name, r.kind]), [['Old City', 'city'], ['Odd', 'continent']]);
  assert.deepEqual(world.factions.map((f) => [f.name, f.baseRegionId]), [['Guild', 'Old City'], ['Lost', '']]);
  assert.deepEqual(world.spots.map((s) => [s.name, s.containerType]), [['Stairs', 'region']]);
  assert.deepEqual(world.looks.map((l) => l.label), ['Kite Dawn']);
  assert.equal(merged.bible.universe.lookStyleIds, 'Kite Dawn');
  assert.equal(merged.bible.universe.subGenre, 'heist');
  assert.equal(merged.bible.glossary[0].category, 'event');
  assert.equal(merged.bible.glossary[1].category, undefined);
  for (const word of ['planet', 'the name is used twice', 'no name', 'Moon', 'castle', 'spell', 'needs a style text', 'lookStyleIds']) assert.ok(merged.ignored.some((l) => l.includes(word)), word);
});

test('an answer with no world lists leaves the lists as they were', () => {
  const run = withWorld();
  const merged = mergeAiSection(bibleOf(run), 'world', { title: 't', logline: 'l', universe: {}, dna: {} }, run.brief);
  assert.equal(merged.bible.world!.regions.length, 2);
  assert.equal(merged.bible.world!.looks[0].label, 'Kite Dawn');
});
