import test from 'node:test';
import assert from 'node:assert/strict';
import { describeStorageFull, enforceHistoryBudget, fitPictureHistory, installStorageGuard, isPictureHistoryKey, type StorageFull } from './storageGuard.ts';

class FakeStorage {
  map = new Map<string, string>();
  limit: number;
  constructor(limit = 1000) { this.limit = limit; }
  get length() { return this.map.size; }
  key(index: number) { return [...this.map.keys()][index] ?? null; }
  getItem(key: string) { return this.map.get(key) ?? null; }
  removeItem(key: string) { this.map.delete(key); }
  setItem(key: string, value: string) {
    const used = [...this.map].reduce((sum, [k, v]) => sum + (k === key ? 0 : v.length), 0);
    if (used + value.length > this.limit) { const error = new Error('exceeded the quota'); error.name = 'QuotaExceededError'; throw error; }
    this.map.set(key, value);
  }
}
const history = (day: number, chars: number) => JSON.stringify([{ id: 'x', createdAt: `2026-01-0${day}T00:00:00.000Z`, url: 'a'.repeat(chars) }]);
const guarded = (limit: number) => {
  const proto = { setItem: FakeStorage.prototype.setItem as (this: unknown, key: string, value: string) => void };
  const storage = new FakeStorage(limit);
  const seen: StorageFull[] = [];
  installStorageGuard(proto, storage, (info) => seen.push(info));
  const set = (key: string, value: string, on: unknown = storage) => proto.setItem.call(on, key, value);
  return { storage, set, seen };
};

test('history keys: the bare one and the per-project ones', () => {
  assert.ok(isPictureHistoryKey('image_generation_history_v1'));
  assert.ok(isPictureHistoryKey('image_generation_history_v1:D:\\Film'));
  assert.ok(!isPictureHistoryKey('image_generation_history_v10'));
  assert.ok(!isPictureHistoryKey('studio_agent_handoff_v1'));
});

test('a write that does not fit removes the least recently used histories of other projects and saves', () => {
  const { storage, set, seen } = guarded(600);
  set('image_generation_history_v1:old', history(1, 200));
  set('image_generation_history_v1:new', history(5, 200));
  set('settings', 'x'.repeat(200));
  assert.equal(storage.getItem('settings')?.length, 200);
  assert.equal(storage.getItem('image_generation_history_v1:old'), null, 'the older one went');
  assert.ok(storage.getItem('image_generation_history_v1:new'), 'the newer one stays');
  assert.deepEqual(seen, [{ key: 'settings', removed: 1, saved: true }]);
});

test('with nothing to remove the write is dropped and nothing throws', () => {
  const { storage, set, seen } = guarded(100);
  set('settings', 'x'.repeat(90));
  assert.doesNotThrow(() => set('studio_agent_handoff_v1', 'y'.repeat(50)));
  assert.equal(storage.getItem('studio_agent_handoff_v1'), null);
  assert.equal(storage.getItem('settings')?.length, 90, 'nothing else is touched');
  assert.deepEqual(seen, [{ key: 'studio_agent_handoff_v1', removed: 0, saved: false }]);
});

test('other errors and other storages behave as before', () => {
  const { set } = guarded(100);
  const other = new FakeStorage(10);
  assert.throws(() => set('k', 'z'.repeat(50), other), /quota/);
  const broken = { setItem: (() => { throw new TypeError('boom'); }) as (this: unknown, key: string, value: string) => void };
  const storage = new FakeStorage();
  installStorageGuard(broken, storage);
  assert.throws(() => broken.setItem.call(storage, 'a', 'b'), /boom/);
});

test('one list is cut to its budget but always keeps the newest picture', () => {
  const entries = [{ url: 'a'.repeat(100) }, { url: 'b'.repeat(100) }, { url: 'c'.repeat(100) }];
  assert.equal(fitPictureHistory(entries, 250).length, 2);
  assert.equal(fitPictureHistory(entries, 10).length, 1);
  assert.equal(fitPictureHistory(entries, 10_000).length, 3);
  assert.deepEqual(fitPictureHistory([], 10), []);
});

test('the total budget removes other lists, oldest first, and never the one being saved', () => {
  const storage = new FakeStorage(10_000);
  storage.setItem('image_generation_history_v1:a', history(3, 300));
  storage.setItem('image_generation_history_v1:b', history(1, 300));
  storage.setItem('image_generation_history_v1:current', history(2, 300));
  assert.equal(enforceHistoryBudget(storage, 'image_generation_history_v1:current', 380, 800), 1);
  assert.deepEqual([...storage.map.keys()], ['image_generation_history_v1:a', 'image_generation_history_v1:current']);
  assert.equal(enforceHistoryBudget(storage, 'image_generation_history_v1:current', 380, 10_000), 0);
});

test('the message says what happened', () => {
  assert.match(describeStorageFull({ key: 'k', removed: 2, saved: true }), /picture history of 2 other projects/);
  assert.match(describeStorageFull({ key: 'k', removed: 0, saved: false }), /could not be saved/);
});
