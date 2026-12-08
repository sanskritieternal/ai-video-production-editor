import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTargetSize, toServiceOptions, DEFAULT_SETTINGS } from './upscaleOps.ts';
import { getEnhanceModel } from './upscaleModels.ts';
import { briaScaleFactor } from '../../data/briaVideo.ts';

const eightK = { ...DEFAULT_SETTINGS.output, mode: 'preset' as const, preset: '8k' as const };

test('Bria Video makes a 1080p clip 8K (7680 x 4320) without being cut to 4K', () => {
  const bria = getEnhanceModel('bria-video')!;
  const target = computeTargetSize({ width: 1920, height: 1080 }, eightK, bria.limits);
  assert.deepEqual([target.width, target.height, target.limited], [7680, 4320, false]);
  assert.equal(toServiceOptions(target, 'video').scale, 4);
});

test('Topaz Video is still cut to 4K for the same request, which is why the hand-off picks Bria', () => {
  const topaz = getEnhanceModel('topaz-video')!;
  const target = computeTargetSize({ width: 1920, height: 1080 }, eightK, topaz.limits);
  assert.deepEqual([target.width, target.height, target.limited], [3840, 2160, true]);
});

test('Bria takes a scale factor of 2 or 4: the smallest that reaches the asked scale', () => {
  assert.deepEqual([briaScaleFactor(undefined), briaScaleFactor(1), briaScaleFactor(2), briaScaleFactor(2.5), briaScaleFactor(4)], [2, 2, 2, 4, 4]);
});
