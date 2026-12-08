import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMERA_MOVEMENT_PRESETS } from '../data/shotPresetIds.ts';
import { LENS_PROMPTS, SHOT_TYPE_PROMPTS } from '../data/promptPhrases.ts';
import { applyCameraMovementsToPrompt } from './cameraMovementPrompt.ts';
import {
  STANDALONE_CAMERA_KEY, cameraChoiceNotes, cameraFramingWords, compileCameraPrompt, isCameraChoiceEmpty, loadStandaloneCameraChoice, saveStandaloneCameraChoice,
} from './cameraPromptCompiler.ts';

const prompt = (id: string) => CAMERA_MOVEMENT_PRESETS.find((preset) => preset.id === id)!.prompt;

test('the movement line is the one the Filming page writes', () => {
  const compiled = compileCameraPrompt('A fox in the snow.', { movementId: 'dolly-in' });
  assert.equal(compiled, applyCameraMovementsToPrompt('A fox in the snow.', prompt('dolly-in'), '', CAMERA_MOVEMENT_PRESETS));
  assert.equal(compiled, `A fox in the snow.\nCamera movement: ${prompt('dolly-in')}.`);
});

test('a second movement is written the way the Filming page writes two', () => {
  const compiled = compileCameraPrompt('A fox.', { movementId: 'pan-left', movement2Id: 'tilt-up' });
  assert.equal(compiled, applyCameraMovementsToPrompt('A fox.', prompt('pan-left'), prompt('tilt-up'), CAMERA_MOVEMENT_PRESETS));
  assert.match(compiled, /, then /);
  // a second movement without a first is ignored
  assert.equal(compileCameraPrompt('A fox.', { movement2Id: 'tilt-up' }), 'A fox.');
});

test('shot type and lens add the words of the libraries, once', () => {
  const compiled = compileCameraPrompt('A fox.', { shotTypeId: 'closeup', lensId: '85mm' });
  assert.equal(compiled, `A fox. ${SHOT_TYPE_PROMPTS.closeup}, ${LENS_PROMPTS['85mm']}.`);
  assert.equal(cameraFramingWords({ shotTypeId: 'closeup' }), `${SHOT_TYPE_PROMPTS.closeup}.`);
  assert.equal(cameraFramingWords({ lensId: 'auto', shotTypeId: 'nonsense' }), '');
  // compiling a compiled prompt again does not repeat the movement line
  const once = compileCameraPrompt('A fox.', { movementId: 'orbit', lensId: '35mm' });
  assert.equal(compileCameraPrompt(once, { movementId: 'orbit' }).split('Camera movement:').length - 1, 1);
});

test('no choice, Auto and No Movement leave the prompt as it is', () => {
  assert.equal(compileCameraPrompt('  A fox. ', {}), 'A fox.');
  assert.equal(compileCameraPrompt('A fox.', { movementId: 'none', lensId: 'auto' }), 'A fox.');
  assert.equal(compileCameraPrompt('A fox.', null), 'A fox.');
  assert.ok(isCameraChoiceEmpty({ movementId: 'none', lensId: 'auto', shotTypeId: '' }));
  assert.ok(!isCameraChoiceEmpty({ lensId: '50mm' }));
});

test('with no prompt text the words are a result only when asked for (the Camera node)', () => {
  assert.equal(compileCameraPrompt('', { movementId: 'dolly-in' }), '');
  assert.equal(compileCameraPrompt('', { movementId: 'dolly-in', lensId: '50mm' }, { allowEmptyBase: true }), `${LENS_PROMPTS['50mm']}.\nCamera movement: ${prompt('dolly-in')}.`);
});

test('notes: a back-and-forth pair is named, a single movement has none', () => {
  assert.deepEqual(cameraChoiceNotes({ movementId: 'dolly-in' }), []);
  assert.ok(cameraChoiceNotes({ movementId: 'dolly-in', movement2Id: 'dolly-out' }).some((note) => /back-and-forth/.test(note)));
  assert.deepEqual(cameraChoiceNotes(null), []);
});

test('the choice on the Video page is remembered, and a broken storage gives an empty choice', () => {
  const data = new Map<string, string>();
  const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
  assert.deepEqual(loadStandaloneCameraChoice(storage), {});
  assert.equal(saveStandaloneCameraChoice({ movementId: 'orbit', lensId: '35mm', shotTypeId: '' }, storage), true);
  assert.deepEqual(loadStandaloneCameraChoice(storage), { movementId: 'orbit', lensId: '35mm' });
  data.set(STANDALONE_CAMERA_KEY, '{not json');
  assert.deepEqual(loadStandaloneCameraChoice(storage), {});
  assert.equal(saveStandaloneCameraChoice({}, { getItem: () => null, setItem: () => { throw new Error('full'); } }), false);
  assert.deepEqual(loadStandaloneCameraChoice(null), {});
});
