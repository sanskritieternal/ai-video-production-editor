import test from 'node:test';
import assert from 'node:assert/strict';
import { combineLookLine, checkBeats } from './beatChecks.ts';
import { limitsAgeDays } from './extraAge.ts';
import { createMemoryBackend, createScriptGenStore } from './store.ts';
import { DEFAULT_FRAME_RULES, slugify, type Beat, type Niche } from './types.ts';

const niche = (id: string, name: string): Niche => ({
  id, name, origin: 'import', edited: false, createdAt: '2026-11-27T00:00:00.000Z', updatedAt: '2026-11-27T00:00:00.000Z', defaultStructureId: 'Story_Arc',
  sections: { useWhen: [], must: ['a'], never: [], research: [], bible: [], scriptAndShots: [], disclaimers: [], stopAndAsk: [], checklist: [] },
});

test('items are saved, listed by name, read back and removed', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  await store.niches.put(niche('Sanatan', 'Sanatan'));
  await store.niches.put(niche('Ayurveda', 'Ayurveda'));
  assert.deepEqual((await store.niches.list()).map((entry) => entry.name), ['Ayurveda', 'Sanatan']);
  assert.equal((await store.niches.get('Sanatan'))?.name, 'Sanatan');
  assert.equal(await store.niches.get('Missing'), null);
  await store.niches.remove('Sanatan');
  assert.equal((await store.niches.list()).length, 1);
});

test('an edit to an imported item marks it edited and updates the time; an item made in the app stays as it is', async () => {
  const store = createScriptGenStore(createMemoryBackend(), () => '2026-12-01T10:00:00.000Z');
  await store.niches.put(niche('Sanatan', 'Sanatan'));
  const saved = await store.niches.saveEdit({ ...niche('Sanatan', 'Sanatan'), sections: { ...niche('x', 'x').sections, must: ['b'] } });
  assert.equal(saved.edited, true);
  assert.equal(saved.updatedAt, '2026-12-01T10:00:00.000Z');
  const mine = await store.niches.saveEdit({ ...niche('Mine', 'Mine'), origin: 'user' });
  assert.equal(mine.edited, false);
});

test('a new item gets a free id from its name', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  assert.equal(await store.niches.freeId('Soft Flute'), 'soft-flute');
  await store.niches.put(niche('soft-flute', 'Soft Flute'));
  assert.equal(await store.niches.freeId('Soft flute'), 'soft-flute-2');
  assert.equal(slugify('  Café — Noir!  '), 'cafe-noir');
  assert.equal(slugify('!!!'), 'item');
});

test('what the store hands back is a copy, so a page cannot change the saved item by accident', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  await store.niches.put(niche('Sanatan', 'Sanatan'));
  const first = (await store.niches.get('Sanatan'))!;
  first.sections.must.push('changed');
  assert.deepEqual((await store.niches.get('Sanatan'))!.sections.must, ['a']);
});

test('settings start with the generator frame rules and keep what is saved', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  const first = await store.getSettings();
  assert.deepEqual(first.frameRules, DEFAULT_FRAME_RULES);
  assert.deepEqual(first.variations, []);
  await store.saveSettings({ ...first, frameRules: { ...first.frameRules, minSeconds: 120 } });
  assert.equal((await store.getSettings()).frameRules.minSeconds, 120);
});

const beat = (name: string, min: number, max: number, chapters: Beat['chapters'] = '1'): Beat => ({ name, shareMin: min, shareMax: max, chapters, card: 'none', mustDo: '' });

test('the beat checks say when shares cannot reach 100, two beats grow, or a range is backwards', () => {
  const good = checkBeats([beat('A', 40, 50), beat('B', 50, 60, '1+')]);
  assert.ok(good.every((check) => check.ok));
  assert.equal(checkBeats([beat('A', 10, 20), beat('B', 10, 20)]).find((check) => check.text.startsWith('Shares'))?.ok, false);
  assert.equal(checkBeats([beat('A', 90, 99), beat('B', 90, 99)]).find((check) => check.text.startsWith('Shares'))?.ok, false);
  assert.equal(checkBeats([beat('A', 40, 60, '1+'), beat('B', 40, 60, '1+')]).find((check) => check.text.includes('1+'))?.ok, false);
  assert.equal(checkBeats([beat('A', 60, 40)]).find((check) => check.text.startsWith('Each beat'))?.ok, false);
  assert.equal(checkBeats([]).find((check) => check.text === 'No beats yet')?.ok, false);
});

test('a variation adds its words to the end of the look line', () => {
  assert.equal(combineLookLine('classical look, soft light.', 'amber sunset palette'), 'classical look, soft light, amber sunset palette');
  assert.equal(combineLookLine('classical look', ''), 'classical look');
});

test('the age of the limits is counted in whole days', () => {
  assert.equal(limitsAgeDays('2026-11-18', new Date(2026, 10, 27)), 9);
  assert.equal(limitsAgeDays('2026-08-01', new Date(2026, 10, 27)), 118);
  assert.equal(limitsAgeDays('', new Date(2026, 10, 27)), null);
  assert.equal(limitsAgeDays('18 November 2026', new Date(2026, 10, 27)), null);
  assert.equal(limitsAgeDays('2027-01-01', new Date(2026, 10, 27)), 0);
});
