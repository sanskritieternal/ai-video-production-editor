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
