import test from 'node:test';
import assert from 'node:assert/strict';
import { createBatchRun, isRateLimitFailure, LANE_RECOVERY_STREAK, MAX_RATE_WAITS } from './batchRun.ts';

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

/** A runItem whose items finish only when the test says so. */
const manual = () => {
  const waiting = new Map<string, (result: boolean | { ok: boolean; error?: string }) => void>();
  const started: string[] = [];
  return {
    started,
    runItem: (id: string) => new Promise<boolean | { ok: boolean; error?: string }>((resolve) => { started.push(id); waiting.set(id, resolve); }),
    finish: async (id: string, result: boolean | { ok: boolean; error?: string } = true) => { waiting.get(id)!(result); waiting.delete(id); await tick(); },
    /** The ids that were sent and have not been answered yet. */
    open: () => [...waiting.keys()],
  };
};

test('independent items fill every lane at once', async () => {
  const job = manual();
  const run = createBatchRun({ queue: ['a', 'b', 'c', 'd', 'e'], parallel: 4, runItem: job.runItem });
  const done = run.start();
  await tick();
  assert.deepEqual(job.started, ['a', 'b', 'c', 'd'], 'four start together, the fifth waits for a free lane');
  await job.finish('a');
  assert.deepEqual(job.started, ['a', 'b', 'c', 'd', 'e']);
  for (const id of ['b', 'c', 'd', 'e']) await job.finish(id);
  assert.equal((await done).status, 'finished');
});

test('a chained item waits for the item before it, while other items use the free lanes', async () => {
  const job = manual();
  // a -> b -> c is one chain; x and y are independent.
  const chain: Record<string, string> = { b: 'a', c: 'b' };
  const run = createBatchRun({
    queue: ['a', 'b', 'c', 'x', 'y'], parallel: 3,
    dependsOn: (id) => chain[id] ?? null,
    runItem: job.runItem,
  });
  const done = run.start();
  await tick();
  assert.deepEqual(job.started, ['a', 'x', 'y'], 'b and c wait; x and y take the other lanes');
  await job.finish('x');
  assert.deepEqual(job.started, ['a', 'x', 'y'], 'b still waits for a');
  await job.finish('a');
  assert.deepEqual(job.started, ['a', 'x', 'y', 'b'], 'b starts as soon as a is done');
  await job.finish('b');
  assert.deepEqual(job.started, ['a', 'x', 'y', 'b', 'c']);
  await job.finish('c');
  await job.finish('y');
  const end = await done;
  assert.equal(end.status, 'finished');
  assert.deepEqual(end.completed.sort(), ['a', 'b', 'c', 'x', 'y']);
});

test('one chain with several lanes still runs strictly in order', async () => {
  const job = manual();
  const chain: Record<string, string> = { b: 'a', c: 'b', d: 'c' };
  const run = createBatchRun({ queue: ['a', 'b', 'c', 'd'], parallel: 8, dependsOn: (id) => chain[id] ?? null, runItem: job.runItem });
  const done = run.start();
  await tick();
  assert.deepEqual(job.started, ['a']);
  for (const id of ['a', 'b', 'c']) {
    await job.finish(id);
  }
  assert.deepEqual(job.started, ['a', 'b', 'c', 'd']);
  await job.finish('d');
  assert.equal((await done).status, 'finished');
});

test('a failed item no longer holds back the item that followed it', async () => {
  const job = manual();
  const run = createBatchRun({ queue: ['a', 'b'], parallel: 2, pauseAfterFailures: 0, dependsOn: (id) => (id === 'b' ? 'a' : null), runItem: job.runItem });
  const done = run.start();
  await tick();
  assert.deepEqual(job.started, ['a']);
  await job.finish('a', false);
  assert.deepEqual(job.started, ['a', 'b'], 'b goes on (it films from its own frame)');
  await job.finish('b');
  assert.equal((await done).status, 'finished');
});

test('a held item does not hold back the item that follows it', async () => {
  const job = manual();
  const run = createBatchRun({ queue: ['a', 'b'], parallel: 2, dependsOn: (id) => (id === 'b' ? 'a' : null), runItem: job.runItem });
  run.holdItem('a'); // not running yet, so this does nothing
  const done = run.start();
  await tick();
  run.holdItem('b');
  assert.deepEqual(job.started, ['a']);
  run.releaseItem('b');
  await job.finish('a');
  await tick();
  assert.deepEqual(job.started, ['a', 'b']);
  await job.finish('b');
  assert.equal((await done).status, 'finished');
});

test('pause and stop work while a lane is waiting for a chained item', async () => {
  const job = manual();
  const run = createBatchRun({ queue: ['a', 'b'], parallel: 2, dependsOn: (id) => (id === 'b' ? 'a' : null), runItem: job.runItem });
  const done = run.start();
  await tick();
  run.stop();
  await job.finish('a');
  const end = await done;
  assert.equal(end.status, 'stopped');
  assert.deepEqual(job.started, ['a'], 'b never started');
});

