// APP-242, 243 and 244 (mockup review of 2026-12-03): a run is checked by its own copy of the structure, the brief writes the
// written look line of a style and variation, an older Library gets those lines once, and the wizard opens a run on the right step.
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { lookLineFor } from './brief.ts';
import { checkProject, contextForRun, contextFromLibrary, type CheckContext } from './checker/index.ts';
import { fillVariationLinesIfNeeded } from './seed.ts';
import { createMemoryBackend, createScriptGenStore } from './store.ts';
import { nicheName, openingStep } from './runList.ts';
import type { ImportBundle } from './importers.ts';
import { DEFAULT_FRAME_RULES, type Structure, type VisualStyle } from './types.ts';

const here = (path: string) => new URL(path, import.meta.url);
const stamp = { origin: 'import' as const, edited: false, createdAt: '', updatedAt: '' };

// ---- APP-242: the check reads the run's own copy ----------------------------------------------------------------------------

const structure = (id: string, shares: Array<[number, number]>): Structure => ({
  ...stamp, id, name: id, description: '', alsoSuggestedFor: [],
  beats: shares.map(([shareMin, shareMax], index) => ({ name: `Beat ${index + 1}`, shareMin, shareMax, chapters: '1', card: 'none' as const, mustDo: '' })),
});
const snapshotOf = (copy: Structure | null, minSeconds = 90) => ({ niche: null, structure: copy, frameRules: { ...DEFAULT_FRAME_RULES, minSeconds } });

test('a run is judged by the structure it froze, even when the Library edited or deleted it afterwards', () => {
  const frozen = structure('Festival', [[10, 20], [80, 90]]);
  const library = { niches: [{ id: 'Sanatan' }], structures: [{ id: 'Festival', beats: structure('Festival', [[1, 2]]).beats }, { id: 'List', beats: frozen.beats }], settings: { frameRules: { ...DEFAULT_FRAME_RULES, minSeconds: 200 } } };
  const run = { snapshots: snapshotOf(frozen, 75) };
  const ctx = contextForRun(run, library);
  assert.deepEqual(ctx.structures.find((entry) => entry.id === 'Festival')?.beats, frozen.beats, 'the copy of the run wins over the edited Library entry');
  assert.equal(ctx.frameMinSeconds, 75, 'the 90-second threshold of the run, not the Library\'s later value');
  const deleted = contextForRun(run, { ...library, structures: library.structures.filter((entry) => entry.id !== 'Festival') });
  assert.ok(deleted.structures.some((entry) => entry.id === 'Festival'), 'a structure deleted from the Library still checks an approved run');
  assert.equal(contextFromLibrary(library).frameMinSeconds, 200, 'the Library alone would have used its own value');
});

test('a run with no copy (an old run) is checked by the Library as before', () => {
  const library = { niches: [{ id: 'Sanatan' }], structures: [{ id: 'List', beats: structure('List', [[100, 100]]).beats }], settings: { frameRules: DEFAULT_FRAME_RULES } };
  assert.deepEqual(contextForRun({ snapshots: null }, library), contextFromLibrary(library));
  assert.deepEqual(contextForRun({}, library), contextFromLibrary(library));
  const noStructure = contextForRun({ snapshots: snapshotOf(null) }, library);
  assert.deepEqual(noStructure.structures, contextFromLibrary(library).structures);
});

test('the same project gives the same errors after the Library lost the structure, when the run keeps its copy', () => {
  const fixtures = (name: string) => {
    const read = (rel: string) => (existsSync(here(`./checker/fixtures/${name}/${rel}`)) ? readFileSync(here(`./checker/fixtures/${name}/${rel}`), 'utf8').replace(/\r\n?/g, '\n') : undefined);
    return { brief: read('1_Brief.md'), research: read('2_Research.md'), bible: read('3_Production_Bible.md'), script: read('4_Script.txt'), shots: read('5_Shots.md'), youtube: read('Extras/YouTube_Metadata.md') };
  };
  const lib = JSON.parse(readFileSync(here('./checker/fixtures/library.json'), 'utf8')) as { nicheIds: string[]; structures: CheckContext['structures']; frameMinSeconds: number };
  const files = fixtures('juno');
  const original: CheckContext = { nicheIds: lib.nicheIds, structures: lib.structures, frameMinSeconds: lib.frameMinSeconds };
  const before = checkProject(files, original);
  const used = lib.structures.find((entry) => new RegExp(`^structure:\\s*${entry.id}\\b`, 'm').test(files.brief || ''));
  assert.ok(used, 'the fixture names a structure of the library');
  // The Library later loses that structure.
  const emptied = { niches: lib.nicheIds.map((id) => ({ id })), structures: lib.structures.filter((entry) => entry.id !== used!.id), settings: { frameRules: { ...DEFAULT_FRAME_RULES, minSeconds: lib.frameMinSeconds } } };
  const live = checkProject(files, contextFromLibrary(emptied));
  assert.notDeepEqual(live.errors, before.errors, 'checking by the live Library changes the errors (the bug)');
  const copy = checkProject(files, contextForRun({ snapshots: { niche: null, structure: { ...stamp, id: used!.id, name: used!.id, description: '', alsoSuggestedFor: [], beats: used!.beats }, frameRules: { ...DEFAULT_FRAME_RULES, minSeconds: lib.frameMinSeconds } } }, emptied));
  assert.deepEqual(copy.errors, before.errors);
  assert.deepEqual(copy.warnings, before.warnings);
});

