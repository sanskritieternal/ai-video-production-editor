import test from 'node:test';
import assert from 'node:assert/strict';

import { buildImportBundle, type ImportBundle } from './importers.ts';
import { applyReimport, defaultTicks, differingFields, planReimport, REIMPORT_KINDS, rememberedFolder } from './folderReimport.ts';
import { DEFAULT_GENERATOR_FOLDER, GeneratorFolderMissing, readGeneratorFolder } from './folderImport.ts';
import { createMemoryBackend, createScriptGenStore } from './store.ts';
import { EMPTY_SETTINGS } from './types.ts';

const nicheFile = (title: string, must: string[], extra = '') =>
  `# Niche notes — ${title}\n\n## Use this file when\nThe topic is ${title}.\n\n## Must\n${must.map((line) => `- ${line}`).join('\n')}\n\n## Never\n- No mockery.\n\n## Script and shots\n- Default structure: \`Story_Arc\`.\n${extra}`;

const bundleOf = (niches: Array<[string, string]>): ImportBundle => buildImportBundle({ niches: niches.map(([name, text]) => ({ name, text })), structures: [], extras: [] });

const libraryOf = async (bundle: ImportBundle) => {
  const store = createScriptGenStore(createMemoryBackend());
  for (const niche of bundle.niches) await store.niches.put(niche);
  return store;
};
const snapshot = async (store: ReturnType<typeof createScriptGenStore>) => ({
  niches: await store.niches.list(), structures: await store.structures.list(), styles: await store.styles.list(), extras: await store.extras.list(), settings: await store.getSettings(),
});

test('the plan says, for each niche on D:, whether it is new, the same, changed or edited in the app (APP-252)', async () => {
  const onD = bundleOf([
    ['Sanatan.md', nicheFile('Sanatan', ['Be reverent.'])],
    ['Nature.md', nicheFile('Nature', ['Name the species.'])],
    ['Arts.md', nicheFile('Arts', ['Credit the artist.'])],
    ['Tech.md', nicheFile('Tech', ['Explain terms.'])],
  ]);
  const store = await libraryOf(bundleOf([
    ['Sanatan.md', nicheFile('Sanatan', ['Be reverent.'])],
    ['Nature.md', nicheFile('Nature', ['Name the species.', 'Older rule.'])],
    ['Arts.md', nicheFile('Arts', ['Credit the artist.'])],
  ]));
  const arts = await store.niches.get('Arts');
  await store.niches.saveEdit({ ...arts!, sections: { ...arts!.sections, must: ['My own rule.'] } });
  const plan = planReimport('niches', onD, await snapshot(store));
  const byName = Object.fromEntries(plan.items.map((item) => [item.name, item]));
  assert.equal(byName.Sanatan.status, 'same');
  assert.equal(byName.Nature.status, 'changed');
  assert.deepEqual(byName.Nature.differs, ['Must']);
  assert.equal(byName.Arts.status, 'edited', 'edited in the app: the D: copy would throw the edit away');
  assert.deepEqual(byName.Arts.differs, ['Must']);
  assert.equal(byName.Tech.status, 'new');
  assert.deepEqual(plan.counts, { new: 1, same: 1, changed: 1, edited: 1 });
  assert.deepEqual(defaultTicks(plan), ['niches:Tech'], 'only what the Library does not have is ticked from the start');
});

test('a niche made in the app is never ticked and counts as edited when D: has one of the same id', async () => {
  const onD = bundleOf([['Mine.md', nicheFile('Mine', ['From D:.'])]]);
  const store = await libraryOf(bundleOf([]));
  await store.niches.put({ ...onD.niches[0], origin: 'user', sections: { ...onD.niches[0].sections, must: ['Written in the app.'] } });
  const plan = planReimport('niches', onD, await snapshot(store));
  assert.equal(plan.items[0].status, 'edited');
  assert.deepEqual(defaultTicks(plan), []);
});

test('applying saves only the ticked items; an edited niche is replaced only when its own box is ticked, and then stops counting as edited', async () => {
  const onD = bundleOf([
    ['Sanatan.md', nicheFile('Sanatan', ['Be reverent.'])],
    ['Arts.md', nicheFile('Arts', ['Credit the artist.'])],
    ['Tech.md', nicheFile('Tech', ['Explain terms.'])],
  ]);
  const store = await libraryOf(bundleOf([['Sanatan.md', nicheFile('Sanatan', ['Be reverent.'])], ['Arts.md', nicheFile('Arts', ['Credit the artist.'])]]));
  const sanatan = await store.niches.get('Sanatan');
  await store.niches.saveEdit({ ...sanatan!, sections: { ...sanatan!.sections, must: ['Edited by me.'] } });
  const arts = await store.niches.get('Arts');
  await store.niches.saveEdit({ ...arts!, sections: { ...arts!.sections, must: ['Also edited.'] } });
  const plan = planReimport('niches', onD, await snapshot(store));

  const first = await applyReimport(store, onD, plan, defaultTicks(plan), 'D:\\gen', () => '2026-12-04T10:00:00.000Z');
  assert.deepEqual(first.applied, ['Tech']);
  assert.deepEqual(first.leftAlone.sort(), ['Arts', 'Sanatan'], 'the two edited niches were not touched and are reported as left alone');
  assert.deepEqual((await store.niches.get('Sanatan'))!.sections.must, ['Edited by me.']);
  assert.deepEqual((await store.niches.get('Arts'))!.sections.must, ['Also edited.']);
  assert.deepEqual((await store.niches.get('Tech'))!.sections.must, ['Explain terms.']);
  const record = (await store.getSettings()).imports[0];
  assert.equal(record.folder, 'D:\\gen');
  assert.deepEqual(record.counts, { niches: 1, structures: 0, styles: 0, variations: 0, extras: 0 });
  assert.deepEqual(record.skipped.sort(), ['Arts', 'Sanatan']);

  const again = planReimport('niches', onD, await snapshot(store));
  const second = await applyReimport(store, onD, again, ['niches:Sanatan'], 'D:\\gen');
  assert.deepEqual(second.applied, ['Sanatan']);
  const back = (await store.niches.get('Sanatan'))!;
  assert.deepEqual(back.sections.must, ['Be reverent.']);
  assert.equal(back.edited, false, 'the D: copy is not an edit');
  assert.deepEqual((await store.niches.get('Arts'))!.sections.must, ['Also edited.'], 'the other edited niche stays as it was');
  assert.equal((await store.getSettings()).imports.length, 2);
});

