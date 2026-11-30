import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCinematicPreset } from './cinematicPresetApply.ts';
import { findCinematicPreset } from '../data/cinematicPresets.ts';
import { applyCameraMovementToPrompt } from './cameraMovementPrompt.ts';

const preset = (id: string) => findCinematicPreset(id)!;

test('sets shot type, movement, lens and the movement line', () => {
  const patch = applyCinematicPreset({ motionPrompt: 'She walks to the window.' }, preset('emotional-push-in'));
  assert.equal(patch.shotTypePresetId, 'medium');
  assert.equal(patch.cameraMovementPreset, 'dolly-in');
  assert.equal(patch.lensPresetId, '85mm');
  assert.equal(patch.motionPrompt, 'She walks to the window.\nCamera movement: slow dolly in.');
});

test('switching from another movement replaces the earlier line', () => {
  const before = applyCameraMovementToPrompt('She walks.', 'slow orbital move around subject');
  const patch = applyCinematicPreset({ motionPrompt: before, cameraMovementPreset: 'orbit' }, preset('emotional-pullback'));
  assert.equal(patch.motionPrompt, 'She walks.\nCamera movement: slow dolly out.');
});

test('a preset with no movement removes the earlier line and keeps the text', () => {
  const before = applyCameraMovementToPrompt('She walks.', 'slow dolly in');
  const patch = applyCinematicPreset({ motionPrompt: before }, preset('interview-hold'));
  assert.equal(patch.cameraMovementPreset, 'none');
  assert.equal(patch.motionPrompt, 'She walks.');
});

test('from an empty motion prompt', () => {
  assert.equal(applyCinematicPreset({}, preset('power-reveal')).motionPrompt, 'Camera movement: slow dolly in.');
  assert.equal(applyCinematicPreset({}, preset('interview-hold')).motionPrompt, '');
});

test('the lens is left out when the preset has none, and only four fields are returned', () => {
  const noLens = { ...preset('power-reveal'), lensPresetId: undefined };
  assert.ok(!('lensPresetId' in applyCinematicPreset({ lensPresetId: '50mm' }, noLens)));
  assert.deepEqual(Object.keys(applyCinematicPreset({}, preset('power-reveal'))).sort(), ['cameraMovementPreset', 'lensPresetId', 'motionPrompt', 'shotTypePresetId']);
});
