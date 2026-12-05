import assert from 'node:assert/strict';
import test from 'node:test';
import { MODEL_CAPABILITY_RECORDS, findModelCapability } from './modelCapabilityRegistry.ts';
import {
  BUILTIN_PROVIDERS,
  getModelProvider,
  getModelRoutes,
  getProvidersWithSavedKey,
  groupRecordsByProvider,
  listModelProviders,
  normalizeProviderId,
  setExtraProviders,
} from './modelProviderRegistry.ts';

test('provider ids are unique and lower-case', () => {
  const ids = BUILTIN_PROVIDERS.map((provider) => provider.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.equal(id, id.toLowerCase());
});

test('every provider used by a default or settings record is registered', () => {
  const missing = MODEL_CAPABILITY_RECORDS
    .map((record) => normalizeProviderId(record.availability.providerSetting || record.provider))
    .filter((id) => !getModelProvider(id));
  assert.deepEqual([...new Set(missing)], []);
});

test('spellings from records and saved settings map to one provider', () => {
  assert.equal(normalizeProviderId('Google'), 'gemini');
  assert.equal(normalizeProviderId('Gemini API'), 'gemini');
  assert.equal(normalizeProviderId('x.ai'), 'xai');
  assert.equal(normalizeProviderId('World Labs'), 'worldlabs');
  assert.equal(normalizeProviderId('VEO Studio'), 'veo-studio');
  assert.equal(normalizeProviderId('Studio'), 'local');
  assert.equal(normalizeProviderId('Something New'), 'something new');
  assert.equal(normalizeProviderId(''), '');
});

test('a record without routes has one route: its own provider and settings id', () => {
  const record = findModelCapability('flux-pro', 'settings');
  assert.ok(record);
  assert.deepEqual(getModelRoutes(record), [{ providerId: 'replicate', modelId: 'flux-pro' }]);
});

test('explicit routes win and keep their order', () => {
  const record = findModelCapability('flux-pro', 'settings');
  assert.ok(record);
  const routes = [
    { providerId: 'fal', modelId: 'fal-ai/flux-pro/v1.1', note: 'through fal' },
    { providerId: 'replicate', modelId: 'black-forest-labs/flux-1.1-pro' },
  ];
  assert.deepEqual(getModelRoutes({ ...record, routes }), routes);
});

test('saved keys are read from the provider key slots only', () => {
  const store: Record<string, string> = { fal_api_key: ' abc ', replicate_api_key: '   ', gemini_api_key: 'g' };
  const found = getProvidersWithSavedKey((key) => store[key]);
  assert.deepEqual([...found].sort(), ['fal', 'gemini', 'mirelo']);
  assert.equal(getProvidersWithSavedKey(() => null).size, 0);
});

test('extra providers are listed after the built-in ones and cannot replace them', () => {
  setExtraProviders([
    { id: 'my-endpoint', label: 'My endpoint', kind: 'custom', media: ['text'], status: 'integrated' },
    { id: 'fal', label: 'Fake fal', kind: 'custom', media: ['text'], status: 'integrated' },
  ]);
  try {
    assert.equal(getModelProvider('my-endpoint')?.label, 'My endpoint');
    assert.equal(getModelProvider('fal')?.label, 'fal');
    assert.equal(listModelProviders().length, BUILTIN_PROVIDERS.length + 1);
  } finally {
    setExtraProviders([]);
  }
  assert.equal(getModelProvider('my-endpoint'), undefined);
});

test('records group by provider with a readable provider record', () => {
  const groups = groupRecordsByProvider(MODEL_CAPABILITY_RECORDS);
  const fal = groups.find((group) => group.providerId === 'fal');
  assert.ok(fal?.provider);
  assert.ok(fal.records.length > 0);
  assert.equal(groups.reduce((sum, group) => sum + group.records.length, 0), MODEL_CAPABILITY_RECORDS.length);
});

test('every registered provider is a real service or a listed one, and the maker names of the catalogs are not providers', () => {
  for (const provider of BUILTIN_PROVIDERS) assert.ok(['integrated', 'planned'].includes(provider.status), provider.id);
  for (const label of ['Bytedance', 'Qwen', 'Seedream', 'Banana', 'Node provider']) {
    assert.equal(getModelProvider(label), undefined, `${label} must not be a provider: it names a maker, not the service that runs the model`);
  }
  assert.equal(getModelProvider('Midjourney')?.kind, 'agent');
});

test('an exact provider id always wins over another provider\'s alias', () => {
  setExtraProviders([{ id: 'openai', label: 'OpenAI', kind: 'direct', media: ['text'], keyStorage: 'openai_api_key', status: 'integrated' }]);
  try {
    assert.equal(normalizeProviderId('openai'), 'openai');
    assert.equal(normalizeProviderId('OpenAI'), 'openai');
  } finally {
    setExtraProviders([]);
  }
});
