import test from 'node:test';
import assert from 'node:assert/strict';

import { FILL_MODELS, availableFillModels, checkFillRequest, compositeToSelection, plannedFillModels, runFill, segmentMaskToSelection, segmentPrompt } from './fillModels.ts';
import { readFileSync } from 'node:fs';

test('the registry matches the models the page already runs', () => {
  // The hook file needs React, so its lists are read as text.
  const hook = readFileSync(new URL('./usePhotoAiLiveCommands.ts', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../PhotoWorkspace.tsx', import.meta.url), 'utf8');
  for (const model of availableFillModels()) {
    assert.ok(hook.includes(`'${model.id}'`), `${model.id} in the hook`);
    assert.ok(page.includes(`'${model.id}'`), `${model.id} in the page`);
    for (const resolution of model.resolutions) assert.ok(hook.includes(`'${resolution}'`), `${resolution} in the hook`);
  }
  for (const model of plannedFillModels()) assert.ok(!hook.includes(`'${model.id}'`) && !page.includes(`'${model.id}'`), `${model.id} is not offered yet`);
  assert.equal(new Set(FILL_MODELS.map((m) => m.id)).size, FILL_MODELS.length, 'ids are unique');
  assert.ok(plannedFillModels().length >= 6);
});

test('request check: unknown, planned, resolution and references', () => {
  assert.equal(checkFillRequest({ model: 'flux-2-pro', resolution: '2 MP' }).id, 'flux-2-pro');
  assert.throws(() => checkFillRequest({ model: 'nope' }), /Unknown/);
  assert.throws(() => checkFillRequest({ model: 'seedream-5.5' }), /not connected yet/);
  assert.throws(() => checkFillRequest({ model: 'flux-2-pro', resolution: '4K' }), /does not take resolution/);
  assert.throws(() => checkFillRequest({ model: 'nano-banana-pro', references: 1 }), /does not take reference/);
  assert.equal(checkFillRequest({ model: 'z-turbo-inpaint', resolution: 'anything' }).id, 'z-turbo-inpaint', 'a model that picks its own size ignores it');
});

test('composite keeps the original outside the selection and blends at soft edges', () => {
  const original = new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255]);
  const generated = new Uint8ClampedArray([200, 200, 200, 255, 200, 200, 200, 255, 200, 200, 200, 255]);
  const out = compositeToSelection(original, generated, new Uint8ClampedArray([255, 128, 0]));
  assert.deepEqual([...out.slice(0, 4)], [200, 200, 200, 255]);
  assert.equal(out[4], 100);
  assert.deepEqual([...out.slice(8, 12)], [0, 0, 0, 255]);
  assert.throws(() => compositeToSelection(original, generated, new Uint8ClampedArray(2)), /differ in size/);
});

test('runFill with a stub provider (no network): checks, calls once, composites when the model has no mask', async () => {
  const original = new Uint8ClampedArray([10, 10, 10, 255, 10, 10, 10, 255]);
  const mask = new Uint8ClampedArray([255, 0]);
  const calls: Array<{ prompt: string; references: number }> = [];
  const stub = async (input: { prompt: string; references: number }) => {
    calls.push({ prompt: input.prompt, references: input.references });
    return new Uint8ClampedArray([99, 99, 99, 255, 99, 99, 99, 255]);
  };
  const composite = await runFill({ model: 'nano-banana-pro', prompt: 'a hat' }, original, mask, 2, 1, stub as never);
  assert.deepEqual([...composite], [99, 99, 99, 255, 10, 10, 10, 255]);
  const native = await runFill({ model: 'z-turbo-inpaint', prompt: 'a hat' }, original, mask, 2, 1, stub as never);
  assert.deepEqual([...native], [99, 99, 99, 255, 99, 99, 99, 255], 'a native mask model is trusted');
  assert.deepEqual(calls, [{ prompt: 'a hat', references: 0 }, { prompt: 'a hat', references: 0 }]);
  await assert.rejects(runFill({ model: 'bria-eraser' }, original, mask, 2, 1, stub as never), /not connected/);
  assert.equal(calls.length, 2, 'a refused request never reaches the provider');
});

test('segmentation plumbing: clicks to 0..1 points, answer to a selection', () => {
  const prompt = segmentPrompt([{ x: 50, y: 25, positive: true }, { x: 200, y: 10, positive: true }, { x: 0, y: 0, positive: false }], 100, 50);
  assert.deepEqual(prompt, { points: [[0.5, 0.5], [0, 0]], labels: [1, 0] });
  const selection = segmentMaskToSelection(new Uint8ClampedArray([255, 0, 0, 255]), 2, 2, 4, 4);
  assert.deepEqual([...selection.slice(0, 4)], [255, 255, 0, 0]);
  assert.deepEqual([...selection.slice(12, 16)], [0, 0, 255, 255]);
  assert.throws(() => segmentMaskToSelection(new Uint8ClampedArray(3), 2, 2, 4, 4), /wrong size/);
});
