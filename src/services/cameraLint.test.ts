import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraDirectionWarnings, movementPairWarnings, type CameraLintShot } from './cameraLint.ts';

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

test('second movement: sensible pairs give no warning (APP-190)', () => {
  assert.deepEqual(movementPairWarnings('dolly-in', 'pan-right'), []);
  assert.deepEqual(movementPairWarnings('crane-up', 'tilt-down'), []);
  assert.deepEqual(movementPairWarnings('aerial-rise', 'pull-back-reveal'), []);
  assert.deepEqual(movementPairWarnings('dolly-in', undefined), []);
  assert.deepEqual(movementPairWarnings('dolly-in', ''), []);
  assert.deepEqual(movementPairWarnings('', 'pan-left'), []);
});

test('second movement: reversals are called a back-and-forth', () => {
  for (const [a, b] of [['pan-left', 'pan-right'], ['dolly-in', 'dolly-out'], ['zoom-in', 'zoom-out'], ['crane-up', 'crane-down'], ['tilt-down', 'tilt-up']]) {
    const notes = movementPairWarnings(a, b);
    assert.ok(notes.some((note) => /back-and-forth/.test(note)), `${a} then ${b}`);
  }
});

test('second movement: the same movement twice, none with another, and unknown (custom) ids', () => {
  assert.match(movementPairWarnings('orbit', 'orbit')[0], /twice/);
  assert.match(movementPairWarnings('none', 'pan-left')[0], /No Movement/);
  assert.match(movementPairWarnings('pan-left', 'none')[0], /No Movement/);
  assert.deepEqual(movementPairWarnings('custom-movement-a', 'pan-left'), []);
  assert.match(movementPairWarnings('custom-movement-a', 'custom-movement-a')[0], /twice/);
});

test('second movement: fast move then slow reveal, two zooms, zoom with dolly, two speed effects', () => {
  assert.ok(movementPairWarnings('whip-pan', 'tilt-reveal').some((note) => /fast move/.test(note)));
  assert.ok(movementPairWarnings('crash-zoom', 'orbit-reveal').some((note) => /fast move/.test(note)));
  assert.deepEqual(movementPairWarnings('tilt-reveal', 'whip-pan'), []);
  assert.ok(movementPairWarnings('zoom-in', 'crash-zoom').some((note) => /Two zooms/.test(note)));
  assert.ok(movementPairWarnings('zoom-in', 'dolly-out').some((note) => /dolly-zoom/.test(note)));
  assert.ok(movementPairWarnings('dolly-in', 'snap-zoom').some((note) => /special effect/.test(note)));
  assert.ok(movementPairWarnings('slow-motion', 'time-lapse').some((note) => /speed of time/.test(note)));
});

test('second movement: moves the live tests marked as not working are named', () => {
  assert.ok(movementPairWarnings('dolly-in', 'crane-down').some((note) => /Crane Down may not work/.test(note)));
  assert.ok(movementPairWarnings('speed-ramp', 'pan-left').some((note) => /Speed Ramp may not work/.test(note)));
  assert.ok(movementPairWarnings('bullet-time', 'shoulder-follow').length >= 2);
});

test('orbit clockwise then counter-clockwise is flagged as opposite, and either alone is fine (3.2.137)', () => {
  const warnings = cameraDirectionWarnings([shot(1, 1, 'orbit-clockwise', 'wide'), shot(1, 2, 'orbit-counter-clockwise', 'wide')]);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].code, 'opposite-direction');
  assert.equal(cameraDirectionWarnings([shot(1, 1, 'orbit-clockwise'), shot(1, 2, 'orbit-clockwise')]).length, 0);
  assert.ok(movementPairWarnings('orbit-clockwise', 'orbit-counter-clockwise').length >= 1);
});

