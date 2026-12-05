import assert from 'node:assert/strict';
import test from 'node:test';
import { pickImageModel, pickVideoModel } from './modelAutoSelect.ts';

test('image Auto routing excludes models that do not support the requested task', () => {
  const available = ['seedream-v5-pro-fal', 'seedream-v5-pro-edit-fal'] as const;
  const generated = pickImageModel({ prompt: 'portrait', hasReferences: false }, available, available[0], (id, task) =>
    task === 'text-to-image' ? id === 'seedream-v5-pro-fal' : id === 'seedream-v5-pro-edit-fal');
  const edited = pickImageModel({ prompt: 'portrait', hasReferences: true }, available, available[0], (id, task) =>
    task === 'text-to-image' ? id === 'seedream-v5-pro-fal' : id === 'seedream-v5-pro-edit-fal');
  assert.equal(generated.model, 'seedream-v5-pro-fal');
  assert.equal(edited.model, 'seedream-v5-pro-edit-fal');
});

test('video Auto routing cannot select image-to-video for a text-only request', () => {
  const available = ['seedance-2.5-i2v-fal', 'seedance-2.5-t2v-fal'] as const;
  const pick = pickVideoModel({ prompt: 'wide landscape', hasStartFrame: false }, available, available[0], (id, task) =>
    task === 'text-to-video' ? id.endsWith('t2v-fal') : id.endsWith('i2v-fal'));
  assert.equal(pick.model, 'seedance-2.5-t2v-fal');
});

test('capability-aware fallback uses a supported available model', () => {
  const available = ['unsupported', 'supported'] as const;
  const pick = pickImageModel({ prompt: 'unknown subject' }, available, 'unsupported', (id) => id === 'supported');
  assert.equal(pick.model, 'supported');
});

test('Auto on the Video page: ranked models are found under the Video page ids, not silently skipped (D-004)', async () => {
  const { VIDEO_PAGE_ID_FOR_RANKED } = await import('./modelAutoSelect.ts');
  const videoPage = ['gemini-omni', 'veo', 'veo-fast', 'kling-v3-pro-i2v-fal', 'seedance-25-i2v-fal', 'seedance-2-fal', 'wan-v27-i2v-fal', 'seedance-25-t2v-fal'];
  const action = pickVideoModel({ prompt: 'a fast car chase with explosions', hasStartFrame: true }, videoPage, 'seedance-25-i2v-fal');
  assert.equal(action.model, 'seedance-25-i2v-fal', 'action ranks Seedance 2.5 first');
  const general = pickVideoModel({ prompt: 'a quiet moment', hasStartFrame: true }, videoPage, 'veo');
  assert.equal(general.model, 'seedance-25-i2v-fal');
  const textOnly = pickVideoModel({ prompt: 'a field at dawn', hasStartFrame: false }, videoPage, 'veo');
  assert.equal(textOnly.model, 'seedance-25-t2v-fal', 'text-to-video engines first when there is no start frame');
  // The same picks still work with the Project Hub ids.
  const hub = pickVideoModel({ prompt: 'a fast car chase with explosions', hasStartFrame: true }, ['seedance-2.5-i2v-fal', 'kling-v3-pro-i2v-fal'], 'seedance-2.5-i2v-fal');
  assert.equal(hub.model, 'seedance-2.5-i2v-fal');
  assert.ok(Object.values(VIDEO_PAGE_ID_FOR_RANKED).every((id) => /^[a-z0-9-]+$/.test(id)));
});
