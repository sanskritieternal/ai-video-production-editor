import test from 'node:test';
import assert from 'node:assert/strict';
import { type AgentLibrary, approvalErrors } from './agentRoute.ts';
import { createRun, type RunLibrary } from './brief.ts';
import { runAll, type RunAllDeps } from './runAll.ts';
import { repairRefusal } from './runAllRepair.ts';
import { startScript, withScript } from './script.ts';
import { emptyDraft, shotPlan, shotsOf, withShots } from './shots.ts';
import type { NextAction } from './agentRoute.ts';
import { DEFAULT_FRAME_RULES, type Run } from './types.ts';

// APP-291: Run all used to stop at the shots approval for one shot prompt of 41 words, although the app has a repair for it (Fix all). It now repairs first.

const lib: RunLibrary = { niches: [], structures: [], styles: [], frameRules: DEFAULT_FRAME_RULES };
const library = { niches: [], structures: [], settings: { frameRules: DEFAULT_FRAME_RULES }, extras: [] } as unknown as AgentLibrary;
const words = (n: number): string => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

/** A run with one scene of two narrated shots, each with a written prompt. */
const runWithShots = (prompts: [string, string]): Run => {
  let run = createRun('Why kites fly', 'General', 'step-by-step', lib);
  Object.assign(run.brief, { lengthSeconds: '16', secondsPerShot: '8', productionFormat: 'explainer' });
  const script = startScript(run);
  const line = (text: string) => ({ speaker: 'NARRATOR (V.O.)', text });
  script.scenes = [{ chapter: 0, slugline: 'EXT. ROOFTOP - DAY', action: 'A kite rises.', environment: '', characters: [], facts: [], shots: 2, lines: [line('One.'), line('Two.')] }];
  run = withScript(run, script);
  const plan = shotPlan(run).filter((s) => s.kind === 'narrated');
  const drafts: Record<string, ReturnType<typeof emptyDraft>> = {};
  plan.forEach((s, i) => { drafts[s.key] = { ...emptyDraft(), prompt: prompts[i] ?? '' }; });
  return withShots(run, { ...shotsOf(run), drafts });
};
const longPromptErrors = (run: Run, target = 'shots') => approvalErrors(run, target, library).filter((text) => /prompt has \d+ words \(max 40\)/.test(text));

test('the errors that keep the shots from being approved name the long prompt, and the repair shortens it', async () => {
  const run = runWithShots([words(41), 'a short prompt']);
  assert.equal(longPromptErrors(run).length, 1, 'the checker names the prompt of 41 words');
  const asked: string[] = [];
  const repaired = await repairRefusal(async (prompt) => { asked.push(prompt); return JSON.stringify({ prompt: words(30) }); }, run, 'shots', library);
  assert.ok(repaired);
  assert.equal(repaired.failure, null);
  assert.equal(repaired.notes.length, 1);
  assert.match(repaired.notes[0], /Repaired the prompt of S\d+-\d+/);
  assert.equal(asked.length, 1, 'one request for the one long prompt');
  assert.equal(longPromptErrors(repaired.run).length, 0, 'the error is gone after the repair');
});

test('the repair says so when it cannot do anything: nothing to repair, a refused step it has no repair for, a bad model answer', async () => {
  const fine = runWithShots(['a short prompt', 'another short prompt']);
  assert.equal(await repairRefusal(async () => '{}', fine, 'shots', library), null, 'no long prompt, so there is no repair to offer');
  assert.equal(await repairRefusal(async () => '{}', runWithShots([words(41), 'x']), 'bible', library), null, 'only the shots and the package check have repairs');
  const bad = await repairRefusal(async () => JSON.stringify({ prompt: words(44) }), runWithShots([words(41), 'x']), 'shots', library);
  assert.ok(bad);
  assert.deepEqual(bad.notes, [], 'a model prompt that is still too long changes nothing');
  assert.match(bad.failure ?? '', /still has 44 words/);
});

// ---- the loop ----

