/**
 * APP-926 / APP-930: the timing line of a storyboard frame and the "Gemini credits depleted" latch.
 * Logic tests for the pure helpers, and source-text tests that the frame code uses them.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createGeminiCreditsLatch, createStoryboardTimings, formatStoryboardTiming, isGeminiCreditsDepletedError, timeStep } from './storyboardBatchGuards.ts';

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');

test('a 402, a depleted-credits sentence and a daily or billing quota count as depleted', () => {
  assert.equal(isGeminiCreditsDepletedError(new Error('Gemini API error 402: credits depleted')), true);
  assert.equal(isGeminiCreditsDepletedError('402 Payment Required'), true);
  assert.equal(isGeminiCreditsDepletedError(new Error('Your credits are depleted')), true);
  assert.equal(isGeminiCreditsDepletedError(new Error('RESOURCE_EXHAUSTED: You exceeded your current quota, please check your plan and billing details')), true);
  assert.equal(isGeminiCreditsDepletedError({ status: 402, message: 'x' }), true);
});

test('a 429, a busy server or an ordinary failure does not count: those keep their own retries', () => {
  assert.equal(isGeminiCreditsDepletedError(new Error('429 Too Many Requests, retry in 20s')), false);
  assert.equal(isGeminiCreditsDepletedError(new Error('Resource has been exhausted (e.g. check quota).')), false);
  assert.equal(isGeminiCreditsDepletedError(new Error('503 UNAVAILABLE: high demand')), false);
  assert.equal(isGeminiCreditsDepletedError(new Error('Could not determine whether to use previous shot context.')), false);
  assert.equal(isGeminiCreditsDepletedError(null), false);
});

test('the latch trips once, says so only the first time, and resets for the next batch', () => {
  const latch = createGeminiCreditsLatch();
  assert.equal(latch.tripped, false);
  assert.equal(latch.trip(), true);
  assert.equal(latch.tripped, true);
  assert.equal(latch.trip(), false);
  assert.equal(latch.trip(), false);
  latch.reset();
  assert.equal(latch.tripped, false);
  assert.equal(latch.trip(), true);
});

test('a batch of frames shows one notice and stops calling the Gemini helpers after the first 402', () => {
  const latch = createGeminiCreditsLatch();
  let notices = 0;
  let geminiCalls = 0;
  const frame = (fail: boolean) => {
    if (latch.tripped) return;
    geminiCalls += 1;
    if (fail && latch.trip()) notices += 1;
  };
  for (let i = 0; i < 12; i += 1) frame(true);
  assert.equal(geminiCalls, 1);
  assert.equal(notices, 1);
});

test('timeStep adds the time of a step, also when it throws, and the line names every part', async () => {
  const timings = createStoryboardTimings();
  assert.equal(await timeStep(timings, 'render', async () => 'ok'), 'ok');
  await assert.rejects(timeStep(timings, 'review', async () => { throw new Error('boom'); }), /boom/);
  assert.ok(timings.render >= 0 && timings.review >= 0);
  const line = formatStoryboardTiming('4', { check: 3200, refs: 400, render: 21000, review: 6100, refine: 2200, rerender: 19500, plate: 0 }, 52400, 'Gemini credits depleted, checks skipped');
  assert.equal(line, '[storyboard] shot 4: check 3.2s, refs 0.4s, render 21.0s, review 6.1s, refine 2.2s, re-render 19.5s, plate 0.0s, total 52.4s (Gemini credits depleted, checks skipped)');
});

test('the frame code runs the two checks side by side, honours the latch and logs the timing line', () => {
  const hook = read('./useShotImageGeneration.ts');
  assert.ok(hook.includes('Promise.all([previousShotCheck, contextMemoryCheck])'), 'the previous-shot check and Context Memory run in parallel');
  assert.ok(hook.includes('creditsLatch.tripped'), 'the latch is read');
  assert.ok(hook.includes("notify(GEMINI_CREDITS_DEPLETED_NOTICE, { tone: 'warning'"), 'one notice through the app dialogs');
  assert.ok(hook.includes('if (creditsLatch.trip())'), 'the notice only shows for the call that trips the latch');
  assert.ok(hook.includes('console.warn(formatStoryboardTiming('), 'the timing line is logged');
  assert.ok(hook.includes('storyboardBatchCreditsLatch.reset()'), 'Generate all resets the batch latch');
  assert.ok(hook.includes('handleGenerateShotImage(shot.shot, { batch: true })'), 'Generate all shares the batch latch');
  const workspace = read('../ProjectHubWorkspace.tsx');
  assert.ok(workspace.includes('handleGenerateShotImage(Number(id), { batch: true })'), 'the Storyboard batch bar shares the batch latch');
  assert.ok(workspace.includes('storyboardBatchCreditsLatch.reset();'), 'a new batch starts with the latch reset');
});
