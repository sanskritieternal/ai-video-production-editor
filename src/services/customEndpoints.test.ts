import assert from 'node:assert/strict';
import test from 'node:test';
import { MODEL_CAPABILITY_RECORDS, findModelCapability, resolveModelAvailability } from './modelCapabilityRegistry.ts';
import { getModelProvider, getProvidersWithSavedKey, listModelProviders } from './modelProviderRegistry.ts';
import { HOSTED_TEXT_MODELS } from './hostedTextModels.ts';
import {
  CUSTOM_ENDPOINTS_STORAGE_KEY,
  apiReadiness,
  listEndpointChoices,
  customEndpointKeyStorage,
  deleteEndpoint,
  fetchEndpointModels,
  modelListRequest,
  isLocalHostName,
  parseModelList,
  readEndpoints,
  registerCustomEndpoints,
  resolveTextTarget,
  saveEndpoint,
  slugifyEndpointLabel,
  validateEndpointBaseUrl,
} from './customEndpoints.ts';

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => { data[key] = value; },
    removeItem: (key: string) => { delete data[key]; },
  };
};

test('built-in hosted text models are registered with a provider that has a key slot and API root', () => {
  for (const [providerId, models] of Object.entries(HOSTED_TEXT_MODELS)) {
    const provider = getModelProvider(providerId);
    assert.ok(provider, providerId);
    assert.equal(provider.protocol, 'openai-compatible', providerId);
    assert.ok(provider.keyStorage && provider.baseUrl?.startsWith('https://'), providerId);
    for (const model of models) {
      const record = findModelCapability(`${providerId}/${model.id}`, 'settings');
      assert.ok(record, `${providerId}/${model.id}`);
      assert.equal(record.media, 'text');
      assert.equal(record.verification, 'not-verified');
    }
  }
});

test('a hosted text model is ready once its provider has a saved key, and not before', () => {
  const record = findModelCapability('deepseek/deepseek-chat', 'settings');
  assert.ok(record);
  assert.equal(resolveModelAvailability(record), 'needs-provider-configuration');
  const saved = getProvidersWithSavedKey((key) => (key === 'deepseek_api_key' ? 'sk-test' : null));
  assert.equal(resolveModelAvailability(record, saved), 'ready');
});

test('every hosted API root passes the endpoint address rules and its host is on the desktop allow-list', async () => {
  const { isAllowedHost } = await import('../../electron/secure-network-proxy.js');
  for (const provider of listModelProviders().filter((item) => item.protocol === 'openai-compatible' && item.kind !== 'custom')) {
    const checked = validateEndpointBaseUrl(provider.baseUrl!);
    assert.ok(checked.ok, provider.id);
    if (checked.ok) {
      assert.equal(checked.local, false, provider.id);
      assert.equal(isAllowedHost(checked.host), true, `${provider.id} host ${checked.host} is not on the desktop allow-list`);
    }
  }
});

test('address rules: https for the internet, http only for local servers, no credentials or IPs', () => {
  const good = validateEndpointBaseUrl(' https://api.example.com/v1/ ');
  assert.deepEqual(good, { ok: true, baseUrl: 'https://api.example.com/v1', host: 'api.example.com', local: false });
  assert.deepEqual(validateEndpointBaseUrl('http://127.0.0.1:8080/v1'), { ok: true, baseUrl: 'http://127.0.0.1:8080/v1', host: '127.0.0.1', local: true });
  assert.deepEqual(validateEndpointBaseUrl('http://192.168.1.20:1234'), { ok: true, baseUrl: 'http://192.168.1.20:1234', host: '192.168.1.20', local: true });
  for (const bad of ['', 'api.example.com', 'http://api.example.com/v1', 'https://user:pw@api.example.com/v1', 'https://api.example.com/v1?x=1', 'https://8.8.8.8/v1', 'https://api.example.com:8443/v1', 'ftp://localhost/v1']) {
    assert.equal(validateEndpointBaseUrl(bad).ok, false, bad);
  }
  assert.equal(isLocalHostName('172.20.0.1'), true);
  assert.equal(isLocalHostName('172.32.0.1'), false);
  assert.equal(isLocalHostName('example.com'), false);
});

