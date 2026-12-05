import test from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map<string, string>();
const localStorage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => { memory.set(key, value); },
  removeItem: (key: string) => { memory.delete(key); },
};
(globalThis as unknown as { window: unknown }).window = { localStorage };

const { saveEndpoint, CUSTOM_ENDPOINTS_STORAGE_KEY, customEndpointKeyStorage } = await import('../../services/customEndpoints.ts');
const { loadVoiceEndpoint, subscribeVoiceEndpoint } = await import('../../services/voiceEndpoint.ts');
await import('./endpointTools.ts');
const { createMcpHarness, createTestContext } = await import('../mcpHarness.ts');

const SECRET = 'sk-test-not-a-real-key-123456';
const HIDDEN = 'mapping-token-not-a-real-one-987';
const SERVER_SECRET = 'voice-server-test-key-555';

const setUp = () => {
  memory.clear();
  const local = saveEndpoint({ label: 'Home TTS', baseUrl: 'http://127.0.0.1:8880/v1', media: 'audio', models: [{ id: 'kokoro', label: 'Kokoro' }], voice: 'alloy' });
  const outside = saveEndpoint({
    label: 'Cloud voice', baseUrl: 'https://voice.example.com/v1', media: 'audio', format: 'json', apiKey: SECRET,
    mapping: { submitPath: 'speak', requestBody: `{"text":"{{prompt}}","token":"${HIDDEN}"}`, base64Field: 'audio' },
    // A key pasted into the wrong boxes by mistake.
    models: [{ id: SECRET, label: `Voice ${SECRET}` }],
  });
  saveEndpoint({ label: 'Pictures', baseUrl: 'https://img.example.com/v1', media: 'image', apiKey: 'img-test-key-000111', models: [{ id: 'img-1', label: 'Img' }] });
  assert.ok(local.ok && outside.ok);
  memory.set('voice_studio_server_key_v1', JSON.stringify({ origin: 'https://x.example.com', key: SERVER_SECRET }));
};

const connect = async () => createMcpHarness(createTestContext().ctx);

const assertNoSecret = (value: unknown) => {
  const text = JSON.stringify(value);
  for (const secret of [SECRET, HIDDEN, SERVER_SECRET, 'img-test-key-000111']) assert.equal(text.includes(secret), false, `answer holds ${secret.slice(0, 6)}…`);
};

test('endpoints_list shows the saved endpoints and never a key, a mapping or a sign-in in an address', async () => {
  setUp();
  // A hand-edited entry whose address carries a sign-in and a query.
  const stored = JSON.parse(memory.get(CUSTOM_ENDPOINTS_STORAGE_KEY)!);
  stored.push({ id: 'ep-old', label: `Old ${SERVER_SECRET}`, baseUrl: `https://user:${HIDDEN}@old.example.com/v1?key=${HIDDEN}#${HIDDEN}`, models: [] });
  memory.set(CUSTOM_ENDPOINTS_STORAGE_KEY, JSON.stringify(stored));
  const mcp = await connect();
  try {
    const result = await mcp.call('endpoints_list');
    assertNoSecret(result);
    const endpoints = result.endpoints as Array<Record<string, unknown>>;
    assert.deepEqual(endpoints.map((entry) => [entry.name, entry.kind, entry.hasKey]), [['Home TTS', 'voice', false], ['Cloud voice', 'voice', true], ['Pictures', 'image', true], ['Old [key]', 'text', false]]);
    assert.equal(endpoints[3].address, 'https://old.example.com/v1');
    assert.equal('mapping' in endpoints[1], false);
    assert.equal(result.selectedVoiceEndpointModel, null);
    const voices = await mcp.call('endpoints_list', { kind: 'voice' });
    assert.equal(voices.count, 2);
    const tool = mcp.list().find((entry) => entry.name === 'endpoints_list') as any;
    assert.doesNotMatch(tool.description, /changes the project/);
  } finally {
    mcp.dispose();
  }
});

test('voice_endpoint_select chooses a local endpoint, tells an open page, and clears again', async () => {
  setUp();
  const mcp = await connect();
  let told = 0;
  const stop = subscribeVoiceEndpoint(() => { told += 1; });
  try {
    const result = await mcp.call('voice_endpoint_select', { modelId: 'ep-home-tts/kokoro' });
    assert.equal(result.ok, true);
    assert.equal(result.selectedVoiceEndpointModel, 'ep-home-tts/kokoro');
    assert.equal(loadVoiceEndpoint(), 'ep-home-tts/kokoro');
    assert.equal(told, 1);
    const cleared = await mcp.call('voice_endpoint_select', { modelId: '' });
    assert.equal(cleared.selectedVoiceEndpointModel, null);
    assert.equal(cleared.previousVoiceEndpointModel, 'ep-home-tts/kokoro');
    assert.equal(loadVoiceEndpoint(), '');
  } finally {
    stop();
    mcp.dispose();
  }
});

test('an outside endpoint needs confirm, and neither the answer nor an error holds a key', async () => {
  setUp();
  const mcp = await connect();
  try {
    const outsideId = `ep-cloud-voice/${SECRET}`;
    const refused = await mcp.call('voice_endpoint_select', { modelId: outsideId });
    assert.equal(refused.ok, false);
    assert.match(String(refused.message), /voice\.example\.com.*confirm: true/);
    assertNoSecret(refused);
    assert.equal(loadVoiceEndpoint(), '');
    const done = await mcp.call('voice_endpoint_select', { modelId: outsideId, confirm: true });
    assert.equal(done.ok, true);
    assert.equal(done.onThisComputerOrNetwork, false);
    assertNoSecret(done);
    assert.equal(loadVoiceEndpoint(), outsideId);
    assert.ok(memory.get(customEndpointKeyStorage('ep-cloud-voice')), 'the key stays saved');
  } finally {
    mcp.dispose();
  }
});

test('an unknown model, or one that is not for voice, is refused and nothing changes', async () => {
  setUp();
  const mcp = await connect();
  try {
    for (const modelId of ['ep-pictures/img-1', 'nope']) {
      const result = await mcp.call('voice_endpoint_select', { modelId });
      assert.equal(result.ok, false);
      assert.match(String(result.message), /no saved voice endpoint model/);
      assertNoSecret(result);
    }
    assert.equal(loadVoiceEndpoint(), '');
  } finally {
    mcp.dispose();
  }
});
