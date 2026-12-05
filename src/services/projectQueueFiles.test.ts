import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECKPOINT_FILE, attachCheckpointFile, type ProjectFileIo } from './projectQueueFiles.ts';
import type { BatchCheckpoint } from './batchRun.ts';

const memoryIo = (initial: Record<string, string> = {}) => {
  const files = new Map(Object.entries(initial));
  const writes: string[] = [];
  const io: ProjectFileIo = { read: async (p) => files.get(p) ?? null, write: async (p, t) => { files.set(p, t); writes.push(p); } };
  return { io, files, writes };
};
const store = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return { data, api: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } } };
};
const cp = (savedAt: number, pending = ['1', '2']): BatchCheckpoint => ({ page: 'filming', projectKey: 'p', mode: 'remaining', total: 4, pending, completed: ['0'], failed: [], savedAt });
const KEY = 'studio_batch_checkpoint_v1:filming:p';
const now = { setTimer: ((fn: () => void) => { fn(); return 0 as never; }) as unknown as typeof setTimeout, clearTimer: (() => undefined) as typeof clearTimeout };

test('a checkpoint in the project file is loaded into this machine\'s storage (resume on another computer)', async () => {
  const { io } = memoryIo({ [CHECKPOINT_FILE]: JSON.stringify({ [KEY]: cp(100) }) });
  const s = store();
  await attachCheckpointFile(io, s.api, now);
  assert.deepEqual(JSON.parse(s.data.get(KEY) as string).pending, ['1', '2']);
});

test('the newer of the file and the local checkpoint wins', async () => {
  const { io } = memoryIo({ [CHECKPOINT_FILE]: JSON.stringify({ [KEY]: cp(100, ['a']) }) });
  const localNewer = store({ [KEY]: JSON.stringify(cp(200, ['b'])) });
  await attachCheckpointFile(io, localNewer.api, now);
  assert.deepEqual(JSON.parse(localNewer.data.get(KEY) as string).pending, ['b']);
  const fileNewer = store({ [KEY]: JSON.stringify(cp(50, ['c'])) });
  await attachCheckpointFile(io, fileNewer.api, now);
  assert.deepEqual(JSON.parse(fileNewer.data.get(KEY) as string).pending, ['a']);
});

test('saving writes the file; clearing removes the entry; many saves in a row share one write', async () => {
  const { io, files, writes } = memoryIo();
  let pendingFn: (() => void) | null = null;
  const mirror = await attachCheckpointFile(io, store().api, { setTimer: ((fn: () => void) => { pendingFn = fn; return 1 as never; }) as unknown as typeof setTimeout, clearTimer: (() => undefined) as typeof clearTimeout });
  mirror.save(KEY, cp(1)); mirror.save(KEY, cp(2)); mirror.save(KEY, cp(3, ['9']));
  assert.equal(writes.length, 0, 'nothing written before the pause');
  await mirror.flush();
  assert.equal(writes.length, 1);
  assert.deepEqual(JSON.parse(files.get(CHECKPOINT_FILE) as string)[KEY].pending, ['9']);
  mirror.save(KEY, null);
  await mirror.flush();
  assert.deepEqual(JSON.parse(files.get(CHECKPOINT_FILE) as string), {});
  void pendingFn;
});

test('a damaged or missing file reads as empty, unusable entries are dropped, and a failing write does not throw', async () => {
  const bad = memoryIo({ [CHECKPOINT_FILE]: '{broken' });
  const s = store();
  await attachCheckpointFile(bad.io, s.api, now);
  assert.equal(s.data.size, 0);
  const junk = memoryIo({ [CHECKPOINT_FILE]: JSON.stringify({ [KEY]: { page: 'filming', pending: [] }, other: 5 }) });
  const s2 = store();
  await attachCheckpointFile(junk.io, s2.api, now);
  assert.equal(s2.data.size, 0);
  const failing: ProjectFileIo = { read: async () => null, write: async () => { throw new Error('disk full'); } };
  const warn = console.warn; console.warn = () => undefined;
  try {
    const mirror = await attachCheckpointFile(failing, null, now);
    mirror.save(KEY, cp(1));
    await mirror.flush();
  } finally { console.warn = warn; }
});
