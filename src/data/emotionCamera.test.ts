import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraHintForEmotion, DNA_EMOTION_VECTOR_TO_EMOTION, EMOTION_CAMERA, emotionCameraFor } from './emotionCamera.ts';
import { CAMERA_MOVEMENT_PRESETS, LENS_PRESET_OPTIONS, SHOT_TYPE_PRESET_OPTIONS } from './shotPresetIds.ts';

const DNA_EMOTIONAL_VECTORS = ['restrained', 'tender', 'charged', 'anxious', 'triumphant'];

test('the table has 40 to 50 emotions with unique ids and labels', () => {
  assert.ok(EMOTION_CAMERA.length >= 40 && EMOTION_CAMERA.length <= 50, String(EMOTION_CAMERA.length));
  assert.equal(new Set(EMOTION_CAMERA.map((x) => x.id)).size, EMOTION_CAMERA.length);
  assert.equal(new Set(EMOTION_CAMERA.map((x) => x.label.toLowerCase())).size, EMOTION_CAMERA.length);
});

test('every id in a recipe is a shared preset id', () => {
  const movements = new Set(CAMERA_MOVEMENT_PRESETS.map((x) => x.id));
  const shotTypes = new Set(SHOT_TYPE_PRESET_OPTIONS.map((x) => x.id));
  const lenses = new Set(LENS_PRESET_OPTIONS.map((x) => x.id));
  for (const emotion of EMOTION_CAMERA) {
    assert.ok(movements.has(emotion.recipe.movement), `${emotion.id}: movement ${emotion.recipe.movement}`);
    assert.ok(shotTypes.has(emotion.recipe.shotType), `${emotion.id}: shot type ${emotion.recipe.shotType}`);
    if (emotion.recipe.lens) assert.ok(lenses.has(emotion.recipe.lens) && emotion.recipe.lens !== 'auto', `${emotion.id}: lens ${emotion.recipe.lens}`);
  }
});

test('no two emotions share a movement and shot type; no emotion shares a whole recipe', () => {
  const pairs = EMOTION_CAMERA.map((x) => `${x.recipe.movement}|${x.recipe.shotType}`);
  assert.equal(new Set(pairs).size, pairs.length, pairs.filter((p, i) => pairs.indexOf(p) !== i).join(', '));
});

test('no recipe uses a movement the live tests marked not followed or one that needs a wide frame, or a focus shot type', () => {
  const bad = new Set(CAMERA_MOVEMENT_PRESETS.filter((x) => x.note || x.caveat).map((x) => x.id));
  assert.ok(bad.has('shoulder-follow') && bad.has('crane-down'));
  for (const emotion of EMOTION_CAMERA) {
    assert.ok(!bad.has(emotion.recipe.movement), `${emotion.id} uses ${emotion.recipe.movement}`);
    assert.ok(!['rack_focus', 'dolly_zoom'].includes(emotion.recipe.shotType), `${emotion.id} needs exact focus control`);
  }
});

test('hints are one short plain sentence and none asks for a cut', () => {
  for (const emotion of EMOTION_CAMERA) {
    assert.ok(emotion.hint.length > 20 && emotion.hint.length <= 140, `${emotion.id}: ${emotion.hint.length}`);
    assert.ok(emotion.hint.endsWith('.'), emotion.id);
    assert.doesNotMatch(emotion.hint, /\bcut\b|rack focus/i, emotion.id);
  }
});

test('sadness and triumph differ', () => {
  const sad = emotionCameraFor('sadness')!;
  const triumph = emotionCameraFor('triumph')!;
  assert.notDeepEqual(sad.recipe, triumph.recipe);
  assert.notEqual(sad.recipe.movement, triumph.recipe.movement);
});

test('cameraHintForEmotion answers for every Creative DNA emotional vector', () => {
  for (const vector of DNA_EMOTIONAL_VECTORS) {
    assert.ok(cameraHintForEmotion(vector), vector);
    assert.ok(EMOTION_CAMERA.some((x) => x.id === DNA_EMOTION_VECTOR_TO_EMOTION[vector]), vector);
  }
  assert.deepEqual(Object.keys(DNA_EMOTION_VECTOR_TO_EMOTION).sort(), [...DNA_EMOTIONAL_VECTORS].sort());
});

test('cameraHintForEmotion matches words and phrases without regard to case, spacing or punctuation', () => {
  assert.equal(cameraHintForEmotion('Fear'), emotionCameraFor('fear')!.hint);
  assert.equal(cameraHintForEmotion('  TRIUMPH! '), emotionCameraFor('triumph')!.hint);
  assert.equal(emotionCameraFor('Spiritual Awakening')!.id, 'spiritual-awakening');
  assert.equal(emotionCameraFor('spiritual_awakening')!.id, 'spiritual-awakening');
  assert.equal(emotionCameraFor('a sad, quiet scene')!.id, 'sadness');
  assert.equal(emotionCameraFor('Cosmic wonder')!.id, 'cosmic-wonder');
  assert.equal(emotionCameraFor('wonder')!.id, 'wonder');
  assert.equal(emotionCameraFor('angry')!.id, 'anger');
});

test('an unknown word, a part of a word, empty and missing values give null', () => {
  assert.equal(cameraHintForEmotion('banana'), null);
  assert.equal(cameraHintForEmotion('wondering about taxes'), null);
  assert.equal(cameraHintForEmotion('unpeaceful powerplant'), null);
  assert.equal(cameraHintForEmotion(''), null);
  assert.equal(cameraHintForEmotion(null), null);
  assert.equal(cameraHintForEmotion(undefined), null);
});

test("a feeling that is denied gives no camera advice (audit B-007)", () => {
  assert.equal(emotionCameraFor("she is not afraid"), null);
  assert.equal(emotionCameraFor("He was never scared of the dark."), null);
  assert.equal(emotionCameraFor("there is no fear here"), null);
  assert.equal(emotionCameraFor("she isn't afraid"), null);
  // The denied word does not hide a feeling that is not denied.
  assert.equal(emotionCameraFor("not afraid, but full of hope")!.id, "hope");
  assert.equal(emotionCameraFor("afraid, not sad")!.id, "fear");
  assert.equal(emotionCameraFor("terrified of the sea")!.id, "fear");
});
