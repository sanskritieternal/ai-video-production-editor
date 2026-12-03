import assert from 'node:assert/strict';
import test from 'node:test';
import { FAL_VIDEO_CATALOG, getFalVideoCatalogEntry, type FalVideoCatalogEntry } from './falVideoCatalog.ts';
import {
  USER_FAL_VIDEO_STORAGE_KEY,
  buildUserFalVideoEntry,
  isValidFalPath,
  isValidModelId,
  loadUserFalVideoEntries,
  readUserFalVideoEntries,
  removeUserFalVideoEntry,
  saveUserFalVideoEntry,
} from './userFalVideoModels.ts';

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return { data, getItem: (key: string) => data[key] ?? null, setItem: (key: string, value: string) => { data[key] = value; } };
};

const base = FAL_VIDEO_CATALOG.find((entry) => entry.id === 'kling-v3-std-fal') as FalVideoCatalogEntry;
const taken = new Set(FAL_VIDEO_CATALOG.map((entry) => entry.id));

test('fal endpoint paths accept real fal paths and refuse URLs, queries and traversal', () => {
  for (const good of ['bytedance/seedance/v3/text-to-video', 'fal-ai/kling-video/v3/standard/image-to-video', 'minimax/h3/text-to-video', 'fal-ai/some-model/v1.2']) assert.equal(isValidFalPath(good), true, good);
  for (const bad of ['', 'https://queue.fal.run/x/y', 'a', 'a/b?x=1', '../secret/x', 'a/../b', 'A/B', 'a//b', '/a/b', 'a/b/', 'a/.hidden', 'a b/c', 5, null]) assert.equal(isValidFalPath(bad as never), false, String(bad));
  assert.equal(isValidModelId('seedance-3-t2v-fal'), true);
  assert.equal(isValidModelId('Seedance 3'), false);
});

test('a newer version is a copy of the older entry with new paths, marked as added by the user', () => {
  const result = buildUserFalVideoEntry({ base, id: 'Kling-V4-Std-Fal', label: ' Kling 4.0 Standard (FAL) ', textPath: 'fal-ai/kling-video/v4/standard/text-to-video', imagePath: 'fal-ai/kling-video/v4/standard/image-to-video', costPerSecond: 0.12 }, taken);
  assert.ok(result.ok);
  if (!result.ok) return;
  const { entry } = result;
  assert.equal(entry.id, 'kling-v4-std-fal');
  assert.equal(entry.label, 'Kling 4.0 Standard (FAL)');
  assert.deepEqual(entry.paths, { text: 'fal-ai/kling-video/v4/standard/text-to-video', image: 'fal-ai/kling-video/v4/standard/image-to-video' });
  assert.equal(entry.costPerSecond, 0.12);
  assert.equal(entry.imageField, base.imageField);
  assert.deepEqual(entry.durations, base.durations);
  assert.equal(entry.userAdded, true);
  assert.equal(entry.basedOn, base.id);
  assert.equal(base.userAdded, undefined, 'the older entry is not changed');
});

test('refuses a taken id, a bad path, a missing path, a bad cost and a blank name', () => {
  const ok = { base, id: 'new-model-fal', label: 'New', textPath: 'vendor/model/text-to-video' };
  assert.equal(buildUserFalVideoEntry({ ...ok, id: base.id }, taken).ok, false);
  assert.equal(buildUserFalVideoEntry({ ...ok, textPath: 'https://x.y/z' }, taken).ok, false);
  assert.equal(buildUserFalVideoEntry({ ...ok, textPath: undefined }, taken).ok, false);
  assert.equal(buildUserFalVideoEntry({ ...ok, costPerSecond: -1 }, taken).ok, false);
  assert.equal(buildUserFalVideoEntry({ ...ok, costPerSecond: Number.NaN }, taken).ok, false);
  assert.equal(buildUserFalVideoEntry({ ...ok, label: '  ' }, taken).ok, false);
  assert.equal(buildUserFalVideoEntry({ ...ok, id: 'x' }, taken).ok, false);
  assert.equal(buildUserFalVideoEntry(ok, taken).ok, true);
});

test('saved entries load back, joined to the catalog only when valid and not clashing', () => {
  const storage = memoryStorage();
  const made = buildUserFalVideoEntry({ base, id: 'kling-v4-std-fal', label: 'Kling 4', textPath: 'fal-ai/kling-video/v4/standard/text-to-video' }, taken);
  assert.ok(made.ok);
  if (!made.ok) return;
  saveUserFalVideoEntry(made.entry, storage);
  saveUserFalVideoEntry({ ...made.entry, label: 'Kling 4 renamed' }, storage);
  assert.equal(readUserFalVideoEntries(storage).length, 1);
  assert.equal(readUserFalVideoEntries(storage)[0].label, 'Kling 4 renamed');
  assert.equal(loadUserFalVideoEntries(FAL_VIDEO_CATALOG, storage).length, 1);

  storage.data[USER_FAL_VIDEO_STORAGE_KEY] = JSON.stringify([
    { ...made.entry, id: base.id },
    { ...made.entry, id: 'evil-path-fal', paths: { text: '../../x' } },
    { ...made.entry, id: 'not-user-added', userAdded: false },
    { ...made.entry, id: 'no-durations-fal', durations: [] },
    { ...made.entry, id: 'huge-cost-fal', costPerSecond: 1000 },
    made.entry,
    made.entry,
    'junk',
  ]);
  const loaded = loadUserFalVideoEntries(FAL_VIDEO_CATALOG, storage);
  assert.deepEqual(loaded.map((entry) => entry.id), ['kling-v4-std-fal']);
  storage.data[USER_FAL_VIDEO_STORAGE_KEY] = '{bad';
  assert.deepEqual(readUserFalVideoEntries(storage), []);

  saveUserFalVideoEntry(made.entry, storage);
  removeUserFalVideoEntry('kling-v4-std-fal', storage);
  assert.deepEqual(readUserFalVideoEntries(storage), []);
});

test('the shipped catalog is unchanged by loading user entries when none are saved', () => {
  assert.ok(getFalVideoCatalogEntry('kling-v3-std-fal'));
  assert.equal(FAL_VIDEO_CATALOG.some((entry) => entry.userAdded), false);
});
