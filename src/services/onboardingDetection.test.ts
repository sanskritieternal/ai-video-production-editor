import test from 'node:test';
import assert from 'node:assert/strict';

import { describeKeyNeed, listReadyItems, listSetupHints, pickTextModel, planSetupFromDetection, type DetectedSetup } from './onboardingDetection.ts';

const detected = (patch: Partial<DetectedSetup> = {}): DetectedSetup => ({
  cloudKeys: { gemini: false, fal: false, replicate: false, xai: false },
  online: { comfyui: false, drawThings: false },
  textServers: [],
  veoStudio: { configured: false, running: false },
  agents: [],
  current: { localTextModel: '', providerDefaultsSaved: false, preferredImageModel: null },
  ...patch,
});
const ollama = (...ids: string[]) => ({ provider: 'ollama' as const, baseUrl: 'http://127.0.0.1:11434', models: ids.map((id) => ({ id, vision: /vl|llava/.test(id) })) });

test('nothing found: a key is required and nothing is changed', () => {
  const input = detected();
  const plan = planSetupFromDetection(input);
  assert.equal(plan.hasChanges, false);
  assert.deepEqual(plan.uncovered, ['text', 'images', 'video']);
  assert.equal(listReadyItems(input).length, 0);
  const need = describeKeyNeed(plan, input);
  assert.equal(need.required, true);
  assert.match(need.text, /need one key/);
});

test('only VEO Studio connected: images and video are covered, nothing needs saving, no key is required', () => {
  const input = detected({ veoStudio: { configured: true, running: true } });
  const plan = planSetupFromDetection(input);
  assert.equal(plan.hasChanges, false, 'VEO Studio is picked up by the defaults on its own');
  assert.ok(plan.lines.includes('Images and video: VEO Studio.'));
  assert.deepEqual(plan.uncovered, ['text']);
  assert.deepEqual(listReadyItems(input).map((item) => item.id), ['veo-studio']);
  const need = describeKeyNeed(plan, input);
  assert.equal(need.required, false);
  assert.match(need.text, /nothing on this computer covers text yet/);
});

test('VEO Studio running without a saved key is a hint, not a ready item', () => {
  const input = detected({ veoStudio: { configured: false, running: true } });
  assert.equal(listReadyItems(input).length, 0);
  const hints = listSetupHints(input);
  assert.equal(hints[0].id, 'veo-studio-key');
  assert.equal(hints[0].opensSettings, true);
  assert.deepEqual(planSetupFromDetection(input).uncovered, ['text', 'images', 'video']);
});

test('Ollama and ComfyUI with no keys: local text model and local media defaults are planned', () => {
  const input = detected({ online: { comfyui: true, drawThings: false }, textServers: [ollama('nomic-embed-text', 'llama3', 'qwen3-vl')] });
  const plan = planSetupFromDetection(input);
  assert.deepEqual(plan.text, { provider: 'ollama', baseUrl: 'http://127.0.0.1:11434', model: 'qwen3-vl' });
  assert.equal(plan.imageVideoDefault, 'local');
  assert.equal(plan.hasChanges, true);
  assert.deepEqual(plan.uncovered, []);
  assert.equal(describeKeyNeed(plan, input).required, false);
});

test('pickTextModel skips embedding models and prefers one that reads images', () => {
  assert.equal(pickTextModel(ollama('nomic-embed-text')), null);
  assert.equal(pickTextModel(ollama('nomic-embed-text', 'llama3')), 'llama3');
  assert.equal(pickTextModel(ollama('llama3', 'llava')), 'llava');
});

test('a text server with no models is a hint and leaves text uncovered', () => {
  const input = detected({ textServers: [ollama()] });
  assert.equal(planSetupFromDetection(input).text, undefined);
  assert.match(listSetupHints(input)[0].text, /ollama pull/);
});

test('choices the user already made are never replaced', () => {
  const input = detected({
    online: { comfyui: true, drawThings: true },
    textServers: [ollama('llama3')],
    current: { localTextModel: 'mistral', providerDefaultsSaved: true, preferredImageModel: 'draw-things' },
  });
  const plan = planSetupFromDetection(input);
  assert.equal(plan.text, undefined);
  assert.equal(plan.imageVideoDefault, undefined);
  assert.equal(plan.useDrawThings, undefined);
  assert.equal(plan.hasChanges, false);
});

test('a cloud key wins: nothing local is selected for the areas it covers', () => {
  const input = detected({
    cloudKeys: { gemini: true, fal: false, replicate: false, xai: false },
    online: { comfyui: true, drawThings: false },
    textServers: [ollama('llama3')],
  });
  const plan = planSetupFromDetection(input);
  assert.equal(plan.hasChanges, false);
  assert.deepEqual(plan.uncovered, []);
  // A fal key covers media but not text, so local text is still offered.
  const falOnly = planSetupFromDetection(detected({ cloudKeys: { gemini: false, fal: true, replicate: false, xai: false }, online: { comfyui: true, drawThings: false }, textServers: [ollama('llama3')] }));
  assert.equal(falOnly.text?.model, 'llama3');
  assert.equal(falOnly.imageVideoDefault, undefined);
});

test('Draw Things alone covers images only', () => {
  const plan = planSetupFromDetection(detected({ online: { comfyui: false, drawThings: true } }));
  assert.equal(plan.useDrawThings, true);
  assert.deepEqual(plan.uncovered, ['text', 'video']);
});

test('signed-in agents are listed as ready for the assistant', () => {
  const items = listReadyItems(detected({ agents: [{ id: 'codex', label: 'Codex', connected: true }, { id: 'claude-code', label: 'Claude Code', connected: false }] }));
  assert.deepEqual(items.map((item) => [item.id, item.covers]), [['codex', ['assistant']]]);
});
