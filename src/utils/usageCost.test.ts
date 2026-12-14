import test from 'node:test';
import assert from 'node:assert/strict';

import { observedModelsWithoutRate, partialNote, summarizeByScene, summarizeUsage } from './usageCost.ts';
import type { CostEstimateEntry, CostRate, UsageEntry } from '../types.ts';

let n = 0;
const entry = (provider: UsageEntry['provider'], model: string | undefined, kind: UsageEntry['kind'], units: number): UsageEntry =>
  ({ id: `e${++n}`, provider, model, kind, units, unitLabel: 'request', createdAt: '2026-12-14T00:00:00Z' });
const rate = (provider: CostRate['provider'], kind: CostRate['kind'], unitCost: number, model?: string): CostRate =>
  ({ id: `r${++n}`, provider, model, kind, unitCost, unitLabel: 'request' });

test('a line with no rate is not priced and the total is partial (it used to be added as 0)', () => {
  const entries = [entry('fal', 'a', 'image', 4), entry('replicate', 'b', 'video', 2), entry('gemini', 'c', 'analysis', 10)];
  const summary = summarizeUsage(entries, [rate('fal', 'image', 0.5, 'a'), rate('replicate', 'video', 2, 'b')]);
  assert.equal(summary.pricedTotal, 2 + 4);
  assert.equal(summary.unpricedLines, 1);
  assert.equal(summary.partial, true);
  const unpriced = summary.lines.find((line) => line.model === 'c');
  assert.equal(unpriced?.priced, false);
  assert.equal(unpriced?.cost, null);
  assert.equal(unpriced?.unitCost, null);
  assert.equal(partialNote(summary), 'Partial: 1 line not priced');
});

test('adding the missing rate later prices the line and clears the partial mark', () => {
  const entries = [entry('fal', 'a', 'image', 4), entry('gemini', 'c', 'analysis', 10)];
  const rates = [rate('fal', 'image', 0.5, 'a')];
  assert.equal(summarizeUsage(entries, rates).partial, true);
  const done = summarizeUsage(entries, [...rates, rate('gemini', 'analysis', 0.01, 'c')]);
  assert.equal(done.partial, false);
  assert.equal(done.unpricedLines, 0);
  assert.ok(Math.abs(done.pricedTotal - (2 + 0.1)) < 1e-9);
  assert.equal(partialNote(done), '');
});

test('a rate of 0 is a price (free), no rate is not; work on this machine is free on purpose', () => {
  const free = summarizeUsage([entry('fal', 'a', 'image', 3)], [rate('fal', 'image', 0, 'a')]);
  assert.equal(free.partial, false);
  assert.equal(free.lines[0].cost, 0);
  const local = summarizeUsage([entry('local', 'whisper', 'audio', 5)], []);
  assert.equal(local.partial, false);
  assert.equal(local.lines[0].priced, true);
  assert.equal(local.lines[0].cost, 0);
});

test('a provider-wide rate prices a model that has no rate of its own; a model rate wins over it', () => {
  const entries = [entry('fal', 'm1', 'image', 2), entry('fal', 'm2', 'image', 2)];
  const summary = summarizeUsage(entries, [rate('fal', 'image', 1), rate('fal', 'image', 5, 'm2')]);
  assert.equal(summary.partial, false);
  assert.equal(summary.lines.find((l) => l.model === 'm1')?.cost, 2);
  assert.equal(summary.lines.find((l) => l.model === 'm2')?.cost, 10);
});

test('units of the same model and kind are added into one line; no entries is an empty, complete summary', () => {
  const summary = summarizeUsage([entry('fal', 'a', 'image', 1), entry('fal', 'a', 'image', 2)], [rate('fal', 'image', 1, 'a')]);
  assert.equal(summary.lines.length, 1);
  assert.equal(summary.lines[0].units, 3);
  const empty = summarizeUsage([], []);
  assert.deepEqual([empty.lines.length, empty.pricedTotal, empty.partial], [0, 0, false]);
  assert.equal(partialNote({ unpricedLines: 3 }), 'Partial: 3 lines not priced');
});

test('failed and cancelled attempts are pending: not in any line or total, and they make the total partial', () => {
  const ok = entry('fal', 'a', 'video', 2);
  const failed = { ...entry('fal', 'a', 'video', 1), outcome: 'failed' as const };
  const cancelled = { ...entry('fal', 'a', 'video', 1), outcome: 'cancelled' as const };
  const summary = summarizeUsage([ok, failed, cancelled], [rate('fal', 'video', 1, 'a')]);
  assert.equal(summary.lines[0].units, 2, 'only the succeeded attempt is counted');
  assert.equal(summary.pricedTotal, 2);
  assert.equal(summary.pendingAttempts, 2);
  assert.equal(summary.partial, true);
  assert.equal(partialNote(summary), 'Partial: 2 failed or cancelled attempts with no known charge');
  const both = summarizeUsage([failed, entry('gemini', 'c', 'analysis', 1)], []);
  assert.equal(partialNote(both), 'Partial: 1 line not priced; 1 failed or cancelled attempt with no known charge');
  assert.equal(summarizeUsage([{ ...ok, outcome: 'succeeded' }], [rate('fal', 'video', 1, 'a')]).partial, false);
});

