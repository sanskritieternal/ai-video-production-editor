import assert from 'node:assert/strict';
import test from 'node:test';
import { MODEL_CAPABILITY_RECORDS, findModelCapability } from './modelCapabilityRegistry.ts';
import './hostedTextModels.ts';
import {
  MODEL_REPLACEMENTS_STORAGE_KEY,
  buildIdPairs,
  clearReplaced,
  markReplaced,
  readReplacements,
  resolveNewest,
  rewriteStoredChoices,
} from './modelReplacements.ts';

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return { data, getItem: (key: string) => data[key] ?? null, setItem: (key: string, value: string) => { data[key] = value; } };
};

test('marking a model as replaced is saved, follows chains, and refuses loops and self-replacement', () => {
  const storage = memoryStorage();
  assert.deepEqual(markReplaced('a', 'a', storage), { ok: false, error: 'Pick a different model as the newer version.' });
  assert.ok(markReplaced('a', 'b', storage, new Date('2026-12-04T10:00:00Z')).ok);
  assert.ok(markReplaced('b', 'c', storage).ok);
  assert.equal(markReplaced('c', 'a', storage).ok, false, 'a loop is refused');
  assert.equal(markReplaced('b', 'a', storage).ok, false, 'swapping is refused');
  const all = readReplacements(storage);
  assert.equal(all.a.by, 'b');
  assert.equal(all.a.at, '2026-12-04');
  assert.equal(resolveNewest('a', all), 'c');
  assert.equal(resolveNewest('c', all), 'c');
  clearReplaced('a', storage);
  assert.equal(resolveNewest('a', readReplacements(storage)), 'a');
  storage.data[MODEL_REPLACEMENTS_STORAGE_KEY] = '{bad';
  assert.deepEqual(readReplacements(storage), {});
});

test('a resolve on stored garbage cannot loop forever', () => {
  assert.equal(resolveNewest('x', { x: { by: 'y', at: '' }, y: { by: 'x', at: '' } }), 'y');
});

test('saved choices move to the newer model in known settings only, by field name, and nothing else changes', () => {
  const storage = memoryStorage({
    ai_model_defaults_v1: JSON.stringify({ image: 'seedream-v5-pro-fal', video: 'seedance-25-t2v-fal', voice: '' }),
    video_workspace_ui_prefs_v1: JSON.stringify({ 'scope-a': { modelId: 'seedance-25-t2v-fal', prompt: 'seedance-25-t2v-fal' }, other: [{ modelId: 'seedance-25-t2v-fal' }] }),
    local_llm_config_v1: JSON.stringify({ model: 'claude-opus-5-5', provider: 'openai-compatible' }),
    unrelated_key: JSON.stringify({ modelId: 'seedance-25-t2v-fal' }),
    sound_provider_prefs_v1: '{broken',
  });
  const result = rewriteStoredChoices([['seedance-25-t2v-fal', 'seedance-3-t2v-fal'], ['claude-opus-5-5', 'claude-opus-5-6']], storage);
  assert.equal(result.changed, 4);
  assert.deepEqual(result.keys.sort(), ['ai_model_defaults_v1', 'local_llm_config_v1', 'video_workspace_ui_prefs_v1']);
  assert.equal(JSON.parse(storage.data.ai_model_defaults_v1).video, 'seedance-3-t2v-fal');
  assert.equal(JSON.parse(storage.data.ai_model_defaults_v1).image, 'seedream-v5-pro-fal');
  const prefs = JSON.parse(storage.data.video_workspace_ui_prefs_v1);
  assert.equal(prefs['scope-a'].modelId, 'seedance-3-t2v-fal');
  assert.equal(prefs['scope-a'].prompt, 'seedance-25-t2v-fal', 'only model fields move, not free text');
  assert.equal(prefs.other[0].modelId, 'seedance-3-t2v-fal');
  assert.equal(JSON.parse(storage.data.local_llm_config_v1).model, 'claude-opus-5-6');
  assert.equal(JSON.parse(storage.data.unrelated_key).modelId, 'seedance-25-t2v-fal');
  assert.equal(storage.data.sound_provider_prefs_v1, '{broken');
  assert.deepEqual(rewriteStoredChoices([], storage), { changed: 0, keys: [] });
  assert.deepEqual(rewriteStoredChoices([['a', 'b']], null), { changed: 0, keys: [] });
});

test('id pairs cover each entry point both models have and the plain id for text models', () => {
  const oldRecord = findModelCapability('anthropic/claude-opus-5-5', 'settings');
  assert.ok(oldRecord);
  const newRecord = { ...oldRecord, key: 'anthropic:text:claude-opus-5-6', label: 'Claude Opus 5.6', aliases: { settings: ['anthropic/claude-opus-5-6'], assistant: ['anthropic/claude-opus-5-6'] } };
  const pairs = new Map(buildIdPairs(oldRecord, newRecord));
  assert.equal(pairs.get('anthropic/claude-opus-5-5'), 'anthropic/claude-opus-5-6');
  assert.equal(pairs.get('claude-opus-5-5'), 'claude-opus-5-6');
  assert.equal(pairs.get(oldRecord.key), newRecord.key);
  assert.equal(MODEL_CAPABILITY_RECORDS.some((record) => record.key === newRecord.key), false, 'building pairs does not register anything');
});