test('words that mean "too many at once" are rate limits; other failures are not', () => {
  for (const text of ['429 Too Many Requests', 'Rate limit reached', 'Too many concurrent generations (limit 8)', 'You can run 4 generations at the same time', 'RESOURCE_EXHAUSTED']) {
    assert.equal(isRateLimitFailure(text), true, text);
  }
  for (const text of ['402 credits depleted', 'No storyboard frame yet', 'Failed to fetch', '', undefined]) {
    assert.equal(isRateLimitFailure(text), false, String(text));
  }
});

test('a rate limit takes one lane away, and calm items give it back', async () => {
  const job = manual();
  const lanesSeen: Array<[number, string]> = [];
  const queue = Array.from({ length: 14 }, (_, index) => `i${index}`);
  const run = createBatchRun({
    queue, parallel: 3, retries: 0, pauseAfterFailures: 0, sleep: () => new Promise<void>(() => {}),
    runItem: job.runItem,
    onLanes: (lanes, reason) => { lanesSeen.push([lanes, reason]); },
  });
  const done = run.start();
  await tick();
  assert.deepEqual(job.started, ['i0', 'i1', 'i2']);
  await job.finish('i0', { ok: false, error: '429 Too many requests' });
  assert.deepEqual(lanesSeen, [[2, 'backoff']]);
  assert.deepEqual(job.started, ['i0', 'i1', 'i2'], 'the refused item waits for a free place; nothing new starts');
  // Answer every open item well. After LANE_RECOVERY_STREAK good items in a row the third lane comes back, and every item is made.
  let guard = 0;
  while (run.snapshot().status === 'running' && guard < 100) {
    guard += 1;
    const next = job.open()[0];
    if (!next) break;
    await job.finish(next);
  }
  assert.ok(lanesSeen.some(([lanes, reason]) => lanes === 3 && reason === 'recovered'), 'the third lane came back');
  assert.ok(LANE_RECOVERY_STREAK >= 2);
  const end = await done;
  assert.equal(end.status, 'finished');
  assert.equal(end.completed.length, 14);
  assert.deepEqual(end.failed, []);
});

test('a burst of refusals settles on the number the provider accepted, not lower', async () => {
  const job = manual();
  const lanesSeen: number[] = [];
  const queue = Array.from({ length: 8 }, (_, index) => `i${index}`);
  const run = createBatchRun({
    queue, parallel: 8, retries: 0, pauseAfterFailures: 0, sleep: () => new Promise<void>(() => {}),
    runItem: job.runItem,
    onLanes: (lanes) => { lanesSeen.push(lanes); },
  });
  const done = run.start();
  await tick();
  assert.equal(job.started.length, 8);
  // The provider takes three and refuses five, one after the other.
  for (const id of ['i3', 'i4', 'i5', 'i6', 'i7']) await job.finish(id, { ok: false, error: '429 Too many concurrent generations (limit 3)' });
  assert.equal(lanesSeen[lanesSeen.length - 1], 3, 'it settles on the three that were accepted');
  assert.ok(lanesSeen.every((lanes) => lanes >= 3), 'it never goes below what the provider takes');
  let guard = 0;
  while (run.snapshot().status === 'running' && guard < 100) { guard += 1; const next = job.open()[0]; if (!next) break; await job.finish(next); }
  const end = await done;
  assert.equal(end.status, 'finished');
  assert.equal(end.completed.length, 8, 'the five that were refused were sent again once places were free');
});

test('an item refused because the plan is full waits for a free place and does not use up its retries', async () => {
  const job = manual();
  const run = createBatchRun({ queue: ['a', 'b', 'c', 'd'], parallel: 4, retries: 0, pauseAfterFailures: 0, sleep: () => new Promise<void>(() => {}), runItem: job.runItem });
  const done = run.start();
  await tick();
  assert.deepEqual(job.started, ['a', 'b', 'c', 'd']);
  await job.finish('d', { ok: false, error: 'HTTP 429: You already have 3 videos in progress. Wait for one to finish.' });
  assert.deepEqual(job.started, ['a', 'b', 'c', 'd'], 'd waits: nothing is sent while the three are still running');
  await job.finish('a');
  assert.deepEqual(job.started, ['a', 'b', 'c', 'd', 'd'], 'a place is free, so d is sent again');
  await job.finish('d');
  await job.finish('b');
  await job.finish('c');
  const end = await done;
  assert.equal(end.status, 'finished');
  assert.deepEqual(end.failed, [], 'no retries were configured and d still did not fail');
  assert.equal(end.completed.length, 4);
});

test('an item that keeps being refused fails after the wait limit, with the provider message', async () => {
  const lines: string[] = [];
  let calls = 0;
  const run = createBatchRun({
    queue: ['a'], parallel: 1, retries: 0, pauseAfterFailures: 0, sleep: async () => {},
    runItem: async () => { calls += 1; return { ok: false, error: '429 You already have 4 videos in progress' }; },
    onRetry: (id, attempt, error) => { lines.push(`${id}:${attempt}:${error}`); },
  });
  const end = await run.start();
  assert.equal(end.status, 'finished');
  assert.equal(end.failed.length, 1);
  assert.match(end.failed[0].error || '', /4 videos in progress/);
  assert.equal(calls, MAX_RATE_WAITS + 1, 'one first try and then one try for each wait');
  assert.equal(lines.length, MAX_RATE_WAITS);
});