test('screen side flips and matching eyelines between neighbouring shots are noted (Release 3)', async () => {
  const { cameraDirectionWarnings } = await import('./cameraLint.ts');
  const flip = cameraDirectionWarnings([
    { sceneNumber: 1, sceneShotNumber: 1, characters: ['Mira'], screenSideId: 'left' },
    { sceneNumber: 1, sceneShotNumber: 2, characters: ['Mira'], screenSideId: 'right' },
  ]);
  assert.deepEqual(flip.map((w) => w.code), ['screen-side-flip']);
  assert.match(flip[0].text, /180-degree/);
  // another scene, another character, or a centred subject: no note
  assert.deepEqual(cameraDirectionWarnings([
    { sceneNumber: 1, sceneShotNumber: 1, characters: ['Mira'], screenSideId: 'left' },
    { sceneNumber: 2, sceneShotNumber: 1, characters: ['Mira'], screenSideId: 'right' },
  ]), []);
  assert.deepEqual(cameraDirectionWarnings([
    { sceneNumber: 1, sceneShotNumber: 1, characters: ['Mira'], screenSideId: 'center' },
    { sceneNumber: 1, sceneShotNumber: 2, characters: ['Mira'], screenSideId: 'right' },
  ]), []);
  const same = cameraDirectionWarnings([
    { sceneNumber: 1, sceneShotNumber: 1, characters: ['Mira'], eyelinePresetId: 'off_left' },
    { sceneNumber: 1, sceneShotNumber: 2, characters: ['Joel'], eyelinePresetId: 'off_left' },
  ]);
  assert.deepEqual(same.map((w) => w.code), ['same-eyeline-direction']);
  assert.deepEqual(cameraDirectionWarnings([
    { sceneNumber: 1, sceneShotNumber: 1, characters: ['Mira'], eyelinePresetId: 'off_left' },
    { sceneNumber: 1, sceneShotNumber: 2, characters: ['Joel'], eyelinePresetId: 'off_right' },
  ]), []);
});

test('the same character in the same size, angle and position twice in a row is noted as a jump cut (L-07)', async () => {
  const { cameraDirectionWarnings } = await import('./cameraLint.ts');
  const base = { sceneNumber: 1, characters: ['Mira'], shotTypePresetId: 'medium', cameraAngle: 'eye level', screenSideId: 'left', cameraMovementPreset: 'none' };
  const jump = cameraDirectionWarnings([{ ...base, sceneShotNumber: 1 }, { ...base, sceneShotNumber: 2 }]);
  assert.deepEqual(jump.map((w) => w.code), ['jump-cut']);
  assert.deepEqual(cameraDirectionWarnings([{ ...base, sceneShotNumber: 1 }, { ...base, sceneShotNumber: 2, shotTypePresetId: 'closeup' }]), []);
  assert.deepEqual(cameraDirectionWarnings([{ ...base, sceneShotNumber: 1 }, { ...base, sceneShotNumber: 2, cameraAngle: 'low angle' }]), []);
  assert.deepEqual(cameraDirectionWarnings([{ ...base, sceneShotNumber: 1 }, { ...base, sceneNumber: 2, sceneShotNumber: 1 }]), []);
});

test('a wide shot type with a close-up prompt, or the other way round, is flagged (audit B-027)', () => {
  const wide = cameraDirectionWarnings([{ sceneNumber: 1, sceneShotNumber: 1, shotTypePresetId: 'wide', prompt: 'Extreme close-up of her eyes, rain on the glass.' }]);
  assert.equal(wide.length, 1);
  assert.equal(wide[0].code, 'size-mismatch');
  assert.equal(wide[0].shot, 'Shot 1.1');
  assert.match(wide[0].text, /wide frame.*close shot/);
  const close = cameraDirectionWarnings([{ sceneNumber: 1, sceneShotNumber: 2, shotTypePresetId: 'closeup', prompt: 'A wide shot of the harbour at dawn.' }]);
  assert.equal(close[0]?.code, 'size-mismatch');
  assert.match(close[0].text, /close frame.*wide shot/);
  const insert = cameraDirectionWarnings([{ shotNumber: 3, shotTypePresetId: 'extreme_closeup', prompt: 'Establishing shot of the town.' }]);
  assert.equal(insert[0]?.code, 'size-mismatch');
});

test('size and prompt that agree, name both sizes, name none or leave the size open give no size note', () => {
  const none = (shotTypePresetId: string | undefined, prompt: string | undefined) => cameraDirectionWarnings([{ sceneNumber: 1, sceneShotNumber: 1, shotTypePresetId, prompt }]).filter((w) => w.code === 'size-mismatch');
  assert.equal(none('wide', 'A wide shot of the harbour.').length, 0);
  assert.equal(none('closeup', 'Close-up of her hands.').length, 0);
  assert.equal(none('wide', 'A close-up of the key, then a wide shot of the room.').length, 0);
  assert.equal(none('wide', 'A woman walks along the shore.').length, 0);
  assert.equal(none('low_angle', 'Close-up of a boot.').length, 0);
  assert.equal(none('medium', 'Close-up of a boot.').length, 0);
  assert.equal(none('wide', undefined).length, 0);
  assert.equal(none(undefined, 'Close-up of a boot.').length, 0);
});
