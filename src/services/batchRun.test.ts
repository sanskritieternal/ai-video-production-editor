import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBatchRun, createStartGate, planBatchQueue, estimateBatchEtaMs, formatBatchDuration, describeBatchProgress,
  checkpointFromSnapshot, saveBatchCheckpoint, loadBatchCheckpoint, pendingFromCheckpoint, resumeFromCheckpoint,
  type BatchItem, type BatchSnapshot,
} from './batchRun.ts';

const items: BatchItem[] = [
  { id: '1', label: 'S001', done: true },
  { id: '2', label: 'S002', done: false },
  { id: '3', label: 'S003', done: false, blocked: 'No storyboard frame yet.' },
  { id: '4', label: 'S004', done: true },
  { id: '5', label: 'S005', done: false },
];

/** A runItem whose items finish only when the test says so. */
const manual = () => {
  const waiting = new Map<string, (ok: boolean) => void>();
  const started: string[] = [];
  return {
    started,
    runItem: (id: string) => new Promise<boolean>((resolve) => { started.push(id); waiting.set(id, resolve); }),
    finish: async (id: string, ok = true) => { waiting.get(id)!(ok); waiting.delete(id); await tick(); },
  };
};
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

test('remaining skips items that are done or blocked and reports the blocked ones', () => {
  const plan = planBatchQueue(items, 'remaining');
  assert.deepEqual(plan.queue, ['2', '5']);
  assert.equal(plan.redoCount, 0);
  assert.deepEqual(plan.blocked, [{ id: '3', label: 'S003', reason: 'No storyboard frame yet.' }]);
});

test('all redoes finished items in order', () => {
  const plan = planBatchQueue(items, 'all');
  assert.deepEqual(plan.queue, ['1', '2', '4', '5']);
  assert.equal(plan.redoCount, 2);
});

test('from a chosen item runs to the end, with or without redoing finished ones', () => {
  assert.deepEqual(planBatchQueue(items, 'from', { fromId: '4' }).queue, ['5']);
  assert.deepEqual(planBatchQueue(items, 'from', { fromId: '4', redoDone: true }).queue, ['4', '5']);
  assert.deepEqual(planBatchQueue(items, 'from', { fromId: 'missing' }).queue, []);
});

test('selected and failed keep the page order, not the order they were picked in', () => {
  assert.deepEqual(planBatchQueue(items, 'selected', { selectedIds: ['5', '1'] }).queue, ['1', '5']);
  assert.deepEqual(planBatchQueue(items, 'failed', { failedIds: ['5', '2'] }).queue, ['2', '5']);
});

test('a batch runs every item one by one and finishes', async () => {
  const order: string[] = [];
  const run = createBatchRun({ queue: ['a', 'b', 'c'], runItem: async (id) => { order.push(id); return true; } });
  const end = await run.start();
  assert.deepEqual(order, ['a', 'b', 'c']);
  assert.equal(end.status, 'finished');
  assert.deepEqual(end.completed, ['a', 'b', 'c']);
});

test('pause lets the current item finish, then holds until resume', async () => {
  const job = manual();
  const run = createBatchRun({ queue: ['a', 'b', 'c'], runItem: job.runItem });
  const done = run.start();
  await tick();
  run.pause();
  assert.equal(run.snapshot().status, 'pausing');
  await job.finish('a');
  assert.equal(run.snapshot().status, 'paused');
  assert.deepEqual(job.started, ['a'], 'nothing new starts while paused');
  assert.deepEqual(run.snapshot().completed, ['a'], 'the item in flight was kept');
  run.resume();
  await tick();
  assert.deepEqual(job.started, ['a', 'b']);
  await job.finish('b');
  await job.finish('c');
  assert.equal((await done).status, 'finished');
});

test('pausing on the last item ends the batch instead of holding nothing', async () => {
  const job = manual();
  const run = createBatchRun({ queue: ['a'], runItem: job.runItem });
  const done = run.start();
  await tick();
  run.pause();
  await job.finish('a');
  assert.equal((await done).status, 'finished');
});

test('stop keeps what is finished and leaves the rest pending', async () => {
  const job = manual();
  const run = createBatchRun({ queue: ['a', 'b', 'c'], runItem: job.runItem });
  const done = run.start();
  await tick();
  run.stop();
  assert.equal(run.snapshot().status, 'stopping');
  await job.finish('a');
  const end = await done;
  assert.equal(end.status, 'stopped');
  assert.deepEqual(end.completed, ['a']);
  assert.deepEqual(end.pending, ['b', 'c']);
  assert.deepEqual(job.started, ['a']);
});

test('stop works from a paused batch', async () => {
  const job = manual();
  const run = createBatchRun({ queue: ['a', 'b'], runItem: job.runItem });
  const done = run.start();
  await tick();
  run.pause();
  await job.finish('a');
  run.stop();
  assert.equal((await done).status, 'stopped');
});