test('an item that is the same is never rewritten, even when ticked', async () => {
  const onD = bundleOf([['Sanatan.md', nicheFile('Sanatan', ['Be reverent.'])]]);
  const store = await libraryOf(onD);
  const before = (await store.niches.get('Sanatan'))!.updatedAt;
  const plan = planReimport('niches', onD, await snapshot(store));
  assert.equal(plan.items[0].status, 'same');
  const result = await applyReimport(store, onD, plan, ['niches:Sanatan'], 'D:\\gen');
  assert.deepEqual(result.applied, []);
  assert.equal((await store.niches.get('Sanatan'))!.updatedAt, before);
});

test('the Visual styles tab also plans the variation types, by id', async () => {
  const bundle = { niches: [], structures: [], extras: [], frameRules: null, warnings: [], styles: [], variations: [{ id: 'V1', name: 'Warm', changes: 'Colour', words: 'warm light' }, { id: 'V2', name: 'Cool', changes: 'Colour', words: 'cool light' }] } as ImportBundle;
  const store = createScriptGenStore(createMemoryBackend());
  await store.saveSettings({ ...EMPTY_SETTINGS(), variations: [{ id: 'V1', name: 'Warm', changes: 'Colour', words: 'amber light' }] });
  const plan = planReimport('styles', bundle, await snapshot(store));
  assert.deepEqual(plan.items.map((item) => [item.key, item.status, item.differs]), [['variations:V1', 'changed', ['words']], ['variations:V2', 'new', []]]);
  await applyReimport(store, bundle, plan, ['variations:V1', 'variations:V2'], 'D:\\gen');
  const settings = await store.getSettings();
  assert.deepEqual(settings.variations.map((variation) => [variation.id, variation.words]).sort(), [['V1', 'warm light'], ['V2', 'cool light']]);
});

test('fields are compared by content, not by key order, and the stamps are ignored', () => {
  assert.deepEqual(differingFields({ a: 1, b: { x: [1, 2], y: 'z' }, updatedAt: 'then', edited: true }, { b: { y: 'z', x: [1, 2] }, a: 1, updatedAt: 'now', edited: false }), []);
  assert.deepEqual(differingFields({ alsoSuggestedFor: ['a'], name: 'N' }, { alsoSuggestedFor: ['a', 'b'], name: 'N' }), ['also suggested for']);
});

test('the four tabs that have a folder behind them are named', () => {
  assert.deepEqual(REIMPORT_KINDS.map((entry) => entry.kind), ['niches', 'structures', 'styles', 'extras']);
});

test('a folder that is not there is reported as missing, with its path, and nothing is read from it', async () => {
  const calls: string[] = [];
  (globalThis as any).window = {
    electron: {
      mediaBrowse: { listDir: async ({ dirPath }: { dirPath: string }) => { calls.push(dirPath); return { ok: false, error: 'ENOENT: no such file or directory' }; } },
      project: { readFile: async () => { throw new Error('should not read'); }, selectFolder: async () => null },
    },
  };
  try {
    await assert.rejects(() => readGeneratorFolder(DEFAULT_GENERATOR_FOLDER), (error: unknown) => {
      assert.ok(error instanceof GeneratorFolderMissing);
      assert.equal((error as GeneratorFolderMissing).folder, DEFAULT_GENERATOR_FOLDER);
      assert.match((error as Error).message, /is not there or cannot be read \(ENOENT/);
      return true;
    });
    assert.deepEqual(calls, [DEFAULT_GENERATOR_FOLDER]);
  } finally {
    delete (globalThis as any).window;
  }
});

test('the folder an earlier import used is remembered, but the built-in seed record is not a folder', () => {
  const seed = { folder: 'Built into the app' };
  const fallback = String.raw`D:\gen`;
  assert.equal(rememberedFolder([seed], fallback), fallback);
  assert.equal(rememberedFolder([], fallback), fallback);
  assert.equal(rememberedFolder([seed, { folder: String.raw`E:\old\generator ` }, { folder: String.raw`D:\older` }], fallback), String.raw`E:\old\generator`, 'the newest real folder wins');
  assert.equal(rememberedFolder([{ folder: String.raw`\\nas\share\gen` }], fallback), String.raw`\\nas\share\gen`);
  assert.equal(rememberedFolder([{ folder: '/Users/me/gen' }], fallback), '/Users/me/gen');
});