test('a stop ends the wait of an item that is waiting for a free place', async () => {
  const job = manual();
  const run = createBatchRun({ queue: ['a', 'd'], parallel: 2, retries: 0, sleep: () => new Promise<void>(() => {}), runItem: job.runItem });
  const done = run.start();
  await tick();
  await job.finish('d', { ok: false, error: '429 too many concurrent' });
  run.stop();
  await job.finish('a');
  const end = await done;
  assert.equal(end.status, 'stopped');
  assert.deepEqual(job.started, ['a', 'd'], 'd was not sent again after the stop');
});

test('the lanes never drop below one', async () => {
  const lanesSeen: number[] = [];
  const run = createBatchRun({
    queue: ['a', 'b', 'c'], parallel: 2, retries: 0, pauseAfterFailures: 0, sleep: async () => {},
    runItem: async () => ({ ok: false, error: '429 rate limit' }),
    onLanes: (lanes) => { lanesSeen.push(lanes); },
  });
  const end = await run.start();
  assert.equal(end.status, 'finished');
  assert.deepEqual(lanesSeen, [1], 'one lane is always kept, so the batch can finish');
  assert.equal(end.failed.length, 3);
});

// --- A pool of places shared by several batches (the cap across Concept, Storyboard and Filming) ---

import { createSlotPool } from './generationSlots.ts';

test('two batches that share a pool stay within its size together', async () => {
  const pool = createSlotPool(() => 3);
  let running = 0; let peak = 0;
  const waiting = new Map<string, (ok: boolean) => void>();
  const started: string[] = [];
  const runItem = (id: string) => new Promise<boolean>((resolve) => {
    started.push(id); running += 1; peak = Math.max(peak, running);
    waiting.set(id, (ok) => { running -= 1; resolve(ok); });
  });
  const finish = async (id: string) => { waiting.get(id)!(true); waiting.delete(id); await tick(); };
  const a = createBatchRun({ queue: ['a1', 'a2', 'a3', 'a4'], parallel: 4, slots: pool, runItem });
  const b = createBatchRun({ queue: ['b1', 'b2', 'b3', 'b4'], parallel: 4, slots: pool, runItem });
  const doneA = a.start(); const doneB = b.start();
  await tick();
  assert.equal(started.length, 3, 'each wants four, the pool gives three in all');
  let guard = 0;
  while ((a.snapshot().status === 'running' || b.snapshot().status === 'running') && guard < 50) {
    guard += 1;
    const next = [...waiting.keys()][0];
    if (!next) break;
    await finish(next);
  }
  assert.equal((await doneA).status, 'finished');
  assert.equal((await doneB).status, 'finished');
  assert.equal(peak, 3, 'never more than three at once across both batches');
  assert.equal(started.length, 8);
  assert.equal(pool.inUse(), 0, 'every place was given back');
});

test('a batch that is stopped drops the places it is waiting for', async () => {
  const pool = createSlotPool(() => 1);
  const holder = {};
  const held = await pool.acquire(holder); // another batch holds the only place
  let sent = 0;
  const run = createBatchRun({ queue: ['x', 'y'], parallel: 2, slots: pool, runItem: async () => { sent += 1; return true; } });
  const done = run.start();
  await tick();
  assert.equal(pool.waiting(), 2, 'both lanes wait for a place');
  run.stop();
  const end = await done;
  assert.equal(end.status, 'stopped');
  assert.equal(sent, 0, 'nothing was sent');
  assert.equal(pool.waiting(), 0);
  held!();
  assert.equal(pool.inUse(), 0);
});

test('a lane with nothing to start does not take a place, so it cannot hold up another batch', async () => {
  const pool = createSlotPool(() => 2);
  const waiting = new Map<string, (ok: boolean) => void>();
  const runItem = (id: string) => new Promise<boolean>((resolve) => { waiting.set(id, resolve); });
  // one item and four lanes: only one lane has something to start
  const run = createBatchRun({ queue: ['only'], parallel: 4, slots: pool, runItem });
  const done = run.start();
  await tick();
  assert.equal(pool.inUse(), 1, 'one place for the one item');
  assert.equal(pool.waiting(), 0);
  waiting.get('only')!(true);
  assert.equal((await done).status, 'finished');
  assert.equal(pool.inUse(), 0);
});

test('a pause while waiting for a place starts nothing new', async () => {
  const pool = createSlotPool(() => 1);
  const held = await pool.acquire({});
  const started: string[] = [];
  const run = createBatchRun({ queue: ['p', 'q'], parallel: 1, slots: pool, runItem: async (id) => { started.push(id); return true; } });
  const done = run.start();
  await tick();
  run.pause();
  held!();
  await tick();
  assert.deepEqual(started, [], 'the place came while paused: the item was not started');
  assert.equal(run.snapshot().status, 'paused');
  run.resume();
  const end = await done;
  assert.equal(end.status, 'finished');
  assert.deepEqual(started, ['p', 'q']);
  assert.equal(pool.inUse(), 0);
});