test('two lanes work at once and a pause waits for both', async () => {
  const job = manual();
  const run = createBatchRun({ queue: ['a', 'b', 'c', 'd'], parallel: 2, runItem: job.runItem });
  const done = run.start();
  await tick();
  assert.deepEqual(job.started, ['a', 'b']);
  run.pause();
  await job.finish('a');
  assert.equal(run.snapshot().status, 'pausing', 'b is still in flight');
  await job.finish('b');
  assert.equal(run.snapshot().status, 'paused');
  run.resume();
  await tick();
  assert.deepEqual(job.started, ['a', 'b', 'c', 'd'], 'both lanes start again');
  await job.finish('c');
  await job.finish('d');
  assert.equal((await done).status, 'finished');
});

test('a failed or throwing item is recorded and the batch goes on', async () => {
  const run = createBatchRun({
    queue: ['a', 'b', 'c'],
    runItem: async (id) => { if (id === 'a') return false; if (id === 'b') throw new Error('provider down'); return true; },
  });
  const end = await run.start();
  assert.equal(end.status, 'finished');
  assert.deepEqual(end.failed, [{ id: 'a', error: undefined }, { id: 'b', error: 'provider down' }]);
  assert.deepEqual(end.completed, ['c']);
});

test('three failures in a row pause the batch and say why', async () => {
  const run = createBatchRun({ queue: ['a', 'b', 'c', 'd', 'e'], runItem: async () => false });
  void run.start();
  await tick(); await tick();
  const held = run.snapshot();
  assert.equal(held.status, 'paused');
  assert.equal(held.failed.length, 3);
  assert.deepEqual(held.pending, ['d', 'e']);
  assert.equal(held.pauseReason, '3 items failed in a row.');
});

test('a fatal failure pauses at once with the provider message', async () => {
  const run = createBatchRun({ queue: ['a', 'b'], runItem: async () => ({ ok: false, fatal: true, error: 'Permission denied' }) });
  void run.start();
  await tick();
  assert.equal(run.snapshot().status, 'paused');
  assert.equal(run.snapshot().pauseReason, 'Permission denied');
  assert.deepEqual(run.snapshot().pending, ['b']);
});

test('every change is reported', async () => {
  const seen: string[] = [];
  const run = createBatchRun({ queue: ['a'], runItem: async () => true, onChange: (snapshot) => seen.push(`${snapshot.status}:${snapshot.completed.length}`) });
  await run.start();
  assert.equal(seen[0], 'running:0');
  assert.equal(seen[seen.length - 1], 'finished:1');
});

test('time left comes from recent items and the number of lanes', () => {
  assert.equal(estimateBatchEtaMs([], 5, 1), null);
  assert.equal(estimateBatchEtaMs([60000, 120000], 4, 1), 360000);
  assert.equal(estimateBatchEtaMs([60000, 120000], 4, 2), 180000);
  assert.equal(estimateBatchEtaMs([60000], 0, 1), 0);
});

test('time left and progress read as plain words', () => {
  assert.equal(formatBatchDuration(20000), 'under a minute');
  assert.equal(formatBatchDuration(12 * 60000), 'about 12 min');
  assert.equal(formatBatchDuration(72 * 60000), 'about 1 h 12 min');
  assert.equal(formatBatchDuration(null), '');
  const snapshot: BatchSnapshot = { status: 'running', mode: 'remaining', total: 188, pending: ['4'], active: ['3'], completed: ['1'], failed: [{ id: '2' }], stopped: [], held: [], startedAt: 0, etaMs: 12 * 60000 };
  assert.equal(describeBatchProgress(snapshot, (id) => `S00${id}`), '2 of 188 · now S003 · 1 failed · about 12 min left');
});

const memoryStorage = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, removeItem: (key: string) => { data.delete(key); }, data };
};

test('a checkpoint keeps the items in flight as still to do, and is cleared when the batch ends', () => {
  const storage = memoryStorage();
  const running: BatchSnapshot = { status: 'running', mode: 'all', total: 4, pending: ['d'], active: ['c'], completed: ['a'], failed: [{ id: 'b', error: 'x' }], stopped: [], held: [], startedAt: 0, etaMs: null };
  const checkpoint = checkpointFromSnapshot(running, 'filming', 'F:/project', 1);
  assert.deepEqual(checkpoint?.pending, ['c', 'd']);
  saveBatchCheckpoint(checkpoint, 'filming', 'F:/project', storage);
  assert.deepEqual(loadBatchCheckpoint('filming', 'F:/project', storage)?.completed, ['a']);
  assert.equal(loadBatchCheckpoint('storyboard', 'F:/project', storage), null);
  assert.equal(loadBatchCheckpoint('filming', 'F:/other', storage), null);
  assert.equal(checkpointFromSnapshot({ ...running, status: 'finished', pending: [], active: [] }, 'filming', 'F:/project'), null);
  saveBatchCheckpoint(null, 'filming', 'F:/project', storage);
  assert.equal(storage.data.size, 0);
});

