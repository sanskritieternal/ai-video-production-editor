import test from 'node:test';
import assert from 'node:assert/strict';

import { anyOverBudget, budgetCategoryOf, describeBudget, summarizeBudget, withBudgetTarget } from './costBudget.ts';
import type { CostRate, UsageEntry } from '../types.ts';

let n = 0;
const entry = (provider: UsageEntry['provider'], model: string | undefined, kind: UsageEntry['kind'], units: number, extra: Partial<UsageEntry> = {}): UsageEntry =>
  ({ id: `e${++n}`, provider, model, kind, units, unitLabel: 'request', createdAt: '2026-12-14T00:00:00Z', ...extra });
const rate = (provider: CostRate['provider'], kind: CostRate['kind'], unitCost: number, model?: string): CostRate =>
  ({ id: `r${++n}`, provider, model, kind, unitCost, unitLabel: 'request' });
const money = (usd: number) => `$${usd.toFixed(2)}`;

test('kinds map to categories; analysis, 3D and other are not budgeted', () => {
  assert.equal(budgetCategoryOf('image'), 'images');
  assert.equal(budgetCategoryOf('edit'), 'images');
  assert.equal(budgetCategoryOf('video'), 'video');
  assert.equal(budgetCategoryOf('audio'), 'audio');
  assert.equal(budgetCategoryOf('analysis'), null);
  assert.equal(budgetCategoryOf('3d-world'), null);
  assert.equal(budgetCategoryOf('other'), null);
});

test('no targets: every category is "none", nothing is over, and the totals are still reported', () => {
  const rates = [rate('fal', 'image', 1, 'a'), rate('fal', 'video', 5, 'v')];
  const budgets = summarizeBudget([entry('fal', 'a', 'image', 3), entry('fal', 'v', 'video', 2)], rates, undefined);
  assert.deepEqual(budgets.map((b) => b.status), ['none', 'none', 'none']);
  assert.deepEqual(budgets.map((b) => b.target), [null, null, null]);
  assert.equal(budgets[0].pricedTotal, 3);
  assert.equal(budgets[1].pricedTotal, 10);
  assert.equal(anyOverBudget(budgets), false);
  assert.equal(describeBudget(budgets[0], money), '');
});

test('a category over its target warns, by how much; one at or under it with everything priced is within', () => {
  const rates = [rate('fal', 'image', 1, 'a'), rate('fal', 'video', 5, 'v')];
  const entries = [entry('fal', 'a', 'image', 3), entry('fal', 'v', 'video', 2)];
  const budgets = summarizeBudget(entries, rates, { images: 3, video: 4 });
  assert.equal(budgets[0].status, 'within', 'exactly at the target is not over');
  assert.equal(budgets[1].status, 'over');
  assert.equal(budgets[1].overBy, 6);
  assert.equal(anyOverBudget(budgets), true);
  assert.equal(budgets[2].status, 'none', 'audio has no target');
  assert.match(describeBudget(budgets[1], money), /^Over the target by \$6\.00: \$10\.00 priced so far of a \$4\.00 target\.$/);
  assert.match(describeBudget(budgets[0], money), /^Within the target/);
});

test('a category with an unpriced line is never called under budget; over is still certain', () => {
  const rates = [rate('fal', 'image', 1, 'a')];
  const entries = [entry('fal', 'a', 'image', 2), entry('fal', 'unknown-model', 'image', 5)];
  const under = summarizeBudget(entries, rates, { images: 10 })[0];
  assert.equal(under.status, 'within-partial');
  assert.equal(under.unpricedLines, 1);
  assert.doesNotMatch(describeBudget(under, money), /^Within/);
  assert.match(describeBudget(under, money), /Not over the target yet, but this is not the whole cost/);
  assert.match(describeBudget(under, money), /Not counted: 1 line not priced\. The real cost may be higher\./);
  const over = summarizeBudget(entries, rates, { images: 1 })[0];
  assert.equal(over.status, 'over');
  assert.match(describeBudget(over, money), /Not counted: 1 line not priced/);
});

test('failed or cancelled attempts make a category partial too, and are named', () => {
  const rates = [rate('fal', 'video', 5, 'v')];
  const entries = [entry('fal', 'v', 'video', 1), entry('fal', 'v', 'video', 1, { outcome: 'failed' })];
  const budget = summarizeBudget(entries, rates, { video: 100 })[1];
  assert.equal(budget.status, 'within-partial');
  assert.match(describeBudget(budget, money), /1 failed or cancelled attempt with no known charge/);
});

test('only the entries of a category count toward it', () => {
  const rates = [rate('fal', 'image', 1, 'a'), rate('gemini', 'analysis', 100, 'g')];
  const budgets = summarizeBudget([entry('fal', 'a', 'image', 2), entry('gemini', 'g', 'analysis', 5)], rates, { images: 5 });
  assert.equal(budgets[0].pricedTotal, 2);
  assert.equal(budgets[0].status, 'within');
});

test('setting and clearing a target: blank, negative or not-a-number clears; absent means no target; 0 is a target', () => {
  assert.deepEqual(withBudgetTarget(undefined, 'images', 20), { images: 20 });
  assert.deepEqual(withBudgetTarget({ images: 20 }, 'video', 5), { images: 20, video: 5 });
  assert.deepEqual(withBudgetTarget({ images: 20, video: 5 }, 'images', null), { video: 5 });
  assert.equal(withBudgetTarget({ images: 20 }, 'images', null), undefined, 'the last target removed leaves the field absent');
  assert.deepEqual(withBudgetTarget({ images: 20 }, 'images', -1), undefined);
  assert.deepEqual(withBudgetTarget({ images: 20 }, 'images', Number.NaN), undefined);
  assert.deepEqual(withBudgetTarget(undefined, 'audio', 0), { audio: 0 });
  const zero = summarizeBudget([entry('fal', 'a', 'image', 1)], [rate('fal', 'image', 1, 'a')], { images: 0 })[0];
  assert.equal(zero.status, 'over');
  const junk = summarizeBudget([], [], { images: Number.NaN, video: -3 } as never);
  assert.deepEqual(junk.map((b) => b.status), ['none', 'none', 'none']);
});

test('a project with no budgetTargets saved keeps a cost-settings object unchanged through JSON', () => {
  const settings = { currency: 'USD', rates: [] as unknown[] };
  assert.equal('budgetTargets' in JSON.parse(JSON.stringify(settings)), false);
  const withTargets = { ...settings, budgetTargets: { images: 20 } };
  assert.deepEqual(JSON.parse(JSON.stringify(withTargets)).budgetTargets, { images: 20 });
});
