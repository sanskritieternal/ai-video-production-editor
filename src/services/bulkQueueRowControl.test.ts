import test from 'node:test';
import assert from 'node:assert/strict';

import { addBulkPrompts, getBulkQueue, resetBulkQueueForTests, setBulkQueue } from './bulkQueue.ts';
import { holdBulkRow, isBulkRowHeld, releaseBulkRow, resetBulkRunnerForTests, runBulkQueue, stopBulkRow, getBulkRunState, stopBulkQueue } from './bulkQueueRunner.ts';
import type { MediaItem } from '../types';

const fakeItem = (row: { number: number }): MediaItem =>
  ({ id: `m${row.number}`, name: 'clip.mp4', type: 'video', url: `file:///tmp/${row.number}`, source: 'generated', duration: 4 } as MediaItem);
const wait = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const setup = () => {
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
  addBulkPrompts([{ prompt: 'a' }, { prompt: 'b' }, { prompt: 'c' }]);
  setBulkQueue((previous) => ({ ...previous, settings: { ...previous.settings, concurrency: 1 } }));
};

test('Stop on a running row ends its wait, drops its result and puts the row back to queued; the next row runs', async () => {
  setup();
  const started: number[] = [];
  const finishers = new Map<number, () => void>();
  const run = runBulkQueue({
    addMedia: () => undefined,
    generate: (row) => new Promise((resolve) => { started.push(row.number); finishers.set(row.number, () => resolve(fakeItem(row))); }),
  });
  await wait();
  assert.deepEqual(started, [1]);
  const first = getBulkQueue().rows[0];
  assert.equal(stopBulkRow(first.id), true);
  await wait();
  // The provider could not be called back, so the first row's answer comes late and is ignored.
  assert.deepEqual(started, [1, 2]);
  finishers.get(1)!();
  finishers.get(2)!();
  await wait();
  finishers.get(3)!();
  const result = await run;
  assert.equal(result.failed, 0);
  assert.equal(result.done, 2);
  const rows = getBulkQueue().rows;
  assert.equal(rows[0].status, 'queued');
  assert.match(rows[0].error || '', /Stopped/);
  assert.equal(rows[1].status, 'done');
  assert.equal(rows[2].status, 'done');
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
});

test('a held row is skipped, the run waits when only held rows are left, and a release carries on', async () => {
  setup();
  const started: number[] = [];
  const finishers = new Map<number, () => void>();
  const run = runBulkQueue({
    addMedia: () => undefined,
    generate: (row) => new Promise((resolve) => { started.push(row.number); finishers.set(row.number, () => resolve(fakeItem(row))); }),
  });
  await wait();
  const rows = getBulkQueue().rows;
  assert.equal(holdBulkRow(rows[1].id), true);
  assert.equal(isBulkRowHeld(rows[1].id), true);
  assert.equal(holdBulkRow(rows[0].id), false, 'a running row cannot be held');
  finishers.get(1)!();
  await wait();
  assert.deepEqual(started, [1, 3]);
  finishers.get(3)!();
  await wait();
  // Only the held row is left: the run waits instead of ending.
  assert.equal(getBulkRunState(), 'paused');
  assert.equal(releaseBulkRow(rows[1].id), true);
  await wait();
  assert.equal(getBulkRunState(), 'running');
  assert.deepEqual(started, [1, 3, 2]);
  finishers.get(2)!();
  const result = await run;
  assert.equal(result.done, 3);
  assert.equal(isBulkRowHeld(rows[1].id), false);
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
});

test('held rows stay queued when the run is stopped, and are not held in the next run', async () => {
  setup();
  const started: number[] = [];
  const finishers = new Map<number, () => void>();
  const run = runBulkQueue({
    addMedia: () => undefined,
    generate: (row) => new Promise((resolve) => { started.push(row.number); finishers.set(row.number, () => resolve(fakeItem(row))); }),
  });
  await wait();
  const rows = getBulkQueue().rows;
  holdBulkRow(rows[1].id);
  stopBulkQueue();
  finishers.get(1)!();
  const result = await run;
  assert.equal(result.stopped, true);
  assert.equal(isBulkRowHeld(rows[1].id), false);
  assert.deepEqual(getBulkQueue().rows.map((row) => row.status), ['done', 'queued', 'queued']);
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
});

test('Hold is refused when no run is going', () => {
  setup();
  assert.equal(holdBulkRow(getBulkQueue().rows[0].id), false);
  assert.equal(stopBulkRow(getBulkQueue().rows[0].id), false);
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
});

test('Stop on a running row also ends that row\'s retries: no second paid request after Stop', async () => {
  setup();
  setBulkQueue((previous) => ({ ...previous, settings: { ...previous.settings, retries: 3 } }));
  let calls = 0;
  const rejecters: Array<(error: Error) => void> = [];
  const run = runBulkQueue({
    addMedia: () => undefined,
    sleep: async () => undefined,
    generate: (row) => new Promise((resolve, reject) => { calls += 1; if (row.number === 1) rejecters.push(reject); else resolve(fakeItem(row)); }),
  });
  await wait();
  assert.equal(calls, 1);
  stopBulkRow(getBulkQueue().rows[0].id);
  // The provider call fails with a retryable error after the stop: it must not be sent again.
  rejecters[0](new Error('503 busy'));
  await wait(20);
  const result = await run;
  assert.equal(calls, 3, 'rows 2 and 3 ran once each; row 1 was not sent again');
  assert.equal(result.failed, 0);
  assert.equal(getBulkQueue().rows[0].status, 'queued');
  resetBulkQueueForTests();
  resetBulkRunnerForTests();
});
