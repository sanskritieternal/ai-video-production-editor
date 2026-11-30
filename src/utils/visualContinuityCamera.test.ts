import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVisualContinuityPrompt, cameraNoteForShot } from './visualContinuity.ts';

const base = {
  shot: { label: '2.3', description: 'Close on Nora', prompt: '…', characters: ['Nora Vale'] },
  images: [{ role: 'current' as const, label: 'current frame' }],
};

test('the prompt names the neighbouring shots\' movement and lens and the cut rule when they are given', () => {
  const prompt = buildVisualContinuityPrompt({
    shot: { ...base.shot, cameraMovement: 'Dolly In', cameraMovementId: 'dolly-in', lens: '85mm' },
    previous: { label: '2.2', description: 'Wide of the room', sameScene: true, cameraMovement: 'Pan Right', cameraMovementId: 'pan-right', lens: '24mm Wide' },
    next: { label: '2.4', description: 'Reverse on Julian', sameScene: true, lens: '50mm' },
    images: base.images,
  });
  assert.match(prompt, /Camera on the cut:/);
  assert.match(prompt, /This shot — movement: Dolly In \(dolly-in\), lens: 85mm/);
  assert.match(prompt, /Previous shot — movement: Pan Right \(pan-right\), lens: 24mm Wide/);
  assert.match(prompt, /Next shot — lens: 50mm/);
  assert.match(prompt, /screen direction continues across a cut/);
  assert.match(prompt, /not an error by itself/);
  assert.match(prompt, /180° rule/);
});

test('without movement or lens data the prompt has no camera-on-the-cut section', () => {
  const prompt = buildVisualContinuityPrompt({ ...base, previous: { label: '2.2', description: 'Wide', sameScene: true }, next: { label: '2.4', description: 'Reverse', sameScene: true } });
  assert.doesNotMatch(prompt, /Camera on the cut/);
  assert.doesNotMatch(prompt, /not an error by itself/);
});

test('only the neighbour with camera data is listed', () => {
  const prompt = buildVisualContinuityPrompt({ ...base, previous: { label: '2.2', description: 'Wide', sameScene: true, cameraMovement: 'Crane Up', cameraMovementId: 'crane-up' } });
  assert.match(prompt, /Previous shot — movement: Crane Up/);
  assert.doesNotMatch(prompt, /\nThis shot —/);
  assert.doesNotMatch(prompt, /\nNext shot —/);
});

test('cameraNoteForShot resolves labels and treats none, auto and unset as not given', () => {
  assert.deepEqual(cameraNoteForShot({ cameraMovementPreset: 'dolly-in', lensPresetId: '35mm' }), { cameraMovementId: 'dolly-in', cameraMovement: 'Dolly In', lens: '35mm' });
  assert.deepEqual(cameraNoteForShot({ cameraMovementPreset: 'none', lensPresetId: 'auto' }), {});
  assert.deepEqual(cameraNoteForShot({}), {});
  assert.deepEqual(cameraNoteForShot({ cameraMovementPreset: ' ', lensPresetId: 'AUTO' }), {});
  assert.equal(cameraNoteForShot({ cameraMovementPreset: 'my-custom-move' }).cameraMovement, 'my-custom-move');
});
