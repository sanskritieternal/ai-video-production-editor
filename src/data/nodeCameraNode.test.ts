import test from 'node:test';
import assert from 'node:assert/strict';
import { NODE_PORTS, paletteItems } from './nodeSpaceBlueprints.ts';
import { checkConnection, findGraphPortIssues } from './nodePortTypes.ts';
import { compileCameraPrompt } from '../services/cameraPromptCompiler.ts';

test('Node Space has a Camera node: text in, text out, in the palette', () => {
  const item = paletteItems.find((entry) => entry.type === 'camera');
  assert.ok(item, 'the palette lists it');
  assert.equal(item!.label, 'Camera');
  assert.deepEqual(NODE_PORTS.camera, { inputs: ['prompt'], output: 'text' });
});

test('the Camera node sits between a prompt and a model, and between two cameras', () => {
  assert.deepEqual(checkConnection('prompt', 'camera', 'prompt'), { ok: true });
  assert.deepEqual(checkConnection('camera', 'video', 'prompt'), { ok: true });
  assert.deepEqual(checkConnection('camera', 'model', 'prompt'), { ok: true });
  assert.deepEqual(checkConnection('camera', 'camera', 'prompt'), { ok: true });
  assert.equal(checkConnection('camera', 'video', 'image').ok, false);
  assert.equal(checkConnection('imageInput', 'camera', 'prompt').ok, false);
  const nodes = [
    { id: 'p', type: 'prompt', data: { label: 'Prompt' } },
    { id: 'c', type: 'camera', data: { label: 'Camera' } },
    { id: 'v', type: 'video', data: { label: 'Video' } },
    { id: 'i', type: 'imageInput', data: { label: 'Image' } },
  ];
  const edges = [
    { source: 'p', target: 'c', sourceHandle: 'prompt', targetHandle: 'prompt' },
    { source: 'c', target: 'v', sourceHandle: 'text', targetHandle: 'prompt' },
    { source: 'i', target: 'v', sourceHandle: 'image', targetHandle: 'image' },
  ];
  assert.deepEqual(findGraphPortIssues(nodes, edges), []);
});

test('what the node writes is what the Video page writes for the same choice', () => {
  const choice = { movementId: 'orbit', lensId: '35mm', shotTypeId: 'wide' };
  assert.equal(compileCameraPrompt('A lighthouse at dusk.', choice), compileCameraPrompt('A lighthouse at dusk.', { ...choice }, { allowEmptyBase: true }));
  assert.match(compileCameraPrompt('A lighthouse at dusk.', choice), /Camera movement: slow orbital move around subject\.$/);
});
