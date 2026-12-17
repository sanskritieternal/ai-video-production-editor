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

// ---------------------------------------------------------------------------
// Stop, Hold and Release for one project (plan 99)

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
/** A runProject whose projects finish only when the test says so. */
const manualProjects = () => {
  const waiting = new Map<string, (result: AutonomousProjectResult) => void>();
  const started: string[] = [];
  return {
    started,
    runProject: (path: string) => new Promise<AutonomousProjectResult>((resolve) => { started.push(path); waiting.set(path, resolve); }),
    finish: async (path: string, result: AutonomousProjectResult = true) => { waiting.get(path)!(result); waiting.delete(path); await tick(); },
  };
};

test('stopping the running project parks it as stopped, calls its abort, does not retry it and the queue goes on', async () => {
  const work = manualProjects();
  const aborted: string[] = [];
  const queue = createAutonomousQueue({ paths: ['a', 'b'], runProject: work.runProject, abortProject: (path) => aborted.push(path) });
  const done = queue.start();
  await tick();
  assert.deepEqual(work.started, ['a']);
  assert.equal(queue.stopProject('a'), true);
  assert.deepEqual(aborted, ['a']);
  // The project winds down and answers with a failure (its checkpoint rejected): not retried.
  await work.finish('a', { ok: false, error: 'Stopped' });
  assert.deepEqual(work.started, ['a', 'b'], 'the next project started, a was not tried again');
  await work.finish('b');
  const end = await done;
  assert.equal(end.status, 'finished');
  assert.deepEqual(statuses(queue), ['a:needs-you', 'b:done']);
  assert.match(end.projects[0].error || '', /Stopped by you/);
});

test('a stopped project that had already finished stays done', async () => {
  const work = manualProjects();
  const queue = createAutonomousQueue({ paths: ['a'], runProject: work.runProject });
  const done = queue.start();
  await tick();
  queue.stopProject('a');
  await work.finish('a', true);
  await done;
  assert.deepEqual(statuses(queue), ['a:done']);
  // Running it again later is not treated as stopped.
  queue.retryProject('a');
  assert.deepEqual(statuses(queue), ['a:done']);
});

test('a fatal error from a project the user stopped does not hold the whole queue', async () => {
  const work = manualProjects();
  const queue = createAutonomousQueue({ paths: ['a', 'b'], runProject: work.runProject });
  const done = queue.start();
  await tick();
  queue.stopProject('a');
  await work.finish('a', { ok: false, error: 'insufficient credits', fatal: true });
  assert.equal(queue.snapshot().status, 'running');
  await work.finish('b');
  assert.equal((await done).status, 'finished');
  assert.deepEqual(statuses(queue), ['a:needs-you', 'b:done']);
});

test('stopping a waiting project parks it without starting it, and Retry puts it back', async () => {
  const work = manualProjects();
  const queue = createAutonomousQueue({ paths: ['a', 'b', 'c'], runProject: work.runProject });
  const done = queue.start();
  await tick();
  assert.equal(queue.stopProject('b'), true);
  assert.equal(queue.stopProject('zzz'), false);
  await work.finish('a');
  assert.deepEqual(work.started, ['a', 'c'], 'b was never started');
  await work.finish('c');
  await done;
  assert.deepEqual(statuses(queue), ['a:done', 'b:needs-you', 'c:done']);
  queue.retryProject('b');
  assert.equal(queue.snapshot().status, 'running');
  await tick();
  await work.finish('b');
  await tick();
  assert.deepEqual(statuses(queue), ['a:done', 'b:done', 'c:done']);
});

test('a held project is skipped until released; if only held projects are left the queue waits and says so', async () => {
  const work = manualProjects();
  const queue = createAutonomousQueue({ paths: ['a', 'b', 'c'], runProject: work.runProject });
  const done = queue.start();
  await tick();
  assert.equal(queue.holdProject('b'), true);
  assert.equal(queue.holdProject('b'), false);
  assert.equal(queue.holdProject('a'), false, 'a running project cannot be held');
  assert.equal(queue.snapshot().projects[1].held, true);
  await work.finish('a');
  assert.deepEqual(work.started, ['a', 'c']);
  await work.finish('c');
  const waiting = await done;
  assert.equal(waiting.status, 'paused');
  assert.match(waiting.pauseReason || '', /held/);
  assert.equal(queue.releaseProject('b'), true);
  assert.equal(queue.releaseProject('b'), false);
  await tick();
  assert.equal(queue.snapshot().status, 'running');
  await work.finish('b');
  assert.equal(queue.snapshot().status, 'finished');
  assert.deepEqual(statuses(queue), ['a:done', 'b:done', 'c:done']);
});

test('the whole-queue Pause, Resume and Stop still work next to held projects', async () => {
  const work = manualProjects();
  const queue = createAutonomousQueue({ paths: ['a', 'b', 'c'], runProject: work.runProject });
  const done = queue.start();
  await tick();
  queue.holdProject('c');
  queue.pause();
  await work.finish('a');
  assert.equal((await done).status, 'paused');
  queue.resume();
  await tick();
  assert.deepEqual(work.started, ['a', 'b']);
  queue.stop();
  await work.finish('b', { ok: false, error: 'Stopped' });
  assert.equal(queue.snapshot().status, 'stopped');
});
