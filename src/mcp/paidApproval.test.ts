import test from 'node:test';
import assert from 'node:assert/strict';
import { gatePaidTool, resetPaidApprovalForTests, setPaidToolApprover } from './paidApproval.ts';
import { collectStudioTools, registerStudioToolModule } from './toolModules.ts';
import { createTestContext } from './mcpHarness.ts';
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

const settle = () => new Promise((resolve) => setImmediate(resolve));

/** An approver whose dialog stays open until the test answers it. */
const openDialog = () => {
  const dialog = { asked: [] as string[], answer: (_allowed: boolean) => {}, fail: () => {} };
  setPaidToolApprover(({ tool }) => {
    dialog.asked.push(tool);
    return new Promise<boolean>((resolve, reject) => { dialog.answer = resolve; dialog.fail = () => reject(new Error('dialog gone')); });
  });
  return dialog;
};

test('with no approver installed a paid tool runs as before', async () => {
  await withStorage(async () => {
    assert.deepEqual(await gatePaidTool('video_generate'), { ok: true });
  });
});

test('while the question is open a call is answered at once, and is not run or counted', async () => {
  await withStorage(async () => {
    const dialog = openDialog();
    const first = await gatePaidTool('video_generate');
    assert.equal(first.ok, false);
    assert.equal(first.approval, 'waiting');
    assert.match(first.message || '', /Waiting for approval in the editor/);
    assert.match(first.message || '', /did NOT run/);
    const retry = await gatePaidTool('video_generate');
    assert.equal(retry.approval, 'waiting');
    assert.deepEqual(dialog.asked, ['video_generate'], 'retries share the one question');
    assert.equal(getSessionSpend().items, 0);
  });
});

test('"yes" runs nothing by itself; the next call runs and the answer holds for the session', async () => {
  await withStorage(async () => {
    const dialog = openDialog();
    await Promise.all([gatePaidTool('a'), gatePaidTool('b'), gatePaidTool('c')]);
    dialog.answer(true);
    await settle();
    assert.equal(getSessionSpend().items, 0, 'the calls that came before the answer are gone');
    assert.deepEqual(await gatePaidTool('video_generate'), { ok: true });
    assert.deepEqual(await gatePaidTool('image_generate'), { ok: true });
    assert.deepEqual(dialog.asked, ['a']);
    assert.equal(getSessionSpend().items, 2);
  });
});

test('"no" is passed on once without a new dialog; calling again asks again', async () => {
  await withStorage(async () => {
    const dialog = openDialog();
    await gatePaidTool('video_generate');
    dialog.answer(false);
    await settle();
    const told = await gatePaidTool('video_generate');
    assert.equal(told.approval, 'refused');
    assert.match(told.message || '', /did not allow paid tools/);
    assert.equal(dialog.asked.length, 1);
    assert.equal((await gatePaidTool('video_generate')).approval, 'waiting');
    assert.equal(dialog.asked.length, 2);
    assert.equal(getSessionSpend().items, 0);
  });
});

test('a dialog that fails or answers something other than true is not a yes', async () => {
  await withStorage(async () => {
    const dialog = openDialog();
    await gatePaidTool('video_generate');
    dialog.fail();
    await settle();
    assert.equal((await gatePaidTool('video_generate')).approval, 'refused');
    setPaidToolApprover(() => { throw new Error('no dialog'); });
    assert.equal((await gatePaidTool('video_generate')).approval, 'waiting');
    await settle();
    assert.equal((await gatePaidTool('video_generate')).approval, 'refused');
    setPaidToolApprover(async () => 'yes' as unknown as boolean);
    await gatePaidTool('video_generate');
    await settle();
    assert.equal((await gatePaidTool('video_generate')).ok, false);
    assert.equal(getSessionSpend().items, 0);
  });
});

test('an answer to a question of a replaced approver counts for nothing', async () => {
  await withStorage(async () => {
    const old = openDialog();
    await gatePaidTool('video_generate');
    const fresh = openDialog();
    old.answer(true);
    await settle();
    assert.equal((await gatePaidTool('video_generate')).approval, 'waiting');
    assert.equal(fresh.asked.length, 1);
  });
});

test('a spending limit still applies after the yes', async () => {
  await withStorage(async () => {
    setSpendSettings({ enabled: true, maxItemsPerSession: 1 } as never);
    const dialog = openDialog();
    await gatePaidTool('video_generate');
    dialog.answer(true);
    await settle();
    const results = await Promise.all([gatePaidTool('video_generate'), gatePaidTool('video_generate')]);
    assert.deepEqual(results.map((result) => result.ok), [true, false]);
    assert.equal(getSessionSpend().items, 1);
  });
});

test('a spending limit refuses the call before the user is even asked', async () => {
  await withStorage(async () => {
    setSpendSettings({ maxItemsPerSession: 1 });
    let asked = 0;
    assert.equal((await gatePaidTool('video_generate')).ok, true);
    setPaidToolApprover(async () => { asked += 1; return true; });
    const second = await gatePaidTool('video_generate');
    assert.equal(second.ok, false);
    assert.match(second.message || '', /limit is 1/);
    assert.equal(asked, 0);
  });
});

test('through the tool executor: the handler never runs for a call made before the yes', async () => {
  await withStorage(async () => {
    let runs = 0;
    registerStudioToolModule({
      id: 'paid-approval-test',
      label: 'Test',
      tools: [{ name: 'approval_test_paid', description: 'd', cost: 'paid', parameters: { type: 'object', properties: { confirm: { type: 'boolean' } } }, handler: () => { runs += 1; return {}; } }],
    });
    const { executor } = collectStudioTools(() => createTestContext().ctx);
    const dialog = openDialog();
    const early = await executor.approval_test_paid({ confirm: true });
    assert.equal(early.ok, false);
    assert.equal(early.approval, 'waiting');
    await executor.approval_test_paid({ confirm: true });
    dialog.answer(true);
    await settle();
    assert.equal(runs, 0);
    assert.equal((await executor.approval_test_paid({ confirm: true })).ok, true);
    assert.equal(runs, 1);
  });
});
