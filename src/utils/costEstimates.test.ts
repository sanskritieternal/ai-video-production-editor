import test from 'node:test';
import assert from 'node:assert/strict';

import { estimateInputsForQueue, makeCostEstimates, mergeCostEstimates, recordCostEstimates, subscribeCostEstimates } from './costEstimates.ts';
import type { CostEstimateEntry } from '../types.ts';

const NOW = new Date('2026-12-14T10:00:00Z');

test('makeCostEstimates builds saved records, leaves a missing scene absent, and drops unusable ones', () => {
  const records = makeCostEstimates([
    { page: 'filming', sceneNumber: 2, shot: 5, amount: 0.75, note: 'App price list, 5 s clip assumed' },
    { page: 'filming', shot: 6, amount: 0.75 },
    { page: 'filming', shot: 7, amount: Number.NaN },
    { page: 'filming', shot: 8, amount: -1 },
    { page: 'filming', shot: Number.NaN, amount: 1 },
  ], NOW);
  assert.equal(records.length, 2);
  assert.equal(records[0].sceneNumber, 2);
  assert.equal(records[0].source, 'listed');
  assert.equal(records[0].createdAt, NOW.toISOString());
  assert.equal('sceneNumber' in records[1], false, 'no scene stays absent, not undefined or 0');
  assert.equal('note' in records[1], false);
});

test('a newer estimate for the same page and shot replaces the older one; others stay; nothing added returns the same list', () => {
  const first = makeCostEstimates([{ page: 'filming', shot: 1, amount: 1 }, { page: 'filming', shot: 2, amount: 2 }], NOW);
  const second = makeCostEstimates([{ page: 'filming', shot: 2, amount: 5 }, { page: 'storyboard', shot: 2, amount: 9 }], new Date('2026-12-15T00:00:00Z'));
  const merged = mergeCostEstimates(first, second);
  assert.equal(merged.length, 3);
  assert.equal(merged.find((r) => r.page === 'filming' && r.shot === 2)?.amount, 5);
  assert.equal(merged.find((r) => r.page === 'filming' && r.shot === 1)?.amount, 1);
  assert.equal(mergeCostEstimates(first, []), first);
  assert.deepEqual(mergeCostEstimates(undefined, []), []);
  assert.equal(mergeCostEstimates(undefined, first).length, 2);
});

test('only an estimate from the app price list is saved; a typed price or no price saves nothing', () => {
  const target = (id: string) => (id === '9' ? null : { sceneNumber: Number(id) > 3 ? 2 : 1, shot: Number(id) });
  const base = { page: 'filming', kind: 'video', queue: ['1', '4', '9'], target };
  const listed = estimateInputsForQueue({ ...base, source: 'listed', itemPrice: 0.5 });
  assert.deepEqual(listed.map((i) => [i.shot, i.sceneNumber, i.amount]), [[1, 1, 0.5], [4, 2, 0.5]], 'an id that is not a shot is skipped');
  assert.match(listed[0].note || '', /5 s clip/);
  assert.deepEqual(estimateInputsForQueue({ ...base, source: 'saved', itemPrice: 3 }), [], 'a typed price has no known currency');
  assert.deepEqual(estimateInputsForQueue({ ...base, source: null, itemPrice: null }), []);
  assert.deepEqual(estimateInputsForQueue({ ...base, source: 'listed', itemPrice: null }), []);
});

test('recordCostEstimates reaches a subscriber once, and nothing is sent when there is nothing to save', () => {
  const seen: CostEstimateEntry[][] = [];
  const stop = subscribeCostEstimates((records) => seen.push(records));
  recordCostEstimates([]);
  recordCostEstimates([{ page: 'filming', shot: 1, amount: Number.NaN }]);
  assert.equal(seen.length, 0);
  recordCostEstimates([{ page: 'filming', sceneNumber: 1, shot: 1, amount: 0.5 }]);
  assert.equal(seen.length, 1);
  assert.equal(seen[0][0].amount, 0.5);
  stop();
  recordCostEstimates([{ page: 'filming', shot: 2, amount: 1 }]);
  assert.equal(seen.length, 1);
});

test('an old ledger with no estimates stays as it is through a JSON round trip, and estimates survive one', () => {
  const old = { entries: [] as unknown[] };
  assert.deepEqual(JSON.parse(JSON.stringify(old)), old);
  assert.equal('estimates' in JSON.parse(JSON.stringify(old)), false);
  const withEstimates = { entries: [], estimates: makeCostEstimates([{ page: 'filming', sceneNumber: 1, shot: 1, amount: 0.5 }], NOW) };
  assert.deepEqual(JSON.parse(JSON.stringify(withEstimates)), withEstimates);
});

test('estimates saved for clips of different lengths carry each clip price and its length (APP-933)', () => {
  const target = (id: string) => ({ sceneNumber: 1, shot: Number(id) });
  const inputs = estimateInputsForQueue({ page: 'filming', kind: 'video', queue: ['1', '2'], source: 'listed', itemPrice: 3, itemPrices: [2, 4], itemSeconds: [4, 8], target });
  assert.deepEqual(inputs.map((i) => i.amount), [2, 4]);
  assert.deepEqual(inputs.map((i) => i.note), ['App price list, 4 s clip', 'App price list, 8 s clip']);
  const same = estimateInputsForQueue({ page: 'filming', kind: 'video', queue: ['1'], source: 'listed', itemPrice: 3, target });
  assert.equal(same[0].note, 'App price list, 5 s clip assumed');
});
