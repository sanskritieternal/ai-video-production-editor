import test from 'node:test';
import assert from 'node:assert/strict';
import { makeUpscaleSeed, upscaleOfferFor } from './upscaleHandoff.ts';
import { OUTPUT_PRESETS } from '../workspaces/upscale-pro/upscaleOps.ts';
import { ENHANCE_MODELS } from '../workspaces/upscale-pro/upscaleModels.ts';

test('a picture goes to 8K and a clip to 4K', () => {
  assert.deepEqual(makeUpscaleSeed({ id: 'a', type: 'image' }), { mediaId: 'a', preset: '8k' });
  assert.deepEqual(makeUpscaleSeed({ id: 'b', type: 'video' }), { mediaId: 'b', preset: '4k' });
  assert.equal(makeUpscaleSeed({ id: 'c', type: 'audio' }), null);
});

test('the sizes offered are presets the Upscale page has', () => {
  for (const kind of ['image', 'video'] as const) assert.ok(OUTPUT_PRESETS.some((preset) => preset.id === upscaleOfferFor(kind).preset), kind);
});

test('the offer matches what the Upscale page models can do (so the button never promises 8K it cannot make)', () => {
  const eight = OUTPUT_PRESETS.find((preset) => preset.id === '8k')!.width;
  const reach = (kind: 'image' | 'video') => Math.max(...ENHANCE_MODELS.filter((model) => model.kind === kind).map((model) => model.limits.maxLongEdge));
  assert.ok(reach('image') >= eight, 'a picture model reaches 8K');
  assert.ok(reach('video') < eight, 'no video model reaches 8K, so clips are offered 4K');
  assert.ok(reach('video') >= OUTPUT_PRESETS.find((preset) => preset.id === '4k')!.width, 'a video model reaches 4K');
});