// ---- APP-243: the written look lines ----------------------------------------------------------------------------------------

const style = (extra: Partial<VisualStyle> = {}): VisualStyle => ({
  ...stamp, id: 'VS-01', name: 'Indian Miniature', group: 'Indian traditional', summary: '', line: 'classical Indian miniature painting look, flat jewel colours, saffron', avoid: '', details: {}, suitsNiches: [], watchOut: '',
  variationIds: ['dawn-pastel'], ...extra,
});
const dawn = { id: 'dawn-pastel', name: 'Dawn Pastel', changes: 'Colours and light', words: 'pale dawn palette of pink and peach' };

test('the brief gets the style file\'s written line for a variation, as the Library shows it', () => {
  const written = 'classical Indian miniature painting look, fine ink outlines, pale dawn palette of pink and peach';
  assert.equal(lookLineFor(style({ variationLines: { 'dawn-pastel': written } }), dawn), written);
});

test('without a written line the brief keeps base line plus the variation words; without a variation it is the base line', () => {
  assert.equal(lookLineFor(style(), dawn), 'classical Indian miniature painting look, flat jewel colours, saffron, pale dawn palette of pink and peach');
  assert.equal(lookLineFor(style({ variationLines: { 'golden-dusk': 'x' } }), dawn), 'classical Indian miniature painting look, flat jewel colours, saffron, pale dawn palette of pink and peach');
  assert.equal(lookLineFor(style({ variationLines: { 'dawn-pastel': 'written' } }), null), 'classical Indian miniature painting look, flat jewel colours, saffron');
  assert.equal(lookLineFor(null, dawn), '');
});

const bundleOf = (styles: VisualStyle[]): ImportBundle => ({ niches: [], structures: [], styles, variations: [], extras: [], frameRules: null, warnings: [] });

test('an older Library gets the written lines once, without touching what the user typed', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  await store.styles.put(style({ edited: true, line: 'my own edited line' }));
  await store.styles.put(style({ id: 'VS-02', name: 'Mine', origin: 'user', variationIds: [] }));
  const shipped = bundleOf([style({ variationLines: { 'dawn-pastel': 'written line' } }), style({ id: 'VS-03', variationLines: { x: 'y' } })]);
  assert.equal(await fillVariationLinesIfNeeded(store, async () => shipped), 1, 'only VS-01 is in the shipped snapshot and lacks lines; VS-02 is the user\'s own');
  const filled = await store.styles.get('VS-01');
  assert.deepEqual(filled?.variationLines, { 'dawn-pastel': 'written line' });
  assert.equal(filled?.line, 'my own edited line', 'the user\'s edit stays');
  assert.equal(filled?.edited, true);
  assert.equal((await store.styles.get('VS-02'))?.variationLines, undefined);
  assert.equal((await store.getSettings()).variationLinesFilled, true);
  // Asked again, it does nothing (the snapshot is not read a second time).
  assert.equal(await fillVariationLinesIfNeeded(store, async () => { throw new Error('read again'); }), 0);
});

test('a Library whose styles all have lines never reads the snapshot', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  await store.styles.put(style({ variationLines: { 'dawn-pastel': 'written line' } }));
  assert.equal(await fillVariationLinesIfNeeded(store, async () => { throw new Error('should not be read'); }), 0);
  assert.equal((await store.getSettings()).variationLinesFilled, true);
});

// ---- APP-244: opening step and niche names ------------------------------------------------------------------------------------

test('the wizard opens a run on the step it reached, up to step 7', () => {
  assert.equal(openingStep([], 1), 1);
  assert.equal(openingStep([1], 2), 2);
  assert.equal(openingStep([1, 2, 3], 4), 4);
  assert.equal(openingStep([1, 2, 3, 4], 5), 5, 'a run at the check opened on step 4 before');
  assert.equal(openingStep([1, 2, 3, 4, 5], 6), 6);
  assert.equal(openingStep([1, 2, 3, 4, 5, 6], 7), 7);
  assert.equal(openingStep([1, 2, 3, 4, 5], 7), 7, 'the import is open once the package is approved');
});

test('the opening step never goes past the next open step and survives a missing saved step', () => {
  assert.equal(openingStep([1, 2], 7), 3);
  assert.equal(openingStep([1], 4), 2);
  assert.equal(openingStep([1, 2, 3], 0), 4);
  assert.equal(openingStep([1, 2, 3, 4], Number.NaN), 5);
  assert.equal(openingStep([], -3), 1);
});

test('the Runs list shows a niche by its name, and the id when the Library lost it', () => {
  const niches = [{ id: 'Nature_Earth_Environment', name: 'Nature, Earth and Environment' }];
  assert.equal(nicheName(niches, 'Nature_Earth_Environment'), 'Nature, Earth and Environment');
  assert.equal(nicheName(niches, 'nature_earth_environment'), 'Nature, Earth and Environment');
  assert.equal(nicheName(niches, 'Gone_Niche'), 'Gone_Niche');
  assert.equal(nicheName(niches, ''), 'General');
  assert.equal(nicheName(niches, undefined), 'General');
});