test('saving an endpoint registers its provider and models, keeps its key apart, and delete removes all of it', () => {
  const storage = memoryStorage();
  try {
    const saved = saveEndpoint({ label: 'My Gateway', baseUrl: 'https://llm.example.org/v1', models: [{ id: 'm-1', label: 'Model one' }, { id: 'm-1', label: 'dup' }, { id: ' ', label: 'blank' }], apiKey: ' key-1 ' }, storage);
    assert.ok(saved.ok);
    if (!saved.ok) return;
    assert.equal(saved.endpoint.id, 'ep-my-gateway');
    assert.equal(saved.endpoint.models.length, 1);
    assert.equal(storage.data[customEndpointKeyStorage('ep-my-gateway')], 'key-1');
    assert.ok(!storage.data[CUSTOM_ENDPOINTS_STORAGE_KEY].includes('key-1'), 'the key must not sit in the endpoint list');
    const provider = getModelProvider('ep-my-gateway');
    assert.equal(provider?.kind, 'custom');
    const record = findModelCapability('ep-my-gateway/m-1', 'settings');
    assert.ok(record);
    assert.equal(record.availability.kind, 'custom-configuration');
    assert.equal(resolveModelAvailability(record, getProvidersWithSavedKey((key) => storage.getItem(key))), 'ready');
    assert.equal(resolveTextTarget('ep-my-gateway', storage)?.apiKey, 'key-1');

    const again = saveEndpoint({ label: 'My Gateway', baseUrl: 'https://other.example.org/v1', models: [] }, storage);
    assert.ok(again.ok && again.endpoint.id === 'ep-my-gateway-2', 'a second endpoint with the same name gets its own id and key slot');

    deleteEndpoint('ep-my-gateway', storage);
    assert.equal(storage.data[customEndpointKeyStorage('ep-my-gateway')], undefined);
    assert.equal(getModelProvider('ep-my-gateway'), undefined);
    assert.equal(findModelCapability('ep-my-gateway/m-1', 'settings'), undefined);
    assert.equal(readEndpoints(storage).length, 1);
  } finally {
    registerCustomEndpoints(memoryStorage());
  }
  assert.equal(MODEL_CAPABILITY_RECORDS.some((record) => record.key.startsWith('ep-')), false);
});

test('saving refuses a bad name or address and changes nothing', () => {
  const storage = memoryStorage();
  assert.equal(saveEndpoint({ label: '  ', baseUrl: 'https://a.example.com/v1', models: [] }, storage).ok, false);
  assert.equal(saveEndpoint({ label: 'x'.repeat(41), baseUrl: 'https://a.example.com/v1', models: [] }, storage).ok, false);
  assert.equal(saveEndpoint({ label: 'Ok', baseUrl: 'http://a.example.com/v1', models: [] }, storage).ok, false);
  assert.deepEqual(storage.data, {});
});

test('stored endpoint lists survive junk and duplicates', () => {
  const storage = memoryStorage({ [CUSTOM_ENDPOINTS_STORAGE_KEY]: JSON.stringify([
    { id: 'ep-a', label: 'A', baseUrl: 'https://a.example.com/v1', models: [{ id: 'x' }, { id: 3 }, null] },
    { id: 'ep-a', label: 'dup', baseUrl: 'https://b.example.com/v1', models: [] },
    { id: 'not-ours', label: 'X', baseUrl: 'https://c.example.com', models: [] },
    'junk',
  ]) });
  const list = readEndpoints(storage);
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].models, [{ id: 'x', label: 'x' }]);
  assert.deepEqual(readEndpoints(memoryStorage({ [CUSTOM_ENDPOINTS_STORAGE_KEY]: '{bad' })), []);
  assert.equal(slugifyEndpointLabel('  Ünï Gateway!! '), 'ep-n-gateway');
  assert.equal(slugifyEndpointLabel('???'), 'ep-endpoint');
});