type Fake = Run & { done: string[] };
const fake = (): Fake => ({ done: [] } as unknown as Fake);
const plan: NextAction[] = [
  { action: 'draft', step: 'shots:1', why: 'empty' },
  { action: 'approve', target: 'shots', why: 'ready' },
  { action: 'done', why: 'Steps 1 to 6 are approved.' },
];
const deps = (over: Partial<RunAllDeps> = {}): RunAllDeps & { saved: number; approvals: number } => {
  const out = {
    saved: 0, approvals: 0,
    next: (run: Run) => plan[Math.min((run as Fake).done.filter((d) => d.startsWith('d:') || d.startsWith('a:')).length, plan.length - 1)],
    draft: async (run: Run, step: string) => ({ ...(run as Fake), done: [...(run as Fake).done, `d:${step}`] } as unknown as Run),
    approve: (run: Run, target: string) => { out.approvals += 1; return { ...(run as Fake), done: [...(run as Fake).done, `a:${target}`] } as unknown as Run; },
    unticked: () => 0,
    save: () => { out.saved += 1; },
    ...over,
  };
  return out;
};
const refuseUntilRepaired = (): Partial<RunAllDeps> => ({
  approve: (run, target) => { if (!(run as Fake).done.includes('repaired')) throw new Error('The shots still have errors.'); return { ...(run as Fake), done: [...(run as Fake).done, `a:${target}`] } as unknown as Run; },
});

test('Run all repairs a refused approval, saves the repair and approves again', async () => {
  const d = deps({ ...refuseUntilRepaired(), repair: async (run) => ({ run: { ...(run as Fake), done: [...(run as Fake).done, 'repaired'] } as unknown as Run, notes: ['Repaired the prompt of S02-01.'] }) });
  const result = await runAll(fake(), d);
  assert.equal(result.stop.kind, 'done');
  assert.deepEqual(result.log, ['drafted shots:1', 'repaired: Repaired the prompt of S02-01.', 'approved shots']);
  assert.equal(d.saved, 3, 'the draft, the repair and the approval are each saved');
});

test('Run all stops with the refusal when there is nothing to repair, when the repair does not cure it twice, and when it fails', async () => {
  const none = await runAll(fake(), deps({ ...refuseUntilRepaired(), repair: async () => null }));
  assert.equal(none.stop.kind, 'refused');
  assert.equal(none.stop.text, 'The shots still have errors.', 'the refusal is told as before');
  assert.equal(none.stop.target, 'shots');

  let rounds = 0;
  const notCured = await runAll(fake(), deps({ approve: () => { throw new Error('The shots still have errors.'); }, repair: async (run) => { rounds += 1; return { run, notes: [`round ${rounds}`] }; } }));
  assert.equal(notCured.stop.kind, 'refused');
  assert.equal(rounds, 2, 'two repair rounds, then the refusal');
  assert.deepEqual(notCured.log, ['drafted shots:1', 'repaired: round 1', 'repaired: round 2']);

  const failed = await runAll(fake(), deps({ ...refuseUntilRepaired(), repair: async () => { throw new Error('The model is not ready.'); } }));
  assert.equal(failed.stop.kind, 'refused');
  assert.match(failed.stop.text, /The shots still have errors\. Run all tried to repair it: The model is not ready\./);

  const nothingDone = await runAll(fake(), deps({ ...refuseUntilRepaired(), repair: async (run) => ({ run, notes: [], failure: 'The model\'s prompt for S02-01 still has 44 words.' }) }));
  assert.match(nothingDone.stop.text, /Run all tried to repair it: The model's prompt for S02-01 still has 44 words\./);
});

test('without a repair function Run all behaves as before', async () => {
  const result = await runAll(fake(), deps({ approve: () => { throw new Error('The shots still have errors.'); } }));
  assert.equal(result.stop.kind, 'refused');
  assert.deepEqual(result.log, ['drafted shots:1']);
});

test('Run all tidies the warnings of the package check once before it approves the check (APP-290)', async () => {
  const checkPlan: NextAction[] = [{ action: 'approve', target: 'check', why: 'ready' }, { action: 'done', why: 'done' }];
  let calls = 0;
  const d = deps({
    next: (run) => checkPlan[Math.min((run as Fake).done.length, checkPlan.length - 1)],
    tidy: async (run, target) => { calls += 1; return target === 'check' ? { run: { ...(run as Fake), done: [...(run as Fake).done] } as unknown as Run, notes: ['S05-01 says "No factual claim" (its chapter has no opened source).'] } : null; },
  });
  const result = await runAll(fake(), d);
  assert.equal(result.stop.kind, 'done');
  assert.equal(calls, 1);
  assert.deepEqual(result.log, ['tidied: S05-01 says "No factual claim" (its chapter has no opened source).', 'approved check']);
});