test('a resumed checkpoint drops items that are gone, blocked or already done in a remaining batch', () => {
  const base = { page: 'storyboard', projectKey: 'p', total: 5, completed: [], failed: [], savedAt: 0 };
  assert.deepEqual(pendingFromCheckpoint({ ...base, mode: 'remaining', pending: ['1', '2', '3', '9'] }, items), ['2']);
  assert.deepEqual(pendingFromCheckpoint({ ...base, mode: 'all', pending: ['1', '2', '3', '9'] }, items), ['1', '2']);
});

test('a result lost when the editor closed before saving is redone on resume', () => {
  const checkpoint = { page: 'filming', projectKey: 'p', mode: 'remaining' as const, total: 4, pending: ['5'], completed: ['1', '2'], failed: [], savedAt: 0 };
  // Item 1 is saved (done); item 2 was counted as made but the project has no result for it.
  const plan = resumeFromCheckpoint(checkpoint, items);
  assert.deepEqual(plan.queue, ['2', '5']);
  assert.deepEqual(plan.completed, ['1']);
});

test('a resumed batch carries the earlier counts', async () => {
  const run = createBatchRun({ queue: ['c'], completed: ['a'], failed: [{ id: 'b' }], total: 3, runItem: async () => true });
  const end = await run.start();
  assert.equal(end.total, 3);
  assert.deepEqual(end.completed, ['a', 'c']);
  assert.equal(end.failed.length, 1);
});

test('fixed failures drop off the list and a batch with nothing left is settled', async () => {
  const { unresolvedFailures, isBatchSettled } = await import('./batchRun.ts');
  const items = [
    { id: 'a', label: 'A', done: true },
    { id: 'b', label: 'B', done: false },
    { id: 'c', label: 'C', done: false, blocked: 'no prompt' },
  ];
  assert.deepEqual(unresolvedFailures([{ id: 'a' }, { id: 'b' }], items), [{ id: 'b' }]);
  assert.equal(isBatchSettled(items), false);
  assert.equal(isBatchSettled(items.map((item) => (item.id === 'b' ? { ...item, done: true } : item))), true);
  assert.equal(isBatchSettled([]), false);
});

test('two starts in the same instant launch one batch, not two (APP-106)', async () => {
  const gate = createStartGate();
  const launched: string[] = [];
  let answerDialog: (agreed: boolean) => void = () => undefined;
  // A start as the page does it: wait for the user's confirmation, then launch.
  const start = (label: string) => gate.run(async () => {
    const agreed = await new Promise<boolean>((resolve) => { answerDialog = resolve; });
    if (!agreed) return false;
    launched.push(label);
    return true;
  }, false);
  const first = start('first');
  const second = start('second');            // a fast double click or Enter pressed twice
  assert.equal(await second, false, 'the second start is turned away while the first waits for its dialog');
  assert.equal(gate.isBusy(), true);
  answerDialog(true);
  assert.equal(await first, true);
  assert.deepEqual(launched, ['first'], 'only one batch was launched');
  assert.equal(gate.isBusy(), false);
});

test('the start gate opens again after a start finishes, is cancelled or fails', async () => {
  const gate = createStartGate();
  assert.equal(await gate.run(async () => true, false), true);
  assert.equal(await gate.run(async () => false, true), false, 'a cancelled start (the user pressed Cancel) frees the gate');
  await assert.rejects(gate.run(async () => { throw new Error('the dialog failed'); }, false), /dialog failed/);
  assert.equal(gate.isBusy(), false, 'a failing start does not leave the gate shut');
  assert.equal(await gate.run(async () => true, false), true, 'the next start works');
});

test('outOfDate runs only items whose result no longer matches, skips blocked ones, and counts the redo', () => {
  const list: BatchItem[] = [
    { id: 'a', label: 'A', done: true, stale: true },
    { id: 'b', label: 'B', done: true },
    { id: 'c', label: 'C', done: true, stale: true, blocked: 'No storyboard frame yet' },
    { id: 'd', label: 'D', done: false },
    { id: 'e', label: 'E', done: true, stale: true },
  ];
  const plan = planBatchQueue(list, 'outOfDate');
  assert.deepEqual(plan.queue, ['a', 'e']);
  assert.equal(plan.redoCount, 2);
  assert.deepEqual(plan.blocked.map((entry) => entry.id), ['c']);
  assert.deepEqual(planBatchQueue(list.map((item) => ({ ...item, stale: false })), 'outOfDate').queue, []);
});

test('when a limit is hit = stop: the provider saying "too many at once" pauses the batch with the reason instead of using fewer places', async () => {
  const stop = createBatchRun({ queue: ['a', 'b', 'c'], parallel: 1, retries: 0, stopOnRateLimit: true, runItem: async (id) => (id === 'a' ? { ok: false, error: 'too many at once (429)' } : true) });
  void stop.start();
  await tick();
  await tick();
  const snap = stop.snapshot();
  assert.equal(snap.status, 'paused');
  assert.match(String(snap.pauseReason), /Stop and tell me/);
  assert.equal(snap.completed.length, 0);
});
