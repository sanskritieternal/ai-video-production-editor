import test from 'node:test';
import assert from 'node:assert/strict';

import { checkApiKey, createKeyCheckTickets, keyCheckProviderForRow, keyTail } from './apiKeyCheck.ts';

type Reply = { status: number; body?: unknown };
const KEY = 'AQ.test-key-1234567890-ABCDEFGH-L8w';

/** A fetch that answers by address and remembers what it was asked. */
const fakeFetch = (replies: Record<string, Reply | Error>) => {
  const calls: Array<{ url: string; method?: string; headers?: Record<string, string> }> = [];
  const fetchFn = async (url: string, init?: { method?: string; headers?: Record<string, string> }) => {
    calls.push({ url, method: init?.method, headers: init?.headers });
    const hit = Object.keys(replies).find((address) => url.startsWith(address));
    if (!hit) throw new Error(`unexpected address ${url}`);
    const reply = replies[hit];
    if (reply instanceof Error) throw reply;
    const text = typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body ?? {});
    return { ok: reply.status >= 200 && reply.status < 300, status: reply.status, text: async () => text };
  };
  return { fetchFn, calls };
};

test('rows map to a tested provider; fal.ai and the rest have no test', () => {
  assert.equal(keyCheckProviderForRow('google'), 'gemini');
  assert.equal(keyCheckProviderForRow('replicate'), 'replicate');
  assert.equal(keyCheckProviderForRow('elevenlabs'), 'elevenlabs');
  assert.equal(keyCheckProviderForRow('xai'), 'xai');
  assert.equal(keyCheckProviderForRow('fal'), null);
  assert.equal(keyCheckProviderForRow('runway'), null);
});

test('the tail is the last four characters of the trimmed key', () => {
  assert.equal(keyTail('  abcdefgh1L8w \n'), '1L8w');
  assert.equal(keyTail(''), '');
});

test('an empty key is not sent anywhere', async () => {
  const { fetchFn, calls } = fakeFetch({});
  const result = await checkApiKey('gemini', '   ', fetchFn);
  assert.equal(result.status, 'empty');
  assert.equal(calls.length, 0);
});

test('Gemini: accepted with credit', async () => {
  const { fetchFn, calls } = fakeFetch({
    'https://generativelanguage.googleapis.com/v1beta/models?': { status: 200, body: { models: [] } },
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent': { status: 200, body: { candidates: [] } },
  });
  const result = await checkApiKey('gemini', KEY, fetchFn);
  assert.equal(result.status, 'works');
  assert.equal(result.tail, KEY.slice(-4));
  assert.equal(calls[0].headers?.['x-goog-api-key'], KEY);
});

test('Gemini: a valid key with an empty prepaid balance is reported as no credit and names the key tail', async () => {
  const { fetchFn } = fakeFetch({
    'https://generativelanguage.googleapis.com/v1beta/models?': { status: 200, body: { models: [] } },
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent': { status: 402, body: { error: { code: 402, message: 'Your prepayment credits are depleted.' } } },
  });
  const result = await checkApiKey('gemini', KEY, fetchFn);
  assert.equal(result.status, 'no-credit');
  assert.equal(result.tail, '-L8w'.slice(-4));
  assert.match(result.message, /Google Gemini key ending …-L8w/);
  assert.match(result.message, /prepaid balance is empty/);
  assert.match(result.message, /prepayment credits are depleted/);
});

test('Gemini: a key Google refuses is rejected and the credit request is not made', async () => {
  const { fetchFn, calls } = fakeFetch({
    'https://generativelanguage.googleapis.com/v1beta/models?': { status: 400, body: { error: { message: 'API key not valid. Please pass a valid API key.' } } },
  });
  const result = await checkApiKey('gemini', KEY, fetchFn);
  assert.equal(result.status, 'rejected');
  assert.equal(calls.length, 1);
  assert.match(result.message, /API key not valid/);
});