test('model lists parse from OpenAI, plain and string shapes', () => {
  assert.deepEqual(parseModelList({ data: [{ id: 'a' }, { id: 'a' }, { id: 'b' }, {}] }), [{ id: 'a', label: 'a' }, { id: 'b', label: 'b' }]);
  assert.deepEqual(parseModelList({ models: ['x', { name: 'y' }] }), [{ id: 'x', label: 'x' }, { id: 'y', label: 'y' }]);
  assert.deepEqual(parseModelList(['q']), [{ id: 'q', label: 'q' }]);
  assert.deepEqual(parseModelList(null), []);
});

test('fetching the model list sends the Bearer key, reports errors in words and never throws', async () => {
  let seen: { url: string; headers: Record<string, string> } | undefined;
  const ok = await fetchEndpointModels({ baseUrl: 'https://a.example.com/v1', apiKey: 'k' }, (async (url: string, init: any) => {
    seen = { url, headers: init.headers };
    return { ok: true, status: 200, text: async () => JSON.stringify({ data: [{ id: 'm' }] }) } as Response;
  }) as unknown as typeof fetch);
  assert.deepEqual(ok, { ok: true, models: [{ id: 'm', label: 'm' }] });
  assert.equal(seen?.url, 'https://a.example.com/v1/models');
  assert.equal(seen?.headers.Authorization, 'Bearer k');
  const denied = await fetchEndpointModels({ baseUrl: 'https://a.example.com/v1', apiKey: '' }, (async () => ({ ok: false, status: 401, text: async () => JSON.stringify({ error: { message: 'bad key' } }) })) as unknown as typeof fetch);
  assert.deepEqual(denied, { ok: false, error: 'HTTP 401: bad key' });
  const html = await fetchEndpointModels({ baseUrl: 'https://a.example.com', apiKey: '' }, (async () => ({ ok: true, status: 200, text: async () => '<html>' })) as unknown as typeof fetch);
  assert.equal(html.ok, false);
  const down = await fetchEndpointModels({ baseUrl: 'https://a.example.com', apiKey: '' }, (async () => { throw new Error('offline'); }) as unknown as typeof fetch);
  assert.deepEqual(down, { ok: false, error: 'offline' });
});

test('models added from a provider list join the registry for that provider only and can be removed', async () => {
  const { readProviderModels, saveProviderModels, removeProviderModel } = await import('./customEndpoints.ts');
  const storage = memoryStorage();
  try {
    saveProviderModels('deepseek', [{ id: 'deepseek-v9', label: 'DeepSeek V9' }, { id: 'deepseek-chat', label: 'dup of built-in' }], storage);
    saveProviderModels('not-a-provider', [{ id: 'x', label: 'x' }], storage);
    assert.ok(findModelCapability('deepseek/deepseek-v9', 'settings'));
    assert.equal(MODEL_CAPABILITY_RECORDS.filter((record) => record.key === 'deepseek:text:deepseek-chat').length, 1, 'a built-in model is not listed twice');
    assert.equal(findModelCapability('not-a-provider/x', 'settings'), undefined);
    assert.deepEqual(Object.keys(readProviderModels(storage)).sort(), ['deepseek', 'not-a-provider']);
    removeProviderModel('deepseek', 'deepseek-v9', storage);
    assert.equal(findModelCapability('deepseek/deepseek-v9', 'settings'), undefined);
    assert.ok(findModelCapability('deepseek/deepseek-chat', 'settings'), 'the built-in model stays');
  } finally {
    registerCustomEndpoints(memoryStorage());
  }
});

