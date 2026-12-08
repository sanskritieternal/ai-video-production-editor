import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nodeImageSizeSpec, resolveNodeImageSize } from './nodeImageSizes.ts';

test('with no choice a node sends what it always sent', () => {
  assert.equal(resolveNodeImageSize('Gemini 3 Pro'), '2K');
  assert.equal(resolveNodeImageSize('Nano Banana 2 (fast)'), '1K');
  assert.equal(resolveNodeImageSize('Nano Banana Pro', ''), '1K');
  assert.equal(resolveNodeImageSize('Seedream', undefined), '2K');
});

test('a chosen size is sent when the model takes it', () => {
  assert.equal(resolveNodeImageSize('Nano Banana Pro', '4K'), '4K');
  assert.equal(resolveNodeImageSize('Gemini 3 Pro (Replicate)', '1K'), '1K');
});

test('a size the model does not take becomes the nearest one', () => {
  assert.equal(resolveNodeImageSize('Seedream', '1K'), '2K');
  assert.equal(resolveNodeImageSize('Seedream', '4K'), '4K');
});

test('a model with no size has no spec and gets no size', () => {
  for (const label of ['Flux', 'Imagen', 'Qwen', 'GPT Image 1.5', 'VEO Studio Image']) {
    assert.equal(nodeImageSizeSpec(label), null, label);
    assert.equal(resolveNodeImageSize(label, '4K'), null, label);
  }
});

test('the Node page no longer hard-codes a size in the image models', () => {
  const source = readFileSync(new URL('../workspaces/NodeWorkspace.tsx', import.meta.url), 'utf8');
  assert.equal(/imageSize: '\dK'/.test(source), false);
});
