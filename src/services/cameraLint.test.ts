import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraDirectionWarnings, type CameraLintShot } from './cameraLint.ts';

const shot = (sceneNumber: number, sceneShotNumber: number, cameraMovementPreset?: string, shotTypePresetId?: string): CameraLintShot => ({ sceneNumber, sceneShotNumber, cameraMovementPreset, shotTypePresetId });

test('pan left then pan right in one scene is flagged on the second shot', () => {
  const warnings = cameraDirectionWarnings([shot(1, 1, 'pan-left', 'wide'), shot(1, 2, 'pan-right', 'wide')]);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].code, 'opposite-direction');
  assert.equal(warnings[0].shot, 'Shot 1.2');
  assert.match(warnings[0].text, /Pan Right follows Pan Left/);
});

test('truck, arc and vertical opposite pairs are flagged', () => {
  for (const [a, b] of [['truck-left', 'truck-right'], ['arc-right', 'arc-left'], ['tilt-up', 'tilt-down'], ['pedestal-down', 'pedestal-up']]) {
    assert.equal(cameraDirectionWarnings([shot(1, 1, a), shot(1, 2, b)]).length, 1, `${a} then ${b}`);
  }
});

test('dolly in then dolly out, the same move twice and unrelated moves are fine', () => {
  assert.deepEqual(cameraDirectionWarnings([shot(1, 1, 'dolly-in'), shot(1, 2, 'dolly-out')]), []);
  assert.deepEqual(cameraDirectionWarnings([shot(1, 1, 'pan-left'), shot(1, 2, 'pan-left')]), []);
  assert.deepEqual(cameraDirectionWarnings([shot(1, 1, 'pan-left'), shot(1, 2, 'truck-right')]), []);
});

test('opposite moves in different scenes are not compared', () => {
  assert.deepEqual(cameraDirectionWarnings([shot(1, 1, 'pan-left'), shot(2, 1, 'pan-right')]), []);
});

test('the order is the screen order, not the order of the list', () => {
  const list = [shot(1, 3, 'pan-left'), shot(1, 1, 'pan-right'), shot(1, 2, 'dolly-in')];
  assert.deepEqual(cameraDirectionWarnings(list), []);
  const swapped = [shot(1, 2, 'pan-right'), shot(1, 1, 'pan-left')];
  assert.equal(cameraDirectionWarnings(swapped).length, 1);
});

test('a shot between the pair, none, unset and unknown ids give no warning', () => {
  assert.deepEqual(cameraDirectionWarnings([shot(1, 1, 'pan-left'), shot(1, 2, 'none'), shot(1, 3, 'pan-right')]), []);
  assert.deepEqual(cameraDirectionWarnings([shot(1, 1), shot(1, 2, ''), shot(1, 3, 'not-a-preset'), shot(1, 4, 'none', 'closeup')]), []);
  assert.deepEqual(cameraDirectionWarnings([]), []);
});

test('a movement that needs a wide frame is flagged on a close shot only', () => {
  const close = cameraDirectionWarnings([shot(1, 1, 'crane-down', 'closeup')]);
  assert.equal(close.length, 1);
  assert.equal(close[0].code, 'needs-wide-frame');
  assert.equal(cameraDirectionWarnings([shot(1, 1, 'aerial-descent', 'medium_closeup')]).length, 1);
  assert.deepEqual(cameraDirectionWarnings([shot(1, 1, 'crane-down', 'wide')]), []);
  assert.deepEqual(cameraDirectionWarnings([shot(1, 1, 'crane-down')]), []);
  assert.deepEqual(cameraDirectionWarnings([shot(1, 1, 'dolly-in', 'closeup')]), []);
});

test('shots without scene numbers use shotNumber and read as one group', () => {
  const warnings = cameraDirectionWarnings([{ shotNumber: 1, cameraMovementPreset: 'truck-left' }, { shotNumber: 2, cameraMovementPreset: 'truck-right' }]);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].shot, 'Shot 2');
});