// ---- by scene (plan 98 stage 4) ----

const tagged = (e: UsageEntry, scene: number | undefined, shot: number | undefined, attempt: number, outcome?: UsageEntry['outcome']): UsageEntry =>
  ({ ...e, sceneNumber: scene, shot, jobId: `j${scene}-${shot}`, attempt, outcome });

/** A small fictional project: three shots over two scenes, one retried, one failed attempt, voice and an analysis call with no scene. */
const fictionalProject = () => {
  const video = (scene: number, shot: number, attempt: number, outcome?: UsageEntry['outcome']) => tagged(entry('fal', 'v', 'video', 1), scene, shot, attempt, outcome);
  const entries: UsageEntry[] = [
    video(1, 1, 1, 'succeeded'),
    video(1, 2, 1, 'succeeded'),
    video(1, 2, 2, 'succeeded'),
    tagged(entry('fal', 'i', 'image', 1), 1, 1, 1, 'succeeded'),
    video(2, 3, 1, 'failed'),
    video(2, 3, 2, 'succeeded'),
    entry('elevenlabs', 'e', 'audio', 4),
    entry('gemini', 'g', 'analysis', 3),
  ];
  const rates = [rate('fal', 'video', 10, 'v'), rate('fal', 'image', 2, 'i'), rate('elevenlabs', 'audio', 0.5, 'e')];
  return { entries, rates };
};

test('by scene: the biggest scene and shot, retries, pending attempts, and the group with no scene last', () => {
  const { entries, rates } = fictionalProject();
  const result = summarizeByScene(entries, rates);
  assert.deepEqual(result.scenes.map((s) => s.scene), [1, 2, null]);
  const [one, two, none] = result.scenes;
  assert.deepEqual([one.cost, one.entries, one.retries, one.pendingAttempts], [32, 4, 1, 0]);
  assert.deepEqual([two.cost, two.entries, two.retries, two.pendingAttempts], [10, 1, 1, 1]);
  assert.deepEqual([none.cost, none.entries, none.unpriced], [2, 2, 1]);
  assert.equal(result.topScene?.scene, 1);
  assert.deepEqual([one.topShot?.shot, one.topShot?.cost], [2, 20], 'shot 2 was filmed twice');
  assert.equal(none.topShot, null);
  assert.equal(result.tagged, true);
});

test('by scene adds up to the same total as the lines above it, and a failed attempt is in no cost', () => {
  const { entries, rates } = fictionalProject();
  const byScene = summarizeByScene(entries, rates);
  const lines = summarizeUsage(entries, rates);
  assert.equal(byScene.pricedTotal, lines.pricedTotal);
  assert.equal(byScene.pricedTotal, 44);
  assert.equal(lines.pendingAttempts, byScene.scenes.reduce((sum, s) => sum + s.pendingAttempts, 0));
  assert.equal(lines.unpricedLines, 1);
});

test('by scene: nothing tagged means nothing to show by scene; an old ledger is one group with no scene', () => {
  const old = [entry('fal', 'v', 'video', 2), entry('fal', 'i', 'image', 1)];
  const result = summarizeByScene(old, [rate('fal', 'video', 10, 'v'), rate('fal', 'image', 2, 'i')]);
  assert.equal(result.tagged, false);
  assert.equal(result.topScene, null);
  assert.deepEqual(result.scenes.map((s) => [s.scene, s.cost, s.entries]), [[null, 22, 2]]);
  assert.deepEqual(summarizeByScene([], []).scenes, []);
});

test('by scene: a scene with no priced entry has no top scene or shot, and an unpriced entry is counted, not added as 0', () => {
  const only = [tagged(entry('gemini', 'g', 'analysis', 5), 4, 9, 1, 'succeeded')];
  const result = summarizeByScene(only, []);
  assert.equal(result.topScene, null);
  assert.deepEqual([result.scenes[0].scene, result.scenes[0].cost, result.scenes[0].unpriced, result.scenes[0].topShot], [4, 0, 1, null]);
});

// ---- estimates beside actuals (APP-822) ----
const est = (page: string, scene: number | undefined, shot: number, amount: number, createdAt = '2026-12-14T09:00:00Z'): CostEstimateEntry =>
  ({ id: `est${++n}`, createdAt, page, sceneNumber: scene, shot, amount, source: 'listed' });
