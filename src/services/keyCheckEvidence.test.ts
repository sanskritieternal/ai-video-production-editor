import assert from 'node:assert/strict';
import test from 'node:test';
import { MODEL_CAPABILITY_RECORDS } from './modelCapabilityRegistry.ts';
import { checkApiKey } from './apiKeyCheck.ts';
import { MODEL_EVIDENCE_LIMIT, getModelEvidenceHistory, readModelEvidence, recordModelEvidence, summarizeModelEvidence } from './modelEvidence.ts';
import { FREE_KEY_CHECK_PROVIDERS, recordKeyCheckEvidence } from './keyCheckEvidence.ts';

const memoryStorage = () => {
  const data: Record<string, string> = {};
  return { data, getItem: (key: string) => data[key] ?? null, setItem: (key: string, value: string) => { data[key] = value; } };
};

const SECRET = 'sk-test-SECRET-1234';
const stub = (status: number, body: unknown = {}) => {
  const calls: { url: string; method: string }[] = [];
  const fn = async (url: string, init?: { method?: string }) => {
    calls.push({ url, method: init?.method || 'GET' });
    return { ok: status === 200, status, text: async () => JSON.stringify(body) };
  };
  return { fn, calls };
};

const modelsOf = (provider: string) => MODEL_CAPABILITY_RECORDS.filter((record) => record.provider === provider);

test('the free provider tests make only GET calls and no generation request', async () => {
  for (const [provider, body] of [['replicate', {}], ['xai', {}], ['elevenlabs', { subscription: { character_count: 1, character_limit: 100 } }]] as const) {
    const { fn, calls } = stub(200, body);
    const result = await checkApiKey(provider, SECRET, fn);
    assert.equal(result.status, 'works');
    assert.ok(calls.length >= 1 && calls.every((call) => call.method === 'GET'), provider);
  }
});

test('an accepted Replicate key records a free credentials check for every Replicate model, with no key in it', async () => {
  const storage = memoryStorage();
  const { fn } = stub(200);
  const result = await checkApiKey('replicate', SECRET, fn);
  const added = await recordKeyCheckEvidence('replicate', result, { storage });
  const models = modelsOf('replicate');
  assert.ok(models.length > 0);
  assert.equal(added, models.length);
  const store = readModelEvidence(storage);
  for (const record of models) {
    const [entry] = store.byKey[record.key];
    assert.equal(entry.kind, 'credentials-checked');
    assert.equal(entry.provider, 'replicate');
    assert.equal(entry.costUsd, 0);
    assert.equal(entry.outputType, 'none');
    assert.equal(entry.source, 'recorded');
    assert.match(summarizeModelEvidence(getModelEvidenceHistory(record, store)).label, /^Credentials checked \d{4}-\d{2}-\d{2}/);
  }
  assert.ok(!storage.data[Object.keys(storage.data)[0]].includes('SECRET'));
  assert.ok(!storage.data[Object.keys(storage.data)[0]].includes('1234'));
});

test('xAI and ElevenLabs keys cover only their own models', async () => {
  const storage = memoryStorage();
  assert.equal(await recordKeyCheckEvidence('xai', { status: 'works' }, { storage }), modelsOf('xai').length);
  assert.equal(await recordKeyCheckEvidence('elevenlabs', { status: 'works' }, { storage }), modelsOf('elevenlabs').length);
  assert.equal(Object.keys(readModelEvidence(storage).byKey).length, modelsOf('xai').length + modelsOf('elevenlabs').length);
});

test('a rejected, empty, unreachable or no-credit result records nothing', async () => {
  for (const status of ['rejected', 'empty', 'unreachable', 'no-credit', 'unsupported'] as const) {
    const storage = memoryStorage();
    assert.equal(await recordKeyCheckEvidence('replicate', { status }, { storage }), 0, status);
    assert.deepEqual(storage.data, {});
  }
});

test('Gemini records only when the free model list was accepted, whatever the credit request said', async () => {
  assert.equal(FREE_KEY_CHECK_PROVIDERS.gemini, 'gemini');
  // A result without the list flag (for example an old caller) records nothing.
  const none = memoryStorage();
  assert.equal(await recordKeyCheckEvidence('gemini', { status: 'works' }, { storage: none }), 0);
  assert.deepEqual(none.data, {});
  // The list is accepted but the paid request ran out of credit: the key is still accepted, so evidence is written.
  const storage = memoryStorage();
  const added = await recordKeyCheckEvidence('gemini', { status: 'no-credit', listAccepted: true }, { storage });
  assert.equal(added, modelsOf('gemini').length);
  assert.ok(added > 0);
  // The real test sets the flag on a listed key and leaves it off when the list itself is refused.
  const listed = stub(200);
  assert.equal((await checkApiKey('gemini', SECRET, listed.fn)).listAccepted, true);
  assert.ok(listed.calls.some((call) => call.method === 'POST'));
  const refused = stub(403);
  assert.equal((await checkApiKey('gemini', SECRET, refused.fn)).listAccepted, undefined);
});

test('testing again the same day does not add another entry or push a sample out of the ten kept', async () => {
  const storage = memoryStorage();
  const record = modelsOf('xai')[0];
  for (let i = 0; i < 4; i += 1) recordModelEvidence(record.key, { at: `2026-11-0${i + 1}T10:00:00Z`, kind: 'sample-succeeded', provider: 'xai', operation: 'text-to-image', outputType: 'image', costUsd: 0.04 }, storage);
  await recordKeyCheckEvidence('xai', { status: 'works' }, { storage });
  await recordKeyCheckEvidence('xai', { status: 'works' }, { storage });
  const list = readModelEvidence(storage).byKey[record.key];
  assert.equal(list.filter((entry) => entry.kind === 'credentials-checked').length, 1);
  assert.equal(list.filter((entry) => entry.kind === 'sample-succeeded').length, 4);
  assert.ok(list.length <= MODEL_EVIDENCE_LIMIT);
});
