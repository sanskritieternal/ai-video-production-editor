import test from 'node:test';
import assert from 'node:assert/strict';
import { FAL_VIDEO_CATALOG } from './falVideoCatalog.ts';
import { MACHGEN_VIDEO_MODELS } from './machgenModels.ts';
import { BYTEPLUS_VIDEO_MODELS } from './byteplusModels.ts';
import { checkShotAgainstLimits, getVideoModelLimits, routeModelsForShot } from './modelLimits.ts';

// Audit D-002 and D-005: limits read from the typed catalogs in one place, a shot checked against them, and a constraint-then-score router.

test('every typed catalog model has limits, and they agree with the catalog it came from', () => {
  for (const entry of FAL_VIDEO_CATALOG) {
    const limits = getVideoModelLimits(entry.id);
    assert.ok(limits, entry.id);
    assert.equal(limits.source, 'fal-catalog');
    assert.deepEqual([...limits.aspectRatios], entry.aspectRatios);
    assert.equal(limits.costPerSecondUsd, entry.costPerSecond);
    assert.equal(limits.textToVideo, Boolean(entry.paths.text));
    assert.equal(limits.imageToVideo, Boolean(entry.paths.image));
    assert.equal(getVideoModelLimits(`fal:${entry.id}`)?.id, entry.id, 'the Bulk queue spelling');
    // The model's own default clip is always something its limits accept.
    assert.deepEqual(checkShotAgainstLimits(limits, { startFrame: !entry.paths.text, durationSec: entry.noDuration ? undefined : entry.defaultDuration, aspectRatio: entry.aspectRatios[0] }), [], entry.id);
  }
  for (const id of Object.keys(MACHGEN_VIDEO_MODELS)) assert.equal(getVideoModelLimits(id)?.source, 'machgen', id);
  for (const id of Object.keys(BYTEPLUS_VIDEO_MODELS)) assert.equal(getVideoModelLimits(id)?.source, 'byteplus', id);
  assert.equal(getVideoModelLimits('machgen-minimax-h3-turbo')?.id, 'MiniMax-H3-Turbo');
  assert.equal(getVideoModelLimits('machgen-ltx-23-pro')?.id, 'LTX-2.3-Pro');
  assert.equal(getVideoModelLimits('machgen-wan22-a14b')?.id, 'Wan2.2-A14B');
  assert.equal(getVideoModelLimits('no-such-model'), null);
  assert.equal(getVideoModelLimits(''), null);
});

test('a shot that a model cannot take is blocked, one it would change is only adjusted', () => {
  const wan = getVideoModelLimits('Wan2.2-A14B')!;
  const codes = (needs: Parameters<typeof checkShotAgainstLimits>[1]) => checkShotAgainstLimits(wan, needs).map((issue) => `${issue.severity}:${issue.code}`);
  assert.deepEqual(codes({ durationSec: 5, aspectRatio: '16:9' }), []);
  assert.deepEqual(codes({ durationSec: 12 }), ['blocks:too-long']);
  assert.deepEqual(codes({ durationSec: 3 }), ['adjusts:too-short']);
  assert.deepEqual(codes({ endFrame: true }), ['blocks:no-end-frame']);
  assert.deepEqual(codes({ audio: true }), ['blocks:no-audio']);
  assert.deepEqual(codes({ aspectRatio: '9:16' }), ['adjusts:aspect-changed']);
  const hailuo = getVideoModelLimits('hailuo-2.3-fal')!;
  const adjusted = checkShotAgainstLimits(hailuo, { durationSec: 8 });
  assert.deepEqual(adjusted.map((issue) => issue.code), ['duration-changed']);
  assert.match(adjusted[0].message, /would make (6|10)\b/);
  assert.deepEqual(checkShotAgainstLimits(hailuo, { resolution: '4K' }).map((issue) => issue.code), []);
  const h3 = getVideoModelLimits('minimax-h3-fal')!;
  assert.deepEqual(checkShotAgainstLimits(h3, { resolution: '1080p' }).map((issue) => issue.code), ['resolution-unavailable']);
});

test('a model with no text endpoint is blocked for a shot without a start picture, and the reverse', () => {
  const imageOnly = FAL_VIDEO_CATALOG.find((entry) => !entry.paths.text && entry.paths.image);
  if (imageOnly) assert.deepEqual(checkShotAgainstLimits(getVideoModelLimits(imageOnly.id)!, {}).map((issue) => issue.code), ['no-text-to-video']);
  const textOnly = FAL_VIDEO_CATALOG.find((entry) => entry.paths.text && !entry.paths.image);
  if (textOnly) assert.deepEqual(checkShotAgainstLimits(getVideoModelLimits(textOnly.id)!, { startFrame: true }).map((issue) => issue.code), ['no-image-to-video']);
});

test('the router never returns a model that cannot meet a hard limit, and explains each rejection', () => {
  const ids = [...FAL_VIDEO_CATALOG.map((entry) => entry.id), ...Object.keys(MACHGEN_VIDEO_MODELS), 'not-in-any-catalog'];
  for (const needs of [
    { durationSec: 12, endFrame: true },
    { durationSec: 5, audio: true, startFrame: true },
    { durationSec: 40 },
    { endFrame: true, startFrame: true, aspectRatio: '9:16' },
  ]) {
    const routing = routeModelsForShot(ids, needs);
    for (const model of routing.accepted) {
      const blocks = checkShotAgainstLimits(getVideoModelLimits(model.id)!, needs).filter((issue) => issue.severity === 'blocks');
      assert.deepEqual(blocks, [], `${model.id} ${JSON.stringify(needs)}`);
    }
    assert.ok(routing.rejected.every((entry) => entry.reasons.length > 0));
    assert.equal(routing.accepted.length + routing.rejected.length + routing.unknown.length, ids.length);
    assert.deepEqual(routing.unknown, ['not-in-any-catalog']);
    assert.ok(routing.top.length <= 3);
  }
  assert.equal(routeModelsForShot(ids, { durationSec: 40 }).accepted.length, 0, 'no catalog model makes 40 seconds except BytePlus, which is not in this list');
});

test('the router ranks an exact fit before an adjusted one, then by price per clip', () => {
  const routing = routeModelsForShot(['hailuo-2.3-fal', 'minimax-h3-fal', 'Wan2.2-A14B'], { durationSec: 5, aspectRatio: '16:9' });
  // Hailuo only has 6 or 10 seconds (a 5 second shot would be 6: adjusted); H3 has 5 (0.08 a second); Wan has 5 (0.036 a second).
  assert.deepEqual(routing.accepted.map((model) => model.id), ['Wan2.2-A14B', 'minimax-h3-fal', 'hailuo-2.3-fal']);
  assert.equal(routing.accepted[0].costUsd, 0.18);
  assert.equal(routing.accepted[1].costUsd, 0.4);
  assert.equal(routing.accepted[2].adjustments.length, 1);
  assert.equal(routing.top.length, 3);
});

test('a model with no known price ranks after priced models of the same fit', () => {
  const routing = routeModelsForShot(['dreamina-seedance-2-5-260628', 'Wan2.2-A14B'], { durationSec: 5 });
  assert.deepEqual(routing.accepted.map((model) => model.id), ['Wan2.2-A14B', 'dreamina-seedance-2-5-260628']);
  assert.equal(routing.accepted[1].costUsd, null);
});
