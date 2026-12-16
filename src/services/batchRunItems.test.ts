import test from 'node:test';
import assert from 'node:assert/strict';
import { createBatchRun, batchItemState, describeBatchProgress } from './batchRun.ts';

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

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

test('stopping a waiting item takes it out of the queue and the batch carries on', async () => {
  const work = manual();
  const run = createBatchRun({ queue: ['1', '2', '3'], runItem: work.runItem });
  const done = run.start();
  await tick();
  assert.equal(run.stopItem('2'), true);
  await work.finish('1');
  await work.finish('3');
  const end = await done;
  assert.equal(end.status, 'finished');
  assert.deepEqual(end.completed, ['1', '3']);
  assert.deepEqual(end.stopped, ['2']);
  assert.deepEqual(work.started, ['1', '3']);
});

test('stopping the running item ends its wait at once, asks the page to cancel it and does not count a failure', async () => {
  const work = manual();
  const aborted: string[] = [];
  const run = createBatchRun({ queue: ['1', '2'], runItem: work.runItem, abortItem: (id) => aborted.push(id), pauseAfterFailures: 1 });
  const done = run.start();
  await tick();
  assert.deepEqual(work.started, ['1']);
  assert.equal(run.stopItem('1'), true);
  await tick();
  assert.deepEqual(aborted, ['1']);
  // The provider job was never cancelled, so its answer comes back late: it is ignored.
  assert.deepEqual(work.started, ['1', '2']);
  await work.finish('2');
  const end = await done;
  assert.deepEqual(end.completed, ['2']);
  assert.deepEqual(end.stopped, ['1']);
  assert.deepEqual(end.failed, []);
  assert.equal(end.status, 'finished');
});

test('a stopped item is not retried and does not pause the batch', async () => {
  let calls = 0;
  const run = createBatchRun({
    queue: ['1', '2'],
    retries: 3,
    retryDelayMs: () => 0,
    sleep: async () => undefined,
    pauseAfterFailures: 1,
    runItem: async (id) => {
      if (id === '1') { calls += 1; throw new Error('timed out'); }
      return true;
    },
  });
  // Stop item 1 while it is running its first try.
  const done = run.start();
  run.stopItem('1');
  const end = await done;
  assert.equal(end.status, 'finished');
  assert.deepEqual(end.stopped, ['1']);
  assert.deepEqual(end.completed, ['2']);
  assert.ok(calls <= 1);
});

test('stopItem returns false for an item that is not in the batch or already done', async () => {
  const work = manual();
  const run = createBatchRun({ queue: ['1'], runItem: work.runItem });
  const done = run.start();
  await tick();
  assert.equal(run.stopItem('9'), false);
  await work.finish('1');
  await done;
  assert.equal(run.stopItem('1'), false);
});

test('a held item is skipped until it is released, then runs in the same batch', async () => {
  const work = manual();
  const run = createBatchRun({ queue: ['1', '2', '3'], runItem: work.runItem });
  const done = run.start();
  await tick();
  assert.equal(run.holdItem('2'), true);
  assert.deepEqual(run.snapshot().held, ['2']);
  await work.finish('1');
  assert.deepEqual(work.started, ['1', '3']);
  await work.finish('3');
  // Only the held item is left: the batch waits instead of ending.
  assert.equal(run.snapshot().status, 'paused');
  assert.match(run.snapshot().pauseReason || '', /held/);
  assert.equal(run.releaseItem('2'), true);
  await tick();
  assert.equal(run.snapshot().status, 'running');
  await work.finish('2');
  const end = await done;
  assert.equal(end.status, 'finished');
  assert.deepEqual(end.completed, ['1', '3', '2']);
});

test('a running item cannot be held, and holding twice changes nothing', async () => {
  const work = manual();
  const run = createBatchRun({ queue: ['1', '2'], runItem: work.runItem });
  const done = run.start();
  await tick();
  assert.equal(run.holdItem('1'), false);
  assert.equal(run.holdItem('2'), true);
  assert.equal(run.holdItem('2'), false);
  assert.equal(run.releaseItem('1'), false);
  await work.finish('1');
  run.releaseItem('2');
  await tick();
  await work.finish('2');
  await done;
});

test('stopping the last waiting item while the batch is held ends the batch', async () => {
  const work = manual();
  const run = createBatchRun({ queue: ['1', '2'], runItem: work.runItem });
  const done = run.start();
  await tick();
  run.holdItem('2');
  await work.finish('1');
  assert.equal(run.snapshot().status, 'paused');
  assert.equal(run.stopItem('2'), true);
  const end = await done;
  assert.equal(end.status, 'finished');
  assert.deepEqual(end.stopped, ['2']);
});

test('pause and resume still work with a held item in the queue', async () => {
  const work = manual();
  const run = createBatchRun({ queue: ['1', '2', '3'], runItem: work.runItem });
  const done = run.start();
  await tick();
  run.holdItem('2');
  run.pause();
  await work.finish('1');
  assert.equal(run.snapshot().status, 'paused');
  run.resume();
  await tick();
  assert.deepEqual(work.started, ['1', '3']);
  await work.finish('3');
  run.releaseItem('2');
  await tick();
  await work.finish('2');
  const end = await done;
  assert.deepEqual(end.completed, ['1', '3', '2']);
});

test('item state words and the progress line count stopped and held items', async () => {
  const work = manual();
  const run = createBatchRun({ queue: ['1', '2', '3', '4'], runItem: work.runItem });
  const done = run.start();
  await tick();
  run.holdItem('3');
  run.stopItem('4');
  const snapshot = run.snapshot();
  assert.equal(batchItemState(snapshot, '1'), 'running');
  assert.equal(batchItemState(snapshot, '2'), 'queued');
  assert.equal(batchItemState(snapshot, '3'), 'held');
  assert.equal(batchItemState(snapshot, '4'), 'stopped');
  assert.equal(batchItemState(null, '1'), 'none');
  const words = describeBatchProgress(snapshot);
  assert.match(words, /1 stopped/);
  assert.match(words, /1 held/);
  run.stop();
  await work.finish('1');
  await done;
});

test('stopping the whole batch still waits for the running item and keeps what is done', async () => {
  const work = manual();
  const run = createBatchRun({ queue: ['1', '2'], runItem: work.runItem });
  const done = run.start();
  await tick();
  run.stop();
  await work.finish('1');
  const end = await done;
  assert.equal(end.status, 'stopped');
  assert.deepEqual(end.completed, ['1']);
});
