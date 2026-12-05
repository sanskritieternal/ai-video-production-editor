// Budgets for a project of 1,000 shots (audit Release 7). The baseline was measured first (qa-reports/scale/); each budget is about ten times the
// measured time, so a slow machine does not fail it and a real slowdown (for example something that becomes quadratic) does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { syntheticProjectJson, syntheticReferences, syntheticShots } from './syntheticProject.ts';
import { reconcileShotTracking } from './shotIdentity.ts';
import { findContinuityDefects } from './continuityDefects.ts';
import { buildCoverageReview } from './coverageReviewReport.ts';
import { makeRows, DEFAULT_BULK_SETTINGS, MAX_ROWS_UNBOUND } from './bulkQueue.ts';

const best = <T>(fn: () => T, runs = 3): { ms: number; result: T } => {
  let ms = Infinity; let result!: T;
  for (let i = 0; i < runs; i += 1) { const t = performance.now(); result = fn(); ms = Math.min(ms, performance.now() - t); }
  return { ms, result };
};

test('1,000 shots: saving, opening and the per-edit work stay inside their budgets', () => {
  const project = syntheticProjectJson({ shots: 1000 });
  const stringify = best(() => JSON.stringify(project));
  const text = stringify.result;
  assert.ok(text.length < 4 * 1024 * 1024, `project.json at 1,000 shots is ${Math.round(text.length / 1024)} KB`);
  assert.ok(stringify.ms < 50, `serialising took ${stringify.ms.toFixed(1)} ms (measured 2 ms)`);
  const parse = best(() => JSON.parse(text));
  assert.ok(parse.ms < 50, `parsing took ${parse.ms.toFixed(1)} ms (measured 2 ms)`);
  assert.equal(parse.result.projectHub.shotPrompts.length, 1000);

  const shots = syntheticShots({ shots: 1000 });
  const references = syntheticReferences(12);
  const reconcile = best(() => reconcileShotTracking(shots));
  assert.ok(reconcile.ms < 150, `shot tracking took ${reconcile.ms.toFixed(1)} ms (measured 6 ms)`);
  const continuity = best(() => findContinuityDefects(shots, references));
  assert.ok(continuity.ms < 100, `continuity checks took ${continuity.ms.toFixed(1)} ms (measured 1 ms)`);
  const review = best(() => buildCoverageReview(project.storyBible.script, shots, references));
  assert.ok(review.ms < 300, `the coverage review took ${review.ms.toFixed(1)} ms (measured 13 ms)`);
});

test('the bulk queue holds the rows of a project of 1,000 shots, and the unbound queue is capped at that size', () => {
  const prompts = Array.from({ length: 1500 }, (_, i) => ({ prompt: `Shot ${i + 1}` }));
  const t = performance.now();
  const rows = makeRows(prompts, DEFAULT_BULK_SETTINGS);
  const ms = performance.now() - t;
  assert.equal(rows.length, 1500);
  assert.ok(ms < 200, `making 1,500 rows took ${ms.toFixed(1)} ms`);
  assert.equal(MAX_ROWS_UNBOUND, 1000);
});
