import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSpend, describeSpendStatus, getSessionSpend, getSpendSettings, recordSpend, resetSessionSpend, setSpendSettings } from './spendGuard.ts';
import { setPricePerItem } from './batchEstimate.ts';

const makeStore = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } };
};

test('with no limits set nothing is ever blocked', () => {
  resetSessionSpend();
  const store = makeStore();
  for (let i = 0; i < 500; i += 1) { assert.deepEqual(checkSpend({ runItems: i }, store), { ok: true }); recordSpend({}, store); }
  assert.equal(describeSpendStatus(store).limitsOn, false);
});

test('the per-run item limit stops the run that reached it, with a reason that names the limit', () => {
  resetSessionSpend();
  const store = makeStore();
  setSpendSettings({ maxItemsPerRun: 3 }, store);
  assert.equal(checkSpend({ runItems: 2 }, store).ok, true);
  const blocked = checkSpend({ runItems: 3 }, store);
  assert.equal(blocked.ok, false);
  assert.match((blocked as { reason: string }).reason, /limit of 3 paid items/);
  assert.equal((blocked as { limit: string }).limit, 'run');
});

test('the session limit counts everything since the editor opened, across runs', () => {
  resetSessionSpend();
  const store = makeStore();
  setSpendSettings({ maxItemsPerSession: 2 }, store);
  recordSpend({}, store); recordSpend({}, store);
  const blocked = checkSpend({}, store);
  assert.equal(blocked.ok, false);
  assert.equal((blocked as { limit: string }).limit, 'session');
  resetSessionSpend();
  assert.equal(checkSpend({}, store).ok, true);
});

test('the cost limit uses the price the user typed per item, and ignores providers with no price', () => {
  resetSessionSpend();
  const store = makeStore();
  setPricePerItem('fal', 0.5, store);
  setSpendSettings({ maxCost: 1 }, store);
  assert.equal(checkSpend({ provider: 'fal' }, store).ok, true);
  recordSpend({ provider: 'fal' }, store); recordSpend({ provider: 'fal' }, store);
  assert.equal(getSessionSpend().cost, 1);
  const blocked = checkSpend({ provider: 'fal' }, store);
  assert.equal(blocked.ok, false);
  assert.match((blocked as { reason: string }).reason, /over the limit of 1/);
  assert.equal(checkSpend({ provider: 'unpriced' }, store).ok, true, 'no price known: only item limits can apply');
});

test('several items at once are checked together', () => {
  resetSessionSpend();
  const store = makeStore();
  setSpendSettings({ maxItemsPerRun: 5 }, store);
  assert.equal(checkSpend({ items: 5 }, store).ok, true);
  assert.equal(checkSpend({ items: 6 }, store).ok, false);
});

test('settings are cleaned: negatives, text and decimals do not turn into odd limits', () => {
  const store = makeStore();
  const next = setSpendSettings({ maxItemsPerRun: -4, maxItemsPerSession: 7.9, maxCost: Number.NaN as unknown as number }, store);
  assert.deepEqual(next, { maxItemsPerRun: 0, maxItemsPerSession: 7, maxCost: 0 });
  store.setItem('spend_guard_v1', '{broken');
  assert.deepEqual(getSpendSettings(store), { maxItemsPerRun: 0, maxItemsPerSession: 0, maxCost: 0 });
});
