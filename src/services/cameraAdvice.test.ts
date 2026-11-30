import assert from 'node:assert/strict';
import test from 'node:test';
import { cameraAdviceForShot, type AdviceShot } from './cameraAdvice.ts';

const shot = (n: number, extra: Partial<AdviceShot> = {}): AdviceShot => ({ shot: n, sceneNumber: 1, sceneShotNumber: n, description: 'A woman walks.', ...extra });

test('a shot that names a feeling gets the recipe for it, with readable labels (APP-194)', () => {
  const advice = cameraAdviceForShot(shot(1, { description: 'A tense moment at the door' }), [shot(1)]);
  assert.ok(advice.emotion);
  assert.equal(advice.emotion!.emotion, 'Tension');
  assert.equal(advice.emotion!.movementId, 'dolly-in');
  assert.match(advice.emotion!.movementLabel, /dolly in/i);
  assert.equal(advice.emotion!.shotTypeLabel, 'Over The Shoulder');
  assert.equal(advice.emotion!.movementIsNew, true);
});

test('no hint when the description names no known feeling, and none for an empty description', () => {
  assert.equal(cameraAdviceForShot(shot(1), [shot(1)]).emotion, undefined);
  assert.equal(cameraAdviceForShot(shot(1, { description: '' }), [shot(1)]).emotion, undefined);
  assert.equal(cameraAdviceForShot(shot(1, { description: undefined }), [shot(1)]).emotion, undefined);
});

test('a shot that already has the suggested movement is not offered it again', () => {
  const advice = cameraAdviceForShot(shot(1, { description: 'tension', cameraMovementPreset: 'dolly-in' }), [shot(1)]);
  assert.equal(advice.emotion!.movementIsNew, false);
});

test('an opposite direction on the next shot is a warning on the later shot only (APP-194)', () => {
  const all = [shot(1, { cameraMovementPreset: 'pan-left' }), shot(2, { cameraMovementPreset: 'pan-right' })];
  assert.deepEqual(cameraAdviceForShot(all[0], all).warnings, []);
  const later = cameraAdviceForShot(all[1], all).warnings;
  assert.equal(later.length, 1);
  assert.match(later[0], /opposite direction/);
});

test('shots in another scene are not compared, and a shot without scene numbers is matched by its number', () => {
  const all = [shot(1, { cameraMovementPreset: 'pan-left' }), { ...shot(2, { cameraMovementPreset: 'pan-right' }), sceneNumber: 2 }];
  assert.deepEqual(cameraAdviceForShot(all[1], all).warnings, []);
  const plain: AdviceShot[] = [{ shot: 1, cameraMovementPreset: 'tilt-up' }, { shot: 2, cameraMovementPreset: 'tilt-down' }];
  assert.equal(cameraAdviceForShot(plain[1], plain).warnings.length, 1);
});
