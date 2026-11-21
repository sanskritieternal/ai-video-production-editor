import test from 'node:test';
import assert from 'node:assert/strict';
import { APP_WIDE_PROVIDER_PREFERENCE_KEY, getAppWideProviderPreference, resolveAppWideProvider, setAppWideProviderPreference, type AppWideProviderPreference } from './appWidePreferredProvider.ts';
import { MODEL_CAPABILITY_RECORDS, type ModelCapabilityRecord } from './modelCapabilityRegistry.ts';

const preference = (provider: AppWideProviderPreference['provider'], overrides: AppWideProviderPreference['workflowOverrides'] = {}): AppWideProviderPreference => ({
  version: 1, provider, applyToNewProjects: true, workflowOverrides: overrides,
});

const withStorage = (values: Record<string, string>, run: (storage: Map<string, string>) => void) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const storage = new Map(Object.entries(values));
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) } } });
  try { run(storage); } finally { if (original) Object.defineProperty(globalThis, 'window', original); else delete (globalThis as { window?: unknown }).window; }
};

test('existing users remain Custom per workflow and versioned preferences survive restart', () => {
  withStorage({ ai_provider_defaults_v1: '{"image":"fal"}', ai_model_defaults_v1: '{"image":"seedream-v5-pro-fal"}' }, (storage) => {
    assert.equal(getAppWideProviderPreference().provider, 'custom');
    setAppWideProviderPreference(preference('replicate', { voice: true }));
    assert.equal(JSON.parse(storage.get(APP_WIDE_PROVIDER_PREFERENCE_KEY)!).version, 1);
    assert.equal(getAppWideProviderPreference().provider, 'replicate');
    assert.equal(getAppWideProviderPreference().workflowOverrides.voice, true);
    assert.equal(storage.get('ai_provider_defaults_v1'), '{"image":"fal"}');
    assert.equal(storage.get('ai_model_defaults_v1'), '{"image":"seedream-v5-pro-fal"}');
  });
});

test('explicit and project choices retain precedence over the app-wide preference', () => {
  assert.equal(resolveAppWideProvider({ workflow: 'image', fallbackProvider: 'replicate', fallbackModelId: 'flux-pro', explicitModelId: 'grok-image', preference: preference('gemini'), configuredProviders: new Set(['gemini']) }).source, 'job');
  assert.equal(resolveAppWideProvider({ workflow: 'video', fallbackProvider: 'replicate', fallbackModelId: 'veo-fast', projectModelId: 'grok-video', preference: preference('gemini'), configuredProviders: new Set(['gemini']) }).source, 'project');
});

test('a configured preferred provider resolves only tasks represented in the capability record', () => {
  const image = resolveAppWideProvider({ workflow: 'image', fallbackProvider: 'replicate', fallbackModelId: 'flux-pro', preference: preference('gemini'), configuredProviders: new Set(['gemini']) });
  assert.equal(image.source, 'preferred-provider');
  assert.equal(image.provider, 'gemini');
  const video = resolveAppWideProvider({ workflow: 'video', fallbackProvider: 'replicate', fallbackModelId: 'veo-fast', preference: preference('gemini'), configuredProviders: new Set(['gemini']) });
  assert.equal(video.source, 'preferred-provider');
  const voice = resolveAppWideProvider({ workflow: 'voice', fallbackProvider: 'elevenlabs', fallbackModelId: 'eleven_multilingual_v2', preference: preference('gemini'), configuredProviders: new Set(['gemini']) });
  assert.equal(voice.source, 'fallback');
  assert.equal(voice.preferredStatus, 'unsupported');
});

test('an unavailable task route stays distinct and uses the declared fallback', () => {
  const records = MODEL_CAPABILITY_RECORDS as ModelCapabilityRecord[];
  const candidates = records.filter((record) => record.provider === 'gemini' && record.tasks.includes('text-to-image'));
  const prior = candidates.map((record) => record.status);
  try {
    candidates.forEach((record) => { record.status = 'unavailable'; });
    const result = resolveAppWideProvider({ workflow: 'image', fallbackProvider: 'replicate', fallbackModelId: 'flux-pro', preference: preference('gemini'), configuredProviders: new Set(['gemini']) });
    assert.equal(result.preferredStatus, 'unavailable');
    assert.equal(result.modelId, 'flux-pro');
  } finally {
    candidates.forEach((record, index) => { record.status = prior[index]; });
  }
});

test('missing configuration and workflow overrides use the declared fallback without silent substitution', () => {
  const missing = resolveAppWideProvider({ workflow: 'video', fallbackProvider: 'replicate', fallbackModelId: 'veo-fast', preference: preference('fal') });
  assert.equal(missing.preferredStatus, 'unconfigured');
  assert.equal(missing.modelId, 'veo-fast');
  const overridden = resolveAppWideProvider({ workflow: 'image', fallbackProvider: 'replicate', fallbackModelId: 'flux-pro', preference: preference('gemini', { image: true }), configuredProviders: new Set(['gemini']) });
  assert.equal(overridden.source, 'workflow-override');
});

test('provider-blocked is distinct from unsupported and unconfigured', () => {
  const blocked = resolveAppWideProvider({ workflow: 'image', fallbackProvider: 'replicate', fallbackModelId: 'flux-pro', preference: preference('gemini'), configuredProviders: new Set(['gemini']), blockedProviders: new Set(['gemini']) });
  assert.equal(blocked.preferredStatus, 'provider-blocked');
  assert.equal(blocked.source, 'fallback');
});

test('turning Apply to new projects off leaves workflow defaults unchanged', () => {
  const disabled = { ...preference('gemini'), applyToNewProjects: false };
  const result = resolveAppWideProvider({ workflow: 'image', fallbackProvider: 'replicate', fallbackModelId: 'flux-pro', preference: disabled, configuredProviders: new Set(['gemini']) });
  assert.equal(result.source, 'workflow-override');
  assert.equal(result.modelId, 'flux-pro');
});

