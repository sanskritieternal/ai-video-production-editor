import assert from 'node:assert/strict';
import test from 'node:test';
import { pickImageModel, pickVideoModel } from './modelAutoSelect.ts';

test('image Auto routing excludes models that do not support the requested task', () => {
  const available = ['seedream-v5-pro-fal', 'seedream-v5-pro-fal-edit'] as const;
  const generated = pickImageModel({ prompt: 'portrait', hasReferences: false }, available, available[0], (id, task) =>
    task === 'text-to-image' ? id === 'seedream-v5-pro-fal' : id === 'seedream-v5-pro-fal-edit');
  const edited = pickImageModel({ prompt: 'portrait', hasReferences: true }, available, available[0], (id, task) =>
    task === 'text-to-image' ? id === 'seedream-v5-pro-fal' : id === 'seedream-v5-pro-fal-edit');
  assert.equal(generated.model, 'seedream-v5-pro-fal');
  assert.equal(edited.model, 'seedream-v5-pro-fal-edit');
});

test('video Auto routing cannot select image-to-video for a text-only request', () => {
  const available = ['seedance-25-i2v-fal', 'seedance-25-t2v-fal'] as const;
  const pick = pickVideoModel({ prompt: 'wide landscape', hasStartFrame: false }, available, available[0], (id, task) =>
    task === 'text-to-video' ? id.endsWith('t2v-fal') : id.endsWith('i2v-fal'));
  assert.equal(pick.model, 'seedance-25-t2v-fal');
});

test('capability-aware fallback uses a supported available model', () => {
  const available = ['unsupported', 'supported'] as const;
  const pick = pickImageModel({ prompt: 'unknown subject' }, available, 'unsupported', (id) => id === 'supported');
  assert.equal(pick.model, 'supported');
});

test('Auto picks by the one id each model has on the Video page and in the Project hub (D-004, APP-457)', () => {
  const videoPage = ['gemini-omni', 'veo', 'veo-fast', 'kling-v3-pro-i2v-fal', 'seedance-25-i2v-fal', 'seedance-2-fal', 'wan-v27-i2v-fal', 'seedance-25-t2v-fal'];
  const action = pickVideoModel({ prompt: 'a fast car chase with explosions', hasStartFrame: true }, videoPage, 'seedance-25-i2v-fal');
  assert.equal(action.model, 'seedance-25-i2v-fal', 'action ranks Seedance 2.5 first');
  const general = pickVideoModel({ prompt: 'a quiet moment', hasStartFrame: true }, videoPage, 'veo');
  assert.equal(general.model, 'seedance-25-i2v-fal');
  const textOnly = pickVideoModel({ prompt: 'a field at dawn', hasStartFrame: false }, videoPage, 'veo');
  assert.equal(textOnly.model, 'seedance-25-t2v-fal', 'text-to-video engines first when there is no start frame');
  // Gemini Omni Flash is tried before the Veo 3.1 models.
  const veoOnly = pickVideoModel({ prompt: 'a field at dawn', hasStartFrame: false }, ['veo', 'veo-fast', 'gemini-omni'], 'veo');
  assert.equal(veoOnly.model, 'gemini-omni');
});
