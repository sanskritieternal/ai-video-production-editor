import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOT_TYPE_PRESET_OPTIONS } from './shotPresetIds.ts';
import { SHOT_TYPE_AXES, coverageSizeOfId, isCloseSize, shotTypeAxes } from './shotTypeAxes.ts';

test('every one of the 34 shot-type ids has a row, and the table has no other ids', () => {
  const ids = SHOT_TYPE_PRESET_OPTIONS.map((option) => option.id);
  assert.equal(ids.length, 34);
  assert.deepEqual(Object.keys(SHOT_TYPE_AXES).sort(), [...ids].sort());
  for (const id of ids) {
    const axes = shotTypeAxes(id);
    assert.ok(axes, id);
    assert.deepEqual(Object.keys(axes!).sort(), ['focus', 'framingDevice', 'horizontalAngle', 'movement', 'roll', 'size', 'verticalAngle']);
  }
});

test('an id the app does not have has no axes and no size', () => {
  assert.equal(shotTypeAxes('made_up'), undefined);
  assert.equal(shotTypeAxes(''), undefined);
  assert.equal(shotTypeAxes(undefined), undefined);
  assert.equal(coverageSizeOfId('made_up'), 'other');
});

test('the ids that mix several things are split into their parts', () => {
  assert.deepEqual(shotTypeAxes('ots'), { size: 'medium', verticalAngle: null, horizontalAngle: 'behind', framingDevice: 'over_shoulder', movement: null, focus: null, roll: null });
  assert.equal(shotTypeAxes('low_angle')?.verticalAngle, 'low');
  assert.equal(shotTypeAxes('worms_eye')?.verticalAngle, 'worms_eye');
  assert.equal(shotTypeAxes('dutch')?.roll, 'dutch');
  assert.equal(shotTypeAxes('rack_focus')?.focus, 'rack');
  assert.equal(shotTypeAxes('tracking')?.movement, 'tracking');
  assert.equal(shotTypeAxes('panning')?.movement, 'pan');
  assert.equal(shotTypeAxes('dolly_zoom')?.movement, 'dolly_zoom');
  assert.equal(shotTypeAxes('profile')?.horizontalAngle, 'profile');
  assert.equal(shotTypeAxes('two_shot')?.framingDevice, 'two_shot');
  assert.equal(shotTypeAxes('frame_within_frame')?.framingDevice, 'frame_within_frame');
  assert.equal(shotTypeAxes('knee_level')?.verticalAngle, 'knee');
  assert.equal(shotTypeAxes('overhead')?.verticalAngle, 'overhead');
});

// The Director's old size reader (utils/directorAgent.ts before B-002), copied here as the reference for "old behaviour is preserved".
const LEGACY_BY_ID: Record<string, string> = {
  medium_closeup: 'close', big_closeup: 'close', reaction: 'close', insert: 'insert',
  medium_long: 'medium', two_shot: 'medium', group: 'medium', environmental_portrait: 'medium',
};
const legacySize = (id: string): string => {
  if (LEGACY_BY_ID[id]) return LEGACY_BY_ID[id];
  const text = `${id} `.toLowerCase();
  if (/\b(ots|over[- _]the[- _]shoulder)\b/.test(text)) return 'ots';
  if (/\b(extreme[_ -]?close[_ -]?up|extreme_closeup|insert|macro|b_roll)\b/.test(text)) return 'insert';
  if (/\b(close[_ -]?up|closeup|portrait|ecu|cu)\b/.test(text)) return 'close';
  if (/\b(extreme[_ -]?wide|wide|establishing|full[_ -]?body|overhead|aerial|drone)\b/.test(text)) return 'wide';
  if (/\b(medium|two[- ]shot|mid[- ]shot|cowboy)\b/.test(text)) return 'medium';
  return 'other';
};

test('the coverage size of every id equals what the old hard-coded map and word patterns gave, with one named exception', () => {
  const changed: string[] = [];
  for (const { id } of SHOT_TYPE_PRESET_OPTIONS) {
    if (coverageSizeOfId(id) !== legacySize(id)) changed.push(`${id}: ${legacySize(id)} -> ${coverageSizeOfId(id)}`);
  }
  // A dirty single is a medium close-up with a foreground edge; the lint already treated it as close, the coverage review read it as no size.
  assert.deepEqual(changed, ['dirty_single: other -> close']);
});

test('the close sizes are the ones the camera lint used to list by id', () => {
  const OLD = new Set(['closeup', 'extreme_closeup', 'medium_closeup', 'big_closeup', 'insert', 'reaction', 'dirty_single', 'b_roll']);
  for (const { id } of SHOT_TYPE_PRESET_OPTIONS) assert.equal(isCloseSize(id), OLD.has(id), id);
  assert.equal(isCloseSize('wide'), false);
  assert.equal(isCloseSize(undefined), false);
});
