import test from 'node:test';
import assert from 'node:assert/strict';
import { runAutonomousProject, isFatalGenerationError, type AutonomousDeps, type AutonomousShot, type AutonomousReference } from './autonomousProject.ts';

const makeDeps = (overrides: { empty?: boolean; failShots?: number[]; scriptFolder?: string | null; fatalOn?: string } = {}) => {
  const calls: string[] = [];
  const state = {
    projectPath: '/p' as string | null,
    shotPrompts: (overrides.empty ? [] : [1, 2, 3, 4, 5].map((shot) => ({ shot }))) as AutonomousShot[],
    references: (overrides.empty ? [] : [{ id: 'r1', name: 'Hero' }]) as AutonomousReference[],
  };
  let exported = false;
  const tools: AutonomousDeps['tools'] = {
    project_open: async () => { calls.push('open'); },
    project_import_package: async () => {
      calls.push('import');
      state.shotPrompts = [1, 2, 3, 4, 5].map((shot) => ({ shot }));
      state.references = [{ id: 'r1', name: 'Hero' }];
    },
    project_save: async () => { calls.push('save'); },
    project_generate: async () => { calls.push('concepts'); state.references.forEach((ref) => { ref.imageUrl = 'x'; }); },
    project_generate_shot_images: async ({ shots }: { shots: number[] }) => {
      calls.push(`images:${shots.join(',')}`);
      if (overrides.fatalOn === 'images') return { results: [{ shot: shots[0], ok: false, error: 'Insufficient credits' }] };
      const results = shots.map((shot) => {
        if (overrides.failShots?.includes(shot)) return { shot, ok: false, error: 'content blocked' };
        state.shotPrompts.find((entry) => entry.shot === shot)!.imageUrl = 'f';
        return { shot, ok: true };
      });
      return { results };
    },
    project_generate_shot_videos: async ({ shots }: { shots: number[] }) => {
      calls.push(`videos:${shots.join(',')}`);
      shots.forEach((shot) => { state.shotPrompts.find((entry) => entry.shot === shot)!.videoUrl = 'v'; });
      return { results: shots.map((shot) => ({ shot, ok: true })) };
    },
  };
  const deps: AutonomousDeps = {
    tools,
    getState: () => state,
    scriptFolderFor: () => (overrides.scriptFolder === undefined ? '/script' : overrides.scriptFolder),
    exportOutput: async () => { exported = true; },
    chunkSize: 2,
  };
  return { deps, calls, state, wasExported: () => exported };
};

test('imports, generates in chunks, exports, and reports success', async () => {
  const { deps, calls, wasExported } = makeDeps({ empty: true });
  assert.equal(await runAutonomousProject('/p', deps), true);
  assert.ok(calls.includes('import'));
  assert.ok(calls.includes('concepts'));
  assert.deepEqual(calls.filter((c) => c.startsWith('images:')), ['images:1,2', 'images:3,4', 'images:5']);
  assert.deepEqual(calls.filter((c) => c.startsWith('videos:')), ['videos:1,2', 'videos:3,4', 'videos:5']);
  assert.ok(wasExported());
});

test('a project that already has shots is not imported again', async () => {
  const { deps, calls } = makeDeps();
  await runAutonomousProject('/p', deps);
  assert.ok(!calls.includes('import'));
});

test('a project with no linked script folder asks for one', async () => {
  const { deps, calls } = makeDeps({ scriptFolder: null });
  const result = await runAutonomousProject('/p', deps) as { ok: boolean; error?: string };
  assert.equal(result.ok, false);
  assert.match(result.error || '', /script folder/);
  assert.deepEqual(calls, []);
});

test('shots whose frame failed fail the project with the reason, and videos are not started', async () => {
  const { deps, calls } = makeDeps({ failShots: [3] });
  const result = await runAutonomousProject('/p', deps) as { ok: boolean; error?: string; fatal?: boolean };
  assert.equal(result.ok, false);
  assert.match(result.error || '', /1 shot have no storyboard frame/);
  assert.match(result.error || '', /content blocked/);
  assert.equal(result.fatal, false);
  assert.ok(!calls.some((c) => c.startsWith('videos:')));
});

test('a credits error is fatal and stops at once', async () => {
  const { deps, calls } = makeDeps({ fatalOn: 'images' });
  const result = await runAutonomousProject('/p', deps) as { ok: boolean; fatal?: boolean };
  assert.equal(result.fatal, true);
  assert.deepEqual(calls.filter((c) => c.startsWith('images:')), ['images:1,2']);
});

test('a stop from the checkpoint ends the run', async () => {
  const { deps } = makeDeps();
  deps.checkpoint = async () => { throw new Error('Stopped'); };
  const result = await runAutonomousProject('/p', deps) as { ok: boolean; error?: string };
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Stopped');
});

test('fatal error detection', () => {
  assert.equal(isFatalGenerationError('Insufficient credits'), true);
  assert.equal(isFatalGenerationError('Invalid API key'), true);
  assert.equal(isFatalGenerationError('content blocked'), false);
});

test('beforeStep is called before each step that has work, in order, and the step waits for it (Project Setup pause rule)', async () => {
  const { deps, calls } = makeDeps({ empty: true });
  const seen: string[] = [];
  let release: (() => void) | null = null;
  deps.beforeStep = (step) => {
    seen.push(step.id);
    // The run is held here until the person resumes: nothing after this step may have started.
    if (step.id === 'concept') return new Promise<void>((resolve) => { release = resolve; });
  };
  const done = runAutonomousProject('/p', deps);
  for (let i = 0; i < 20 && !release; i += 1) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(seen, ['script', 'concept']);
  assert.equal(calls.includes('concepts'), false, 'the paid step has not started while the run waits');
  release!();
  assert.equal(await done, true);
  assert.deepEqual(seen, ['script', 'concept', 'storyboard', 'filming', 'output']);
});

test('beforeStep skips steps with nothing left to do, and a rejection stops the run', async () => {
  const { deps } = makeDeps();
  const seen: Array<{ id: string; paid: boolean }> = [];
  deps.beforeStep = (step) => { seen.push({ id: step.id, paid: step.paid }); };
  await runAutonomousProject('/p', deps);
  assert.deepEqual(seen.map((step) => step.id), ['concept', 'storyboard', 'filming', 'output'], 'the script step is skipped when shots already exist');
  assert.deepEqual(seen.filter((step) => step.paid).map((step) => step.id), ['concept', 'storyboard', 'filming']);
  const second = makeDeps();
  second.deps.beforeStep = () => { throw new Error('Stopped'); };
  const result = await runAutonomousProject('/p', second.deps);
  assert.equal(typeof result === 'object' && result.ok, false);
  assert.equal(second.calls.includes('concepts'), false);
});
