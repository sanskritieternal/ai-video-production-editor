import assert from 'node:assert/strict';
import test from 'node:test';
import { applyCameraMovementToPrompt, applyCameraMovementsToPrompt, cameraMovementLine, movementHintForWriter, stripPresetMovementLines } from './cameraMovementPrompt.ts';
import { CAMERA_MOVEMENT_PRESETS } from '../data/shotPresetIds.ts';

const preset = (id: string) => CAMERA_MOVEMENT_PRESETS.find((item) => item.id === id)!;
const PAN = preset('pan-left').prompt;
const DOLLY = preset('dolly-in').prompt;

test('a movement is added as its own line', () => {
  assert.equal(applyCameraMovementToPrompt('A woman walks.', DOLLY), `A woman walks.\n${cameraMovementLine(DOLLY)}`);
  assert.equal(applyCameraMovementToPrompt('', DOLLY), cameraMovementLine(DOLLY));
});

test('choosing another movement replaces the earlier line instead of adding a second one (APP-183)', () => {
  const afterPan = applyCameraMovementToPrompt('A woman walks.', PAN);
  const afterDolly = applyCameraMovementToPrompt(afterPan, DOLLY);
  assert.equal(afterDolly, `A woman walks.\n${cameraMovementLine(DOLLY)}`);
  assert.ok(!afterDolly.includes(PAN));
  // and back again, with several switches in a row
  let text = 'A woman walks.';
  for (const id of ['pan-left', 'zoom-in', 'orbit', 'dolly-in', 'pan-left']) text = applyCameraMovementToPrompt(text, preset(id).prompt);
  assert.equal(text, `A woman walks.\n${cameraMovementLine(PAN)}`);
});

test('No Movement removes the earlier line and adds nothing', () => {
  const withMove = applyCameraMovementToPrompt('A woman walks.', PAN);
  assert.equal(applyCameraMovementToPrompt(withMove, ''), 'A woman walks.');
  assert.equal(applyCameraMovementToPrompt('', ''), '');
});

test('the same movement is not added twice, and words the text already says are kept as they are', () => {
  const once = applyCameraMovementToPrompt('A woman walks.', DOLLY);
  assert.equal(applyCameraMovementToPrompt(once, DOLLY), once);
  assert.equal(applyCameraMovementToPrompt(`A woman walks with a ${DOLLY} toward the door.`, DOLLY), `A woman walks with a ${DOLLY} toward the door.`);
});

test('the user\'s own words are never removed, even when they start with the same label', () => {
  const own = 'Camera movement: the camera never leaves her face.';
  const result = applyCameraMovementToPrompt(`A woman walks.\n${own}`, DOLLY);
  assert.ok(result.includes(own));
  assert.ok(result.endsWith(cameraMovementLine(DOLLY)));
  assert.equal(stripPresetMovementLines(`${own}\n${cameraMovementLine(PAN)}`), own);
});

test('an old line is found whatever its case, spacing or closing full stop', () => {
  assert.equal(stripPresetMovementLines('Walks.\nCAMERA MOVEMENT:  smooth   pan left'), 'Walks.');
  assert.equal(stripPresetMovementLines(`Walks.\r\n${cameraMovementLine(PAN)}\r\nShe turns.`), 'Walks.\nShe turns.');
});

test('every preset line can be removed again', () => {
  for (const item of CAMERA_MOVEMENT_PRESETS) {
    if (!item.prompt) continue;
    assert.equal(stripPresetMovementLines(`Base.\n${cameraMovementLine(item.prompt)}`), 'Base.', item.id);
  }
});

test('the writer is told the chosen movement, and nothing when there is none', () => {
  const hint = movementHintForWriter(preset('dolly-in'));
  assert.ok(hint.includes(DOLLY));
  assert.match(hint, /do not add a different camera move/);
  assert.equal(movementHintForWriter(preset('none')), '');
  assert.equal(movementHintForWriter(undefined), '');
});

test('a saved custom movement line is replaced too (APP-189)', async () => {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
  try {
    const { addCustomMovement } = await import('./customMovements.ts');
    addCustomMovement('My slow drift', 'slow lateral drift past the subject');
    const withCustom = applyCameraMovementToPrompt('A woman walks.', 'slow lateral drift past the subject');
    assert.equal(withCustom, `A woman walks.
${cameraMovementLine('slow lateral drift past the subject')}`);
    assert.equal(applyCameraMovementToPrompt(withCustom, DOLLY), `A woman walks.
${cameraMovementLine(DOLLY)}`);
    assert.equal(applyCameraMovementToPrompt(withCustom, ''), 'A woman walks.');
  } finally {
    delete (globalThis as any).localStorage;
  }
});

test('a second movement makes one "A, then B." line and replaces it as a whole (APP-190)', () => {
  const TILT = preset('tilt-down').prompt;
  const text = applyCameraMovementsToPrompt('A woman walks.', DOLLY, PAN);
  assert.equal(text, `A woman walks.
Camera movement: ${DOLLY}, then ${PAN}.`);
  assert.equal(cameraMovementLine(DOLLY, PAN), `Camera movement: ${DOLLY}, then ${PAN}.`);
  // changing the second, the first, or removing the second never leaves an old line behind
  assert.equal(applyCameraMovementsToPrompt(text, DOLLY, TILT), `A woman walks.
Camera movement: ${DOLLY}, then ${TILT}.`);
  assert.equal(applyCameraMovementsToPrompt(text, PAN, TILT), `A woman walks.
Camera movement: ${PAN}, then ${TILT}.`);
  assert.equal(applyCameraMovementsToPrompt(text, DOLLY, ''), `A woman walks.
${cameraMovementLine(DOLLY)}`);
  assert.equal(applyCameraMovementsToPrompt(text, '', PAN), 'A woman walks.');
  assert.equal(applyCameraMovementToPrompt(text, DOLLY), `A woman walks.
${cameraMovementLine(DOLLY)}`);
  assert.equal(applyCameraMovementToPrompt('A woman walks.', DOLLY, undefined, PAN), text);
});

test('the pair line is stripped only when both halves are known prompts, also ones that contain commas', () => {
  const CRASH = preset('crash-zoom').prompt;
  assert.ok(CRASH.includes(','));
  const pair = `Camera movement: ${CRASH}, then ${DOLLY}.`;
  assert.equal(stripPresetMovementLines(`Walks.
${pair}`), 'Walks.');
  assert.equal(stripPresetMovementLines(`Walks.
Camera movement: ${DOLLY}, then ${CRASH}.`), 'Walks.');
  const own = `Camera movement: ${DOLLY}, then the camera does a flip.`;
  assert.equal(stripPresetMovementLines(`Walks.
${own}`), `Walks.
${own}`);
  const custom = [{ id: 'custom-movement-x', label: 'X', prompt: 'my sweeping move' }];
  assert.equal(stripPresetMovementLines(`Camera movement: my sweeping move, then ${PAN}.`, [...CAMERA_MOVEMENT_PRESETS, ...custom]), '');
  assert.equal(stripPresetMovementLines(`Camera movement: my sweeping move, then ${PAN}.`), `Camera movement: my sweeping move, then ${PAN}.`);
});

test('the writer hint names both movements when there are two', () => {
  assert.match(movementHintForWriter(preset('dolly-in'), preset('pan-left')), /"slow dolly in", then "smooth pan left"/);
  assert.equal(movementHintForWriter(preset('none'), preset('pan-left')), '');
});
