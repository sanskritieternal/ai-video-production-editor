import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ANSWER_LIMITS, createAnswerStore } from './voiceAnswerStore.ts';
import { createMemoryAnswerBackend } from './voiceLineStoreMemory.ts';

const DAY = 24 * 60 * 60 * 1000;
const make = (bundle = createMemoryAnswerBackend(), options: { now?: () => number; limits?: Partial<typeof DEFAULT_ANSWER_LIMITS> } = {}) => ({
  store: createAnswerStore({ backend: bundle.backend, now: options.now, limits: options.limits }), ...bundle,
});

test('a kept answer comes back, and a second session finds what the first kept', async () => {
  const bundle = createMemoryAnswerBackend();
  const first = make(bundle);
  assert.equal(await first.store.set('k1', 'transcript', '{"words":1}'), true);
  assert.equal(await first.store.get('k1'), '{"words":1}');
  assert.equal(await first.store.get('nothing'), undefined);
  const second = make(bundle);
  assert.equal(await second.store.get('k1'), '{"words":1}', 'a read waits for the first look at what was kept');
  assert.equal(second.store.stats().answers, 1);
});

test('nothing is kept that is empty, not text, too long or has no name', async () => {
  const { store, answers } = make(undefined, { limits: { maxValueBytes: 10 } });
  assert.equal(await store.set('', 'k', 'x'), false);
  assert.equal(await store.set('a', 'k', ''), false);
  assert.equal(await store.set('b', 'k', 'x'.repeat(11)), false);
  assert.equal(await store.set('c', 3 as never, 'x'), false);
  assert.equal(await store.set('d', 'k', 5 as never), false);
  assert.equal(await store.set('ok', 'k', 'x'.repeat(10)), true);
  assert.deepEqual([...answers.keys()], ['ok']);
});

test('the answers used longest ago are dropped when the memory is full, and one used again stays', async () => {
  let clock = 1_000_000;
  const { store, answers } = make(undefined, { now: () => clock, limits: { maxBytes: 35 } });
  for (const key of ['a', 'b', 'c']) { await store.set(key, 'k', 'x'.repeat(10)); clock += 1000; }
  await store.get('a');
  clock += 1000;
  await store.set('d', 'k', 'x'.repeat(10));
  assert.deepEqual([...answers.keys()].sort(), ['a', 'c', 'd']);
  assert.ok(store.stats().bytes <= 35);
});

test('an answer not used for 30 days is dropped when the next session looks', async () => {
  const bundle = createMemoryAnswerBackend();
  let clock = 5 * DAY;
  const first = make(bundle, { now: () => clock });
  await first.store.set('old', 'k', 'text');
  clock += 20 * DAY;
  await first.store.set('mid', 'k', 'text');
  clock += 15 * DAY;
  const second = make(bundle, { now: () => clock });
  await second.store.ready();
  assert.equal(second.store.has('old'), false);
  assert.equal(second.store.has('mid'), true);
  assert.deepEqual([...bundle.answers.keys()], ['mid']);
});

test('a damaged record is forgotten and gives nothing', async () => {
  const { store, answers } = make();
  await store.set('bad-value', 'k', 'text');
  await store.set('bad-key', 'k', 'text');
  await store.set('bad-kind', 'k', 'text');
  answers.get('bad-value')!.value = '';
  answers.get('bad-key')!.key = 'another';
  (answers.get('bad-kind') as { kind: unknown }).kind = 7;
  for (const key of ['bad-value', 'bad-key', 'bad-kind']) {
    assert.equal(await store.get(key), undefined, key);
    assert.equal(store.has(key), false, key);
  }
});

test('a database that cannot be opened remembers nothing and never throws', async () => {
  const bundle = createMemoryAnswerBackend();
  bundle.fail.list = true;
  const { store } = make(bundle);
  assert.equal(await store.get('k'), undefined);
  assert.equal(await store.set('k', 'x', 'text'), false);
  assert.match(store.stats().error, /no database/);
  assert.equal(store.stats().ready, false);
  await store.forget();
});

test('a full database drops the oldest quarter and tries once more, then gives up in words', async () => {
  let clock = 1000;
  const bundle = createMemoryAnswerBackend();
  const { store, answers } = make(bundle, { now: () => clock });
  for (const key of ['a', 'b', 'c', 'd']) { await store.set(key, 'k', 'text'); clock += 10; }
  bundle.fail.write = 1;
  assert.equal(await store.set('e', 'k', 'text'), true);
  assert.deepEqual([...answers.keys()].sort(), ['b', 'c', 'd', 'e']);
  bundle.fail.write = 2;
  assert.equal(await store.set('f', 'k', 'text'), false);
  assert.match(store.stats().error, /Quota/);
  assert.equal(await store.set('g', 'k', 'text'), true);
  assert.equal(store.stats().error, '');
});

test('a read that fails gives nothing now and leaves the answer for later', async () => {
  const bundle = createMemoryAnswerBackend();
  const { store } = make(bundle);
  await store.set('k', 'x', 'text');
  bundle.fail.read = true;
  assert.equal(await store.get('k'), undefined);
  assert.equal(store.has('k'), true);
  bundle.fail.read = false;
  assert.equal(await store.get('k'), 'text');
});

test('turning it off forgets what was kept and keeps nothing more; turning it on keeps again', async () => {
  const bundle = createMemoryAnswerBackend();
  const { store, answers } = make(bundle);
  await store.set('k', 'x', 'text');
  store.setEnabled(false);
  assert.equal(await store.get('k'), undefined);
  assert.equal(await store.set('j', 'x', 'text'), false);
  await store.forget();
  assert.equal(answers.size, 0);
  store.setEnabled(true);
  assert.equal(await store.set('m', 'x', 'text'), true);
  assert.equal(await store.get('m'), 'text');
});

test('forget before the first look is done does not bring the old answers back', async () => {
  const bundle = createMemoryAnswerBackend();
  await make(bundle).store.set('old', 'k', 'text');
  const second = make(bundle);
  await second.store.forget();
  await second.store.ready();
  assert.equal(second.store.has('old'), false);
  assert.equal(bundle.answers.size, 0);
});

test('many answers kept at once leave the index and the database in agreement', async () => {
  const { store, answers } = make(undefined, { limits: { maxBytes: 150 } });
  await Promise.all(Array.from({ length: 40 }, (_, i) => store.set(`k${i % 25}`, 'x', 'x'.repeat(10))));
  const stats = store.stats();
  assert.equal(stats.answers, answers.size);
  assert.ok(stats.bytes <= 150);
  for (const key of answers.keys()) assert.equal(store.has(key), true);
});

test('listeners hear about changes, and one that throws does not stop the others', async () => {
  const { store } = make();
  let heard = 0;
  store.subscribe(() => { throw new Error('bad listener'); });
  const stop = store.subscribe(() => { heard += 1; });
  await store.set('k', 'x', 'text');
  assert.ok(heard >= 1);
  const before = heard;
  stop();
  await store.set('j', 'x', 'text');
  assert.equal(heard, before);
});
