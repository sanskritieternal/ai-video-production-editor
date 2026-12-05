import test from 'node:test';
import assert from 'node:assert/strict';
import { gatePaidTool, resetPaidApprovalForTests, setPaidToolApprover } from './paidApproval.ts';
import { resetSessionSpend, setSpendSettings, getSessionSpend } from '../services/spendGuard.ts';

const withStorage = async (run: () => Promise<void>) => {
  const memory = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => { memory.set(k, v); } } });
  resetSessionSpend();
  try { await run(); } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete (globalThis as { localStorage?: unknown }).localStorage;
    resetPaidApprovalForTests();
    resetSessionSpend();
  }
};

test('with no approver installed a paid tool runs as before', async () => {
  await withStorage(async () => {
    assert.deepEqual(await gatePaidTool('video_generate'), { ok: true });
  });
});

test('the user is asked once; "yes" holds for the rest of the session', async () => {
  await withStorage(async () => {
    const asked: string[] = [];
    setPaidToolApprover(async ({ tool }) => { asked.push(tool); return true; });
    assert.equal((await gatePaidTool('video_generate')).ok, true);
    assert.equal((await gatePaidTool('image_generate')).ok, true);
    assert.deepEqual(asked, ['video_generate']);
  });
});

test('"no" refuses the call with a message for the agent to relay, and asks again next time', async () => {
  await withStorage(async () => {
    let answers = [false, true];
    let asked = 0;
    setPaidToolApprover(async () => { asked += 1; return answers.shift() as boolean; });
    const first = await gatePaidTool('video_generate');
    assert.equal(first.ok, false);
    assert.match(first.message || '', /did not allow paid tools/);
    assert.equal((await gatePaidTool('video_generate')).ok, true);
    assert.equal(asked, 2);
    assert.equal(getSessionSpend().items, 1, 'a refused call is not counted as spend');
  });
});

test('calls that wait on the same question cannot pass a spending limit together', async () => {
  await withStorage(async () => {
    setSpendSettings({ enabled: true, maxItemsPerSession: 1 } as never);
    let answer: (value: boolean) => void = () => {};
    setPaidToolApprover(() => new Promise<boolean>((resolve) => { answer = resolve; }));
    const both = [gatePaidTool('video_generate'), gatePaidTool('video_generate')];
    answer(true);
    const results = await Promise.all(both);
    assert.deepEqual(results.map((result) => result.ok), [true, false]);
    assert.equal(getSessionSpend().items, 1);
  });
});

test('calls that arrive together share one question', async () => {
  await withStorage(async () => {
    let asked = 0;
    let release!: (value: boolean) => void;
    setPaidToolApprover(() => { asked += 1; return new Promise<boolean>((resolve) => { release = resolve; }); });
    const calls = [gatePaidTool('a'), gatePaidTool('b'), gatePaidTool('c')];
    await new Promise((r) => setImmediate(r));
    release(true);
    const results = await Promise.all(calls);
    assert.equal(asked, 1);
    assert.ok(results.every((r) => r.ok));
  });
});

test('a spending limit refuses the call before the user is even asked', async () => {
  await withStorage(async () => {
    setSpendSettings({ maxItemsPerSession: 1 });
    let asked = 0;
    setPaidToolApprover(async () => { asked += 1; return true; });
    assert.equal((await gatePaidTool('video_generate')).ok, true);
    const second = await gatePaidTool('video_generate');
    assert.equal(second.ok, false);
    assert.match(second.message || '', /limit is 1/);
    assert.equal(asked, 1);
  });
});
