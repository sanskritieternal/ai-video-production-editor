import test from 'node:test';
import assert from 'node:assert/strict';
import { createBatchRun } from './batchRun.ts';

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

test('a spending limit pauses the batch before the next item is started, and the item is not lost', async () => {
  const ran: string[] = [];
  let attempts = 0;
  const run = createBatchRun({
    queue: ['a', 'b', 'c', 'd'],
    parallel: 1,
    spendCheck: (started) => (started >= 2 ? { ok: false, reason: 'Stopped: this run reached its limit of 2 paid items.' } : { ok: true }),
    onAttempt: () => { attempts += 1; },
    runItem: async (id) => { ran.push(id); return true; },
    sleep: async () => undefined,
  });
  void run.start();
  for (let i = 0; i < 10; i += 1) await tick();
  const snap = run.snapshot();
  assert.deepEqual(ran, ['a', 'b'], 'only the allowed items were started');
  assert.equal(attempts, 2);
  assert.equal(snap.status, 'paused');
  assert.match(snap.pauseReason || '', /limit of 2 paid items/);
  assert.deepEqual(snap.pending, ['c', 'd'], 'the blocked item is still waiting, not dropped or marked failed');
  assert.equal(snap.failed.length, 0);
});

test('every retry counts as a submission and is checked against the limit', async () => {
  let calls = 0;
  const run = createBatchRun({
    queue: ['a'],
    parallel: 1,
    retries: 5,
    isRetryable: () => true,
    retryDelayMs: () => 0,
    sleep: async () => undefined,
    spendCheck: (started) => (started >= 3 ? { ok: false, reason: 'Stopped: limit reached.' } : { ok: true }),
    runItem: async () => { calls += 1; return { ok: false, error: 'timed out' }; },
  });
  void run.start();
  for (let i = 0; i < 15; i += 1) await tick();
  assert.equal(calls, 3, 'the item is tried three times, then the limit stops the retries (worst case was six)');
  const snap = run.snapshot();
  assert.equal(snap.failed.length, 1);
  assert.match(snap.failed[0].error || '', /limit reached/);
});

test('without a spend check nothing changes', async () => {
  const ran: string[] = [];
  const run = createBatchRun({ queue: ['a', 'b'], parallel: 1, runItem: async (id) => { ran.push(id); return true; } });
  const done = await run.start();
  assert.deepEqual(ran, ['a', 'b']);
  assert.equal(done.status, 'finished');
});
