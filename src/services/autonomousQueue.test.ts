import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutonomousQueue, type AutonomousProjectResult } from './autonomousQueue.ts';

const statuses = (queue: ReturnType<typeof createAutonomousQueue>) => queue.snapshot().projects.map((p) => `${p.path}:${p.status}`);

test('a project that keeps failing is parked and the queue moves on to the next', async () => {
  const calls: string[] = [];
  const queue = createAutonomousQueue({
    paths: ['a', 'b', 'c'],
    runProject: async (path) => {
      calls.push(path);
      return path === 'b' ? { ok: false, error: 'provider said no' } : true;
    },
  });
  const result = await queue.start();
  assert.equal(result.status, 'finished');
  assert.deepEqual(statuses(queue), ['a:done', 'b:needs-you', 'c:done']);
  assert.deepEqual(calls, ['a', 'b', 'b', 'b', 'c'], 'b is tried once plus 2 retries');
  assert.equal(result.projects[1].error, 'provider said no');
});

test('a retry that works clears the failure', async () => {
  let tries = 0;
  const queue = createAutonomousQueue({
    paths: ['a'],
    runProject: async () => (++tries < 3 ? { ok: false, error: 'rate limit' } : true),
  });
  await queue.start();
  assert.deepEqual(statuses(queue), ['a:done']);
  assert.equal(queue.snapshot().projects[0].error, undefined);
});

test('a thrown error counts as a failure', async () => {
  const queue = createAutonomousQueue({
    paths: ['a'],
    retries: 0,
    runProject: async () => { throw new Error('boom'); },
  });
  await queue.start();
  assert.equal(queue.snapshot().projects[0].error, 'boom');
  assert.equal(queue.snapshot().projects[0].status, 'needs-you');
});

test('a fatal error holds the whole queue and keeps that project first in line', async () => {
  const calls: string[] = [];
  let fatal = true;
  const queue = createAutonomousQueue({
    paths: ['a', 'b'],
    runProject: async (path): Promise<AutonomousProjectResult> => {
      calls.push(path);
      return path === 'a' && fatal ? { ok: false, error: 'out of credits', fatal: true } : true;
    },
  });
  const paused = await queue.start();
  assert.equal(paused.status, 'paused');
  assert.equal(paused.pauseReason, 'out of credits');
  assert.deepEqual(calls, ['a'], 'no retry and no next project after a fatal error');
  fatal = false;
  queue.resume();
  const finished = await queue.start();
  assert.equal(finished.status, 'finished');
  assert.deepEqual(statuses(queue), ['a:done', 'b:done']);
});

test('pause lets the running project finish, then holds; resume continues', async () => {
  const release = new Map<string, () => void>();
  const started: string[] = [];
  const queue = createAutonomousQueue({
    paths: ['a', 'b'],
    runProject: (path) => new Promise<boolean>((resolve) => { started.push(path); release.set(path, () => resolve(true)); }),
  });
  const run = queue.start();
  await Promise.resolve();
  queue.pause();
  assert.equal(queue.snapshot().status, 'pausing');
  release.get('a')!();
  const held = await run;
  assert.equal(held.status, 'paused');
  assert.deepEqual(started, ['a']);
  queue.resume();
  await Promise.resolve();
  release.get('b')!();
  const done = await queue.start();
  assert.equal(done.status, 'finished');
  assert.deepEqual(started, ['a', 'b']);
});

test('retryProject puts a parked project back and finishes it', async () => {
  let ok = false;
  const queue = createAutonomousQueue({
    paths: ['a'],
    retries: 0,
    runProject: async () => (ok ? true : { ok: false, error: 'bad folder' }),
  });
  await queue.start();
  assert.equal(queue.snapshot().projects[0].status, 'needs-you');
  ok = true;
  queue.retryProject('a');
  const done = await queue.start();
  assert.deepEqual(statuses(queue), ['a:done']);
  assert.equal(done.status, 'finished');
});

test('duplicate paths run once and a checkpoint resumes interrupted work', async () => {
  const calls: string[] = [];
  const queue = createAutonomousQueue({
    paths: [],
    initial: [
      { path: 'a', status: 'done', attempts: 1 },
      { path: 'b', status: 'running', attempts: 1 },
    ],
    runProject: async (path) => { calls.push(path); return true; },
  });
  await queue.start();
  assert.deepEqual(calls, ['b']);
  const dup = createAutonomousQueue({ paths: ['x', 'x'], runProject: async () => true });
  assert.equal(dup.snapshot().projects.length, 1);
});

test('a project added while the queue is going runs after the ones before it', async () => {
  const calls: string[] = [];
  let queue: ReturnType<typeof createAutonomousQueue>;
  queue = createAutonomousQueue({
    paths: ['a'],
    runProject: async (path) => {
      calls.push(path);
      if (path === 'a') {
        assert.equal(queue.addProject('b'), true);
        assert.equal(queue.addProject('b'), false);
      }
      return true;
    },
  });
  const end = await queue.start();
  assert.deepEqual(calls, ['a', 'b']);
  assert.equal(end.status, 'finished');
  // After it finished, adding another project starts the queue again.
  assert.equal(queue.addProject('c'), true);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(calls, ['a', 'b', 'c']);
  assert.equal(queue.snapshot().status, 'finished');
});
