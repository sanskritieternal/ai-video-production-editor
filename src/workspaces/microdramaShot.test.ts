// C-026: the shot a microdrama adds to the storyboard no longer carries a street that was never chosen or a subgenre id in the lighting field.
import test from 'node:test';
import assert from 'node:assert/strict';

import { LIGHTING_PRESET_OPTIONS } from '../data/shotPresetIds.ts';
import { buildMicrodramaShot, SUBGENRE_LIGHTING_PRESET } from './microdramaBeats.ts';

const input = { shot: 3, prompt: 'p', description: 'd', characterName: 'Evelyn (betrayed wife, white elegant dress)', environmentName: null, focalLength: '48mm', subgenreId: 'billionaire' };

test('every subgenre maps to a lighting preset the app has', () => {
  const ids = new Set(LIGHTING_PRESET_OPTIONS.map((option) => option.id));
  for (const [subgenre, preset] of Object.entries(SUBGENRE_LIGHTING_PRESET)) assert.ok(ids.has(preset), `${subgenre} -> ${preset}`);
});

test('no environment was picked: the shot has none, not "Rainy City Street"; the lens is a focal length, not a camera angle', () => {
  const shot = buildMicrodramaShot(input);
  assert.equal(shot.environment, null);
  assert.equal(shot.cameraAngle, undefined);
  assert.equal(shot.focalLengthMm, 48);
  assert.equal(shot.lightingPresetId, 'dramatic');
  assert.deepEqual(shot.characters, ['Evelyn']);
  assert.equal(shot.shot, 3);
});

test('the environment the person applied is written; an unknown subgenre writes no lighting preset', () => {
  const shot = buildMicrodramaShot({ ...input, environmentName: 'The Penthouse Palace', subgenreId: 'something-new' });
  assert.equal(shot.environment, 'The Penthouse Palace');
  assert.equal('lightingPresetId' in shot, false);
});