const tagEntry = (scene: number | undefined, shot: number, units: number, extra: Partial<UsageEntry> = {}): UsageEntry =>
  ({ ...entry('fal', 'v', 'video', units), sceneNumber: scene, shot, ...extra });

test('by scene: the estimate is the sum for shots that were attempted in that scene, not for shots not filmed yet', () => {
  const rates = [rate('fal', 'video', 1, 'v')];
  const entries = [tagEntry(1, 1, 2), tagEntry(1, 2, 3), tagEntry(2, 5, 4)];
  const estimates = [est('filming', 1, 1, 2), est('filming', 1, 2, 2), est('filming', 1, 3, 2), est('filming', 2, 5, 9)];
  const result = summarizeByScene(entries, rates, estimates);
  const s1 = result.scenes.find((s) => s.scene === 1);
  assert.deepEqual(s1?.estimate, { amount: 4, shots: 2 }, 'shot 3 has an estimate but was not filmed, so it is not compared');
  assert.equal(s1?.cost, 5);
  assert.deepEqual(result.scenes.find((s) => s.scene === 2)?.estimate, { amount: 9, shots: 1 });
});

test('by scene: no saved estimate means null, never 0; an old project has none for any scene', () => {
  const rates = [rate('fal', 'video', 1, 'v')];
  const entries = [tagEntry(1, 1, 2), tagEntry(undefined, 9, 1), entry('fal', 'v', 'video', 1)];
  for (const estimates of [undefined, [], [est('filming', 3, 1, 5)]]) {
    const result = summarizeByScene(entries, rates, estimates);
    assert.ok(result.scenes.every((s) => s.estimate === null), JSON.stringify(estimates));
  }
});

test('by scene: the newest estimate of a shot wins, a failed attempt still marks the shot as attempted, and a bad amount is ignored', () => {
  const rates = [rate('fal', 'video', 1, 'v')];
  const entries = [tagEntry(1, 1, 2, { outcome: 'failed' }), tagEntry(1, 2, 1)];
  const result = summarizeByScene(entries, rates, [
    est('filming', 1, 1, 1, '2026-12-14T08:00:00Z'), est('filming', 1, 1, 7, '2026-12-14T09:00:00Z'),
    est('filming', 1, 2, Number.NaN), est('filming', 1, 2, -4),
  ]);
  assert.deepEqual(result.scenes[0].estimate, { amount: 7, shots: 1 });
  assert.equal(result.scenes[0].pendingAttempts, 1);
});

test('by scene: an estimate for an untagged scene matches only entries that also have no scene and that shot', () => {
  const rates = [rate('fal', 'video', 1, 'v')];
  const result = summarizeByScene([tagEntry(undefined, 4, 1), tagEntry(1, 1, 1)], rates, [est('filming', undefined, 4, 3), est('filming', undefined, 5, 8)]);
  assert.deepEqual(result.scenes.find((s) => s.scene === null)?.estimate, { amount: 3, shots: 1 });
  assert.equal(result.scenes.find((s) => s.scene === 1)?.estimate, null);
});

test('adding estimates changes no actual number: costs, totals and counts are the same with or without them', () => {
  const rates = [rate('fal', 'video', 1, 'v')];
  const entries = [tagEntry(1, 1, 2), tagEntry(1, 1, 2, { attempt: 2 }), tagEntry(2, 3, 1, { outcome: 'failed' })];
  const a = summarizeByScene(entries, rates);
  const b = summarizeByScene(entries, rates, [est('filming', 1, 1, 100)]);
  assert.equal(a.pricedTotal, b.pricedTotal);
  assert.deepEqual(a.scenes.map(({ estimate: _e, ...rest }) => rest), b.scenes.map(({ estimate: _e, ...rest }) => rest));
});

test('a model that only ever failed or was cancelled is not offered a rate; a later success is (APP-827)', () => {
  const failed = { ...entry('replicate', 'only-failed', 'video', 5), outcome: 'failed' as const };
  const cancelled = { ...entry('replicate', 'only-cancelled', 'video', 5), outcome: 'cancelled' as const };
  const ok = { ...entry('replicate', 'worked', 'video', 5), outcome: 'succeeded' as const };
  const mixed = [{ ...entry('replicate', 'mixed', 'video', 5), outcome: 'failed' as const }, entry('replicate', 'mixed', 'video', 5)];
  const unknownProvider = { ...entry('unknown', undefined, 'video', 0), outcome: 'failed' as const };
  const list = observedModelsWithoutRate([failed, cancelled, ok, ...mixed, unknownProvider], []);
  assert.deepEqual(list.map((item) => item.model).sort(), ['mixed', 'worked']);
  assert.deepEqual(observedModelsWithoutRate([ok], [rate('replicate', 'video', 0.1, 'worked')]), []);
});
