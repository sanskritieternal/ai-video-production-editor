import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMON_MODEL_RATIOS, isOffShape, marketingShape, nearestRatio, parseRatio, shapeRatioText } from './marketingShape.ts';

const VEO_IMAGE_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3', '5:4', '4:5', '21:9', '4:1', '1:4', '8:1', '1:8'];

test('a preset id gives its ratio, a ratio stays, anything else is 16:9 (APP-734: the id was sent as if it were a ratio)', () => {
  assert.equal(shapeRatioText('square-1x1'), '1:1');
  assert.equal(shapeRatioText('portrait-9x16'), '9:16');
  assert.equal(shapeRatioText('banner-16x3'), '16:3');
  assert.equal(shapeRatioText('landscape-16x9'), '16:9');
  assert.equal(shapeRatioText('poster-2x3'), '2:3');
  assert.equal(shapeRatioText('2:3'), '2:3');
  assert.equal(shapeRatioText(' 4 : 5 '), '4:5');
  assert.equal(shapeRatioText('banana'), '16:9');
  assert.equal(shapeRatioText(undefined), '16:9');
});

test('a ratio is read as width over height; text that is not a ratio is null', () => {
  assert.equal(parseRatio('16:9'), 16 / 9);
  assert.equal(parseRatio('2.39:1'), 2.39);
  assert.equal(parseRatio('square-1x1'), null);
  assert.equal(parseRatio('0:5'), null);
  assert.equal(parseRatio(''), null);
});

test('the closest offered ratio is taken in proportion, and an empty list gives 16:9', () => {
  assert.equal(nearestRatio(1, COMMON_MODEL_RATIOS), '1:1');
  assert.equal(nearestRatio(2 / 3, COMMON_MODEL_RATIOS), '3:4');
  assert.equal(nearestRatio(16 / 3, VEO_IMAGE_RATIOS), '4:1');
  assert.equal(nearestRatio(16 / 3, COMMON_MODEL_RATIOS), '16:9');
  assert.equal(nearestRatio(3, VEO_IMAGE_RATIOS), '21:9');
  assert.equal(nearestRatio(2, []), '16:9');
});

test('square, story and banner shapes give the right ask, and say when the picture must be trimmed', () => {
  const square = marketingShape('square-1x1', VEO_IMAGE_RATIOS);
  assert.deepEqual([square.ratio, square.model, square.needsCrop], ['1:1', '1:1', false]);
  const story = marketingShape('portrait-9x16', VEO_IMAGE_RATIOS);
  assert.deepEqual([story.ratio, story.model, story.needsCrop], ['9:16', '9:16', false]);
  const banner = marketingShape('banner-16x3', VEO_IMAGE_RATIOS);
  assert.deepEqual([banner.ratio, banner.model, banner.needsCrop], ['16:3', '4:1', true]);
  const poster = marketingShape('2:3', VEO_IMAGE_RATIOS);
  assert.deepEqual([poster.ratio, poster.model, poster.needsCrop], ['2:3', '2:3', false]);
  const posterCommon = marketingShape('2:3');
  assert.deepEqual([posterCommon.model, posterCommon.needsCrop], ['3:4', true]);
  const ultrawide = marketingShape('landscape-21x9');
  assert.deepEqual([ultrawide.ratio, ultrawide.model, ultrawide.needsCrop], ['21:9', '16:9', true]);
});

test('a picture the wrong shape is found (the 16:9 square of APP-734) and a right one is left alone', () => {
  assert.equal(isOffShape(2720, 1530, 1), true);
  assert.equal(isOffShape(1024, 1024, 1), false);
  assert.equal(isOffShape(1752, 2336, 2 / 3), true);
  assert.equal(isOffShape(1000, 1500, 2 / 3), false);
  assert.equal(isOffShape(10, 0, 1), false);
});
