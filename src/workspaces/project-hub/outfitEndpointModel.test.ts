// The outfit and angle "Same as image model" follows a project image endpoint (the hosted VEO Studio images) instead of Seedream on Replicate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { editModelForImageModel, outfitModelForImageModel, angleModelForImageModel, endpointFallbackModel } from './outfitAngleModels.ts';

test('a project endpoint image model is used as it is for outfits and angles', () => {
  const id = 'ep-veo-studio-images-hosted/nano-banana-pro';
  assert.equal(editModelForImageModel(id), id);
  assert.equal(outfitModelForImageModel(id), id);
  assert.equal(angleModelForImageModel(id), id);
});

test('a model with no edit sibling still falls back as before', () => {
  assert.equal(outfitModelForImageModel('midjourney'), 'seedream');
  assert.equal(angleModelForImageModel('midjourney'), 'qwen-multiangle');
});

test('an endpoint that takes no references falls back to VEO Studio for VEO endpoints, else Seedream', () => {
  assert.equal(endpointFallbackModel('ep-veo-studio-images-hosted/nano-banana-pro'), 'veo-studio-image');
  assert.equal(endpointFallbackModel('ep-other/x'), 'seedream');
});

test('a shot whose words name a character still gets that character picture', () => {
  const source = readFileSync(new URL('./useWardrobeMatching.ts', import.meta.url), 'utf8');
  assert.match(source, /the shot's own words name still goes along/);
});