test('the readiness line of an endpoint model goes by the key of that endpoint, not by the keys of the built-in providers', () => {
  const storage = memoryStorage();
  const online = saveEndpoint({ label: 'Online', baseUrl: 'https://api.example.com/v1', models: [{ id: 'clip', label: 'Clip' }], media: 'video' }, storage);
  const local = saveEndpoint({ label: 'Home', baseUrl: 'http://127.0.0.1:8080/v1', models: [{ id: 'clip', label: 'Clip' }], media: 'video' }, storage);
  assert.ok(online.ok && local.ok);
  if (!online.ok || !local.ok) return;
  const modelOf = (id: string) => listEndpointChoices('video', storage).find((choice) => choice.endpoint.id === id)!.id;
  assert.deepEqual(apiReadiness(modelOf(online.endpoint.id), 'video', true, storage), { ready: false, detail: 'Add the key of this endpoint' });
  assert.deepEqual(apiReadiness(modelOf(local.endpoint.id), 'video', false, storage), { ready: true, detail: 'Local server, no key needed' });
  storage.setItem(customEndpointKeyStorage(online.endpoint.id), 'test-key');
  assert.deepEqual(apiReadiness(modelOf(online.endpoint.id), 'video', false, storage), { ready: true, detail: 'Endpoint key saved' });
  assert.deepEqual(apiReadiness('veo-fast', 'video', false, storage), { ready: false, detail: 'Connect API keys' });
  assert.deepEqual(apiReadiness('veo-fast', 'video', true, storage), { ready: true, detail: 'Keys connected' });
  deleteEndpoint(online.endpoint.id, storage);
  deleteEndpoint(local.endpoint.id, storage);
});

test('Anthropic is asked for its model list with its own headers and a page large enough for every model', () => {
  const call = modelListRequest({ baseUrl: 'https://api.anthropic.com/v1', apiKey: 'sk-ant-key' });
  assert.equal(call.url, 'https://api.anthropic.com/v1/models?limit=1000');
  assert.equal(call.headers['x-api-key'], 'sk-ant-key');
  assert.equal(call.headers['anthropic-version'], '2023-06-01');
  assert.equal('Authorization' in call.headers, false, 'no bearer header: Anthropic answers 400 anthropic-version without its own headers');
  assert.equal('x-api-key' in modelListRequest({ baseUrl: 'https://api.anthropic.com/v1', apiKey: '' }).headers, false, 'no empty key header');
});

test('every other host keeps the OpenAI-style request', () => {
  assert.deepEqual(modelListRequest({ baseUrl: 'https://api.deepseek.com/v1', apiKey: 'k' }), { url: 'https://api.deepseek.com/v1/models', headers: { Authorization: 'Bearer k' } });
  assert.deepEqual(modelListRequest({ baseUrl: 'https://api.openai.com/v1', apiKey: '' }), { url: 'https://api.openai.com/v1/models', headers: {} });
  assert.deepEqual(modelListRequest({ baseUrl: 'not a url', apiKey: 'k' }).headers, { Authorization: 'Bearer k' });
  // a look-alike host is not Anthropic
  assert.equal(modelListRequest({ baseUrl: 'https://api.anthropic.com.evil.example/v1', apiKey: 'k' }).headers.Authorization, 'Bearer k');
});

test('fetching the Anthropic list sends those headers and reads its answer shape', async () => {
  let seen: { url: string; headers: Record<string, string> } | null = null;
  const result = await fetchEndpointModels({ baseUrl: 'https://api.anthropic.com/v1', apiKey: 'sk-ant-key' }, (async (url: string, init: any) => {
    seen = { url, headers: init.headers };
    return { ok: true, status: 200, text: async () => JSON.stringify({ data: [{ type: 'model', id: 'claude-sonnet-5-5', display_name: 'Claude Sonnet 5.5' }, { type: 'model', id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5' }], has_more: false }) };
  }) as unknown as typeof fetch);
  assert.equal(result.ok, true);
  assert.deepEqual(result.ok && result.models.map((m) => m.id), ['claude-sonnet-5-5', 'claude-haiku-5-5']);
  assert.equal(seen?.headers['anthropic-version'], '2023-06-01');
  assert.equal(seen?.headers['x-api-key'], 'sk-ant-key');
});
