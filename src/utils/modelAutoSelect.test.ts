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
