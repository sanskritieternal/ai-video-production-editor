import test from 'node:test';
import assert from 'node:assert/strict';

import { runAll, type RunAllDeps } from './runAll.ts';
import type { NextAction } from './agentRoute.ts';
import type { Run } from './types.ts';

// A run is only a list of what has happened here; the plan says what is next after each move.
type Fake = Run & { done: string[] };
const fake = (): Fake => ({ done: [] } as unknown as Fake);
const plan: NextAction[] = [
  { action: 'draft', step: 'brief', why: 'empty' },
  { action: 'approve', target: 'brief', why: 'ready' },
  { action: 'draft', step: 'research', why: 'empty' },
  { action: 'approve', target: 'research', why: 'facts' },
  { action: 'draft', step: 'bible:world', why: 'empty' },
  { action: 'approve', target: 'bible', why: 'ready' },
  { action: 'done', why: 'Steps 1 to 6 are approved.' },
];
const deps = (over: Partial<RunAllDeps> = {}): RunAllDeps & { saved: number } => {
  const out = {
    saved: 0,
    next: (run: Run) => plan[Math.min((run as Fake).done.length, plan.length - 1)],
    draft: async (run: Run, step: string) => ({ ...(run as Fake), done: [...(run as Fake).done, `d:${step}`] } as unknown as Run),
    approve: (run: Run, target: string) => ({ ...(run as Fake), done: [...(run as Fake).done, `a:${target}`] } as unknown as Run),
    unticked: () => 0,
    save: () => { out.saved += 1; },
    ...over,
  };
  return out;
};

test('Run all drafts what is empty and approves what is ready, in order, and stops at step 7 (APP-244)', async () => {
  const d = deps();
  const result = await runAll(fake(), d);
  assert.equal(result.stop.kind, 'done');
  assert.match(result.stop.text, /Step 7 puts the package into a project/);
  assert.deepEqual(result.log, ['drafted brief', 'approved brief', 'drafted research', 'approved research', 'drafted bible:world', 'approved bible']);
  assert.equal(d.saved, 6, 'the run is saved after every step');
});

test('Run all stops at the research sources and says how many are not ticked, then carries on when they are', async () => {
  let open = 3;
  const d = deps({ unticked: () => open });
  const first = await runAll(fake(), d);
  assert.equal(first.stop.kind, 'research-tick');
  assert.match(first.stop.text, /3 sources with a link that you have not opened and ticked/);
  assert.deepEqual(first.log, ['drafted brief', 'approved brief', 'drafted research'], 'it did everything up to the tick');
  open = 1;
  assert.match((await runAll(first.run, d)).stop.text, /1 source with a link/);
  open = 0;
  const rest = await runAll(first.run, d);
  assert.equal(rest.stop.kind, 'done');
  assert.deepEqual(rest.log, ['approved research', 'drafted bible:world', 'approved bible']);
});

test('Run all stops with the refusal when the app will not approve a step, and when the model fails', async () => {
  const refused = await runAll(fake(), deps({ approve: (run, target) => { if (target === 'research') throw new Error('The research still has errors, so it was not approved: a fact has no source'); return { ...(run as Fake), done: [...(run as Fake).done, `a:${target}`] } as unknown as Run; } }));
  assert.equal(refused.stop.kind, 'refused');
  assert.equal(refused.stop.target, 'research', 'the refused step is named, so the page can open it');
  assert.match(refused.stop.text, /research still has errors/);
  assert.deepEqual(refused.log, ['drafted brief', 'approved brief', 'drafted research']);
  const failed = await runAll(fake(), deps({ draft: async (run, step) => { if (step === 'research') throw new Error('Quota used up.'); return { ...(run as Fake), done: [...(run as Fake).done, `d:${step}`] } as unknown as Run; } }));
  assert.equal(failed.stop.kind, 'failed');
  assert.match(failed.stop.text, /could not do "research": Quota used up\. Everything done so far is saved/);
});

test('Run all stops when Stop is pressed, and when a draft does not move the run on', async () => {
  let calls = 0;
  const stopped = await runAll(fake(), deps({ cancelled: () => { calls += 1; return calls > 2; } }));
  assert.equal(stopped.stop.kind, 'cancelled');
  assert.equal(stopped.log.length, 2);
  // A draft that changes nothing is asked twice, then reported, not asked for ever.
  const stuck = await runAll(fake(), deps({ next: () => ({ action: 'draft', step: 'research', why: 'The research is empty.' }), draft: async (run) => run }));
  assert.equal(stuck.stop.kind, 'stuck');
  assert.match(stuck.stop.text, /did not fill it in after two tries/);
  assert.equal(stuck.log.length, 2);
});

test('Run all gives up after the step limit instead of looping', async () => {
  let n = 0;
  const result = await runAll(fake(), deps({ next: () => ({ action: 'draft', step: `chapter:${(n += 1)}`, why: 'more' }), draft: async (run) => run }), 5);
  assert.equal(result.stop.kind, 'stuck');
  assert.match(result.stop.text, /stopped after 5 steps/);
});