test('the key itself never appears in a result, even when the provider echoes it', async () => {
  const { fetchFn } = fakeFetch({
    'https://api.replicate.com/v1/account': { status: 401, body: { detail: `Invalid token ${KEY}` } },
  });
  const result = await checkApiKey('replicate', KEY, fetchFn);
  assert.equal(result.status, 'rejected');
  assert.equal(result.message.includes(KEY), false);
  assert.match(result.message, /\[key\]/);
});

test('Replicate: accepted', async () => {
  const { fetchFn, calls } = fakeFetch({ 'https://api.replicate.com/v1/account': { status: 200, body: { username: 'x' } } });
  const result = await checkApiKey('replicate', KEY, fetchFn);
  assert.equal(result.status, 'works');
  assert.equal(calls[0].headers?.Authorization, `Bearer ${KEY}`);
});

test('ElevenLabs: shows the characters left, and no credit when they are used up', async () => {
  const left = await checkApiKey('elevenlabs', KEY, fakeFetch({ 'https://api.elevenlabs.io/v1/user': { status: 200, body: { subscription: { character_count: 100, character_limit: 10000 } } } }).fetchFn);
  assert.equal(left.status, 'works');
  assert.match(left.message, /9900 characters left/);
  const used = await checkApiKey('elevenlabs', KEY, fakeFetch({ 'https://api.elevenlabs.io/v1/user': { status: 200, body: { subscription: { character_count: 10000, character_limit: 10000 } } } }).fetchFn);
  assert.equal(used.status, 'no-credit');
});

test('ElevenLabs: a key limited to some permissions is still accepted through the models list', async () => {
  const { fetchFn, calls } = fakeFetch({
    'https://api.elevenlabs.io/v1/user': { status: 401, body: { detail: { status: 'missing_permissions', message: 'needs user_read' } } },
    'https://api.elevenlabs.io/v1/models': { status: 200, body: [] },
  });
  const result = await checkApiKey('elevenlabs', KEY, fetchFn);
  assert.equal(result.status, 'works');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].headers?.['xi-api-key'], KEY);
});

test('ElevenLabs: a real 401 is rejected', async () => {
  const result = await checkApiKey('elevenlabs', KEY, fakeFetch({ 'https://api.elevenlabs.io/v1/user': { status: 401, body: { detail: { status: 'invalid_api_key', message: 'Invalid API key' } } } }).fetchFn);
  assert.equal(result.status, 'rejected');
  assert.match(result.message, /Invalid API key/);
});

test('xAI: accepted, blocked and refused', async () => {
  const ok = await checkApiKey('xai', KEY, fakeFetch({ 'https://api.x.ai/v1/api-key': { status: 200, body: { api_key_blocked: false } } }).fetchFn);
  assert.equal(ok.status, 'works');
  const blocked = await checkApiKey('xai', KEY, fakeFetch({ 'https://api.x.ai/v1/api-key': { status: 200, body: { api_key_blocked: true } } }).fetchFn);
  assert.equal(blocked.status, 'rejected');
  const refused = await checkApiKey('xai', KEY, fakeFetch({ 'https://api.x.ai/v1/api-key': { status: 401, body: { error: 'Incorrect API key' } } }).fetchFn);
  assert.equal(refused.status, 'rejected');
});

test('a network failure is reported as unreachable, not as a bad key', async () => {
  const { fetchFn } = fakeFetch({ 'https://api.replicate.com/v1/account': new TypeError('Failed to fetch') });
  const result = await checkApiKey('replicate', KEY, fetchFn);
  assert.equal(result.status, 'unreachable');
  assert.match(result.message, /not tested/);
});

test('a server error is reported as unreachable', async () => {
  const result = await checkApiKey('xai', KEY, fakeFetch({ 'https://api.x.ai/v1/api-key': { status: 503 } }).fetchFn);
  assert.equal(result.status, 'unreachable');
});

test('an answer about a key that was edited or tested again is no longer wanted', () => {
  const tickets = createKeyCheckTickets();
  const first = tickets.begin('google');
  const other = tickets.begin('xai');
  assert.equal(first(), true);
  tickets.cancel('google');
  assert.equal(first(), false);
  const second = tickets.begin('google');
  const third = tickets.begin('google');
  assert.equal(second(), false);
  assert.equal(third(), true);
  assert.equal(other(), true);
});
