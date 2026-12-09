import test from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); },
  },
};

const { saveEndpoint, deleteEndpoint } = await import('./customEndpoints.ts');
const { findModelCapability } = await import('./modelCapabilityRegistry.ts');
const pages = await import('./endpointPages.ts');
const { endpointNodeModels, findUnknownNodeModels, resolveNodeModelInput } = await import('../data/nodeModelIds.ts');

const picture = { base64: 'iVBORw0KGgoA', mimeType: 'image/png' };

assert.ok(saveEndpoint({ label: 'Painter', baseUrl: 'http://127.0.0.1:9000/v1', models: [{ id: 'one', label: 'One' }], media: 'image' }).ok);
assert.ok(saveEndpoint({ label: 'Mover', baseUrl: 'http://127.0.0.1:9000/v1', models: [{ id: 'two', label: 'Two' }], media: 'video' }).ok);
assert.ok(saveEndpoint({ label: 'Plain', baseUrl: 'http://127.0.0.1:9000', models: [{ id: 'p', label: 'P' }], media: 'video', format: 'json', mapping: { submitPath: 'g', requestBody: '{"p":"{{prompt}}"}', base64Field: 'video' } }).ok);
assert.ok(saveEndpoint({ label: 'Speaker', baseUrl: 'http://127.0.0.1:9000/v1', models: [{ id: 'v', label: 'V' }], media: 'audio' }).ok);

test('Project Hub and Node Space find the saved endpoint models, with their own registry entry points', () => {
  assert.deepEqual(pages.endpointOptions('image').map((option) => [option.id, option.provider]), [['ep-painter/one', 'Painter']]);
  assert.equal(findModelCapability('ep-painter/one', 'project-hub')?.media, 'image');
  assert.equal(findModelCapability('ep-mover/two', 'nodes')?.media, 'video');
  // APP-464: listed for the assistant and the automatic choice like the built-in models. The automatic choice still works from a fixed list of built-in ids.
  assert.equal(findModelCapability('ep-painter/one', 'auto-routing')?.media, 'image');
  assert.equal(findModelCapability('ep-mover/two', 'assistant')?.media, 'video');
  assert.equal(findModelCapability('ep-speaker/v', 'auto-routing'), undefined);
  assert.deepEqual(endpointNodeModels('video').map((entry) => entry.id), ['ep-mover/two', 'ep-plain/p']);
  assert.deepEqual(endpointNodeModels('upscale'), []);
  assert.equal(resolveNodeModelInput('model', 'One (Painter)'), 'ep-painter/one');
  // An endpoint model on the wrong kind of node, or one that was removed, is reported as unknown.
  assert.deepEqual(findUnknownNodeModels([
    { id: 'a', type: 'model', data: { selected: 'ep-painter/one' } },
    { id: 'b', type: 'model', data: { selected: 'ep-mover/two' } },
    { id: 'c', type: 'video', data: { selected: 'ep-gone/x' } },
  ]).map((entry) => entry.nodeId), ['b', 'c']);
});

test('a page sends only the pictures the endpoint takes, and the nearest length', () => {
  assert.deepEqual(pages.endpointImageInput('ep-painter/one', { prompt: 'p', references: [picture, { ...picture, base64: 'second' }] }).references, [picture]);
  const clip = pages.endpointVideoInput('ep-mover/two', { prompt: 'p', durationSeconds: 10, startFrame: picture, endFrame: picture });
  assert.deepEqual([clip.durationSeconds, clip.imageBase64, clip.endImage], [8, picture.base64, undefined]);
  const plain = pages.endpointVideoInput('ep-plain/p', { prompt: 'p', startFrame: picture });
  assert.equal(plain.imageBase64, undefined);
  assert.deepEqual(pages.endpointFrames('ep-plain/p'), { start: false, end: false });
  assert.deepEqual(pages.endpointDurations('ep-mover/two'), { supported: true, options: [4, 8, 12], fallback: 4 });
  assert.equal(pages.endpointDurations('seedance'), undefined);
});

test('a removed endpoint model fails with a plain reason, and the hub voice choice goes with it', () => {
  pages.saveHubVoiceEndpoint('ep-speaker/v');
  assert.equal(pages.loadHubVoiceEndpoint(), 'ep-speaker/v');
  deleteEndpoint('ep-speaker');
  assert.equal(pages.loadHubVoiceEndpoint(), '');
  assert.throws(() => pages.endpointImageInput('ep-gone/x', { prompt: 'p' }), /not set up any more/);
  assert.throws(() => pages.endpointVideoInput('ep-gone/x', { prompt: 'p' }), /not set up any more/);
});
