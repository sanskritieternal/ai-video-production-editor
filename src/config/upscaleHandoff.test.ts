import test from 'node:test';
import assert from 'node:assert/strict';
import { makeUpscaleSeed, upscaleOfferFor } from './upscaleHandoff.ts';
import { OUTPUT_PRESETS } from '../workspaces/upscale-pro/upscaleOps.ts';
import { ENHANCE_MODELS, getEnhanceModel } from '../workspaces/upscale-pro/upscaleModels.ts';

test('a picture and a clip both go to 8K; a clip also picks the video model that reaches it', () => {
  assert.deepEqual(makeUpscaleSeed({ id: 'a', type: 'image' }), { mediaId: 'a', preset: '8k' });
  assert.deepEqual(makeUpscaleSeed({ id: 'b', type: 'video' }), { mediaId: 'b', preset: '8k', videoModel: 'bria-video' });
  assert.equal(makeUpscaleSeed({ id: 'c', type: 'audio' }), null);
});

test('the size offered is a preset the Upscale page has', () => {
  for (const kind of ['image', 'video'] as const) assert.ok(OUTPUT_PRESETS.some((preset) => preset.id === upscaleOfferFor(kind).preset), kind);
});

test('the offer matches what the Upscale page models can do (so the button never promises 8K it cannot make)', () => {
  const eight = OUTPUT_PRESETS.find((preset) => preset.id === '8k')!.width;
  assert.ok(ENHANCE_MODELS.some((model) => model.kind === 'image' && model.limits.maxLongEdge >= eight), 'a picture model reaches 8K');
  const chosen = getEnhanceModel(upscaleOfferFor('video').videoModel);
  assert.ok(chosen && chosen.kind === 'video', 'the video model the hand-off picks exists');
  assert.ok(chosen!.limits.maxLongEdge >= eight, 'and it reaches 8K');
  assert.ok(ENHANCE_MODELS.filter((model) => model.kind === 'video' && model.id !== chosen!.id).every((model) => model.limits.maxLongEdge < eight), 'the others stop below 8K, which is why this one is picked');
});
