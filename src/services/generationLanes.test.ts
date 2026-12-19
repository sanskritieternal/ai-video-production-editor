import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampGenerationLanes, getGenerationLanes, setGenerationLanes,
  GENERATION_LANES_DEFAULT, GENERATION_LANES_KEY, GENERATION_LANES_MAX,
} from './generationLanes.ts';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, data };
};

test('the default is four, the smallest number any VEO Studio plan allows', () => {
  assert.equal(GENERATION_LANES_DEFAULT, 4);
  assert.equal(getGenerationLanes(memory()), 4);
  assert.equal(getGenerationLanes(null), 4);
});

test('a plan of 8, 12, 16 or 20 at the same time can be entered', () => {
  for (const plan of [1, 4, 8, 12, 16, 20]) {
    const storage = memory();
    assert.equal(setGenerationLanes(plan, storage), plan);
    assert.equal(getGenerationLanes(storage), plan);
  }
});

test('the number is kept between 1 and the maximum, and words or empty values fall back to the default', () => {
  assert.equal(clampGenerationLanes(0), 1);
  assert.equal(clampGenerationLanes(-5), 1);
  assert.equal(clampGenerationLanes(7.6), 8);
  assert.equal(clampGenerationLanes(9999), GENERATION_LANES_MAX);
  assert.equal(clampGenerationLanes('abc'), GENERATION_LANES_DEFAULT);
  assert.equal(clampGenerationLanes(undefined), GENERATION_LANES_DEFAULT);
  const storage = memory();
  storage.setItem(GENERATION_LANES_KEY, 'not a number');
  assert.equal(getGenerationLanes(storage), GENERATION_LANES_DEFAULT);
});

test('storage that throws does not break the setting', () => {
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.equal(getGenerationLanes(broken), GENERATION_LANES_DEFAULT);
  assert.equal(setGenerationLanes(8, broken), 8);
});

test('pictures and clips can each have their own number; a kind with none follows the shared one (plan 100)', async () => {
  const { getGenerationLanesFor, setGenerationLanesFor, hasOwnGenerationLanes, GENERATION_LANES_KIND_KEYS } = await import('./generationLanes.ts');
  const store = new Map<string, string>();
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
  setGenerationLanes(8, storage);
  assert.equal(getGenerationLanesFor('image', storage), 8);
  assert.equal(getGenerationLanesFor('video', storage), 8);
  assert.equal(hasOwnGenerationLanes('video', storage), false);
  setGenerationLanesFor('video', 2, storage);
  assert.equal(getGenerationLanesFor('video', storage), 2);
  assert.equal(getGenerationLanesFor('image', storage), 8);
  assert.equal(hasOwnGenerationLanes('video', storage), true);
  assert.equal(setGenerationLanesFor('image', 9999, storage), GENERATION_LANES_MAX);
  setGenerationLanes(6, storage);
  assert.equal(store.has(GENERATION_LANES_KIND_KEYS.image) || store.has(GENERATION_LANES_KIND_KEYS.video), false, 'the shared number clears the own numbers');
  assert.equal(getGenerationLanesFor('video', storage), 6);
});

test('a number for the open project wins over the account\'s numbers, is saved through the writer, and goes away with null (plan 100)', async () => {
  const { setProjectLanes, setProjectLane, hasProjectLanes, getGenerationLanesFor, getProjectLanes } = await import('./generationLanes.ts');
  const saved: unknown[] = [];
  setProjectLanes({ video: 3 }, (next) => saved.push(next));
  assert.equal(hasProjectLanes('video'), true);
  assert.equal(hasProjectLanes('image'), false);
  assert.equal(getGenerationLanesFor('video'), 3);
  setProjectLane('image', 9999);
  assert.equal(getGenerationLanesFor('image'), GENERATION_LANES_MAX);
  setProjectLane('video', null);
  assert.equal(hasProjectLanes('video'), false);
  assert.deepEqual(saved.at(-1), { image: GENERATION_LANES_MAX });
  setProjectLanes({ image: 'x', video: -4 }, null);
  assert.deepEqual(getProjectLanes(), { video: 1 }, 'a word is dropped and a small number is raised to the minimum');
  setProjectLanes({}, null);
  assert.equal(hasProjectLanes('image'), false);
});
