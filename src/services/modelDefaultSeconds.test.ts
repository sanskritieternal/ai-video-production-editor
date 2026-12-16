import test from 'node:test';
import assert from 'node:assert/strict';
import { getModelDefaultSeconds, setModelDefaultSeconds } from './modelDefaultSeconds.ts';

const memory = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (memory.has(k) ? memory.get(k)! : null),
  setItem: (k: string, v: string) => { memory.set(k, v); },
};

test('modelDefaultSeconds: set, read per model, and forget (APP-933)', () => {
  assert.equal(getModelDefaultSeconds('veo-3.1-lite'), null);
  setModelDefaultSeconds('veo-3.1-lite', 6);
  setModelDefaultSeconds('kling-26', 10);
  assert.equal(getModelDefaultSeconds('veo-3.1-lite'), 6);
  assert.equal(getModelDefaultSeconds('kling-26'), 10);
  setModelDefaultSeconds('veo-3.1-lite', null);
  assert.equal(getModelDefaultSeconds('veo-3.1-lite'), null);
  assert.equal(getModelDefaultSeconds('kling-26'), 10);
});

test('modelDefaultSeconds: damaged stored text reads as nothing', () => {
  memory.set('ai-video.filming.modelDefaultSeconds', '{not json');
  assert.equal(getModelDefaultSeconds('kling-26'), null);
  setModelDefaultSeconds('kling-26', 5);
  assert.equal(getModelDefaultSeconds('kling-26'), 5);
});
