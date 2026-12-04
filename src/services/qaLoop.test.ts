import test from 'node:test';
import assert from 'node:assert/strict';
import { defectScore, promptWithDefects, runQaLoop, type QaDefect } from './qaLoop.ts';

const defect = (code: string, severity: QaDefect['severity'] = 'medium', message = `${code} is wrong.`): QaDefect => ({ code, severity, message });
const noLimit = () => ({ ok: true });

test('the loop stops as soon as a take has no defects', async () => {
  const prompts: string[] = [];
  const result = await runQaLoop<string>({
    prompt: 'A kitchen.', maxPasses: 4, spendCheck: noLimit, onPassStarted: () => undefined,
    generate: async (prompt, pass) => { prompts.push(prompt); return `take${pass}`; },
    inspect: async (_take, pass) => (pass < 3 ? [defect('wardrobe')] : []),
  });
  assert.equal(result.stop, 'passed');
  assert.equal(result.passes, 3);
  assert.equal(result.best, 'take3');
  assert.equal(prompts.length, 3);
  assert.match(prompts[1], /Fix these problems from the last take: wardrobe is wrong\./);
  assert.ok(!prompts[1].includes('A kitchen.\nFix these problems from the last take: wardrobe is wrong. wardrobe'), 'a defect is written once');
});

test('the loop stops at the cap of passes and keeps the best take, not the last', async () => {
  const result = await runQaLoop<string>({
    prompt: 'p', maxPasses: 3, spendCheck: noLimit, onPassStarted: () => undefined,
    generate: async (_p, pass) => `take${pass}`,
    inspect: async (_t, pass) => (pass === 1 ? [defect('a', 'low')] : [defect('b', 'high'), defect('c', 'medium')]),
  });
  assert.equal(result.stop, 'max-passes');
  assert.equal(result.passes, 3);
  assert.equal(result.best, 'take1', 'the first take had one small defect, the later ones were worse');
  assert.deepEqual(result.history.map((entry) => entry.chosen), [true, false, false]);
  assert.match(result.reason, /best take was kept/);
});

test('the spending limit stops the loop before another paid pass starts', async () => {
  let generated = 0;
  let counted = 0;
  const result = await runQaLoop<string>({
    prompt: 'p', maxPasses: 5,
    spendCheck: (started) => (started >= 2 ? { ok: false, reason: 'The limit of 2 paid items for one run is reached.', limit: 'run' } : { ok: true }),
    onPassStarted: () => { counted += 1; },
    generate: async () => { generated += 1; return `take${generated}`; },
    inspect: async () => [defect('x')],
  });
  assert.equal(result.stop, 'spend-limit');
  assert.equal(generated, 2, 'nothing was generated after the limit');
  assert.equal(counted, 2);
  assert.match(result.reason, /limit of 2/);
  assert.ok(result.best);
});

test('a stop from the person ends the loop, and a failing provider is reported with what was already made', async () => {
  const controller = new AbortController();
  const stopped = await runQaLoop<string>({
    prompt: 'p', maxPasses: 5, spendCheck: noLimit, onPassStarted: () => undefined, signal: controller.signal,
    generate: async (_p, pass) => { if (pass === 1) controller.abort(); return `take${pass}`; },
    inspect: async () => [defect('x')],
  });
  assert.equal(stopped.stop, 'stopped');
  assert.equal(stopped.passes, 1);
  const failing = await runQaLoop<string>({
    prompt: 'p', maxPasses: 3, spendCheck: noLimit, onPassStarted: () => undefined,
    generate: async (_p, pass) => { if (pass === 2) throw new Error('503 busy'); return `take${pass}`; },
    inspect: async () => [defect('x')],
  });
  assert.equal(failing.stop, 'error');
  assert.equal(failing.reason, '503 busy');
  assert.equal(failing.best, 'take1');
});

test('with the real spending guard a per-run item limit holds, and the pass count is clamped', async () => {
  const { setSpendSettings, resetSessionSpend } = await import('./spendGuard.ts');
  const memory = new Map<string, string>();
  const store = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => { memory.set(k, v); } };
  resetSessionSpend();
  setSpendSettings({ maxItemsPerSession: 2 }, store);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: store });
  try {
    let generated = 0;
    const result = await runQaLoop<string>({ prompt: 'p', maxPasses: 99, generate: async () => { generated += 1; return 't'; }, inspect: async () => [defect('x')] });
    assert.equal(generated, 2);
    assert.equal(result.stop, 'spend-limit');
    assert.match(result.reason, /limit/i);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete (globalThis as { localStorage?: unknown }).localStorage;
    resetSessionSpend();
  }
  assert.equal(defectScore([defect('a', 'high'), defect('b', 'low')]), 11);
  assert.equal(promptWithDefects('p', []), 'p');
});
