import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ELEVEN_SETTINGS, applyExpression, fetchVoiceSettings, hasExpression, parseVoiceSettings, resetVoiceSettingsMemory, voiceSettingsFor,
} from './elevenLabsSettings.ts';

const stored = { stability: 0.4, similarity_boost: 0.9, style: 0.1, speed: 1.1, use_speaker_boost: false };

test('stored settings are read as they are, with defaults for what is missing and a range for what is wild', () => {
  assert.deepEqual(parseVoiceSettings(stored), stored);
  assert.deepEqual(parseVoiceSettings({}), DEFAULT_ELEVEN_SETTINGS);
  assert.deepEqual(parseVoiceSettings(null), DEFAULT_ELEVEN_SETTINGS);
  assert.deepEqual(parseVoiceSettings({ stability: null, style: 'x', speed: Number.NaN, use_speaker_boost: null }), DEFAULT_ELEVEN_SETTINGS);
  assert.deepEqual(parseVoiceSettings({ stability: 3, similarity_boost: -1, style: 9, speed: 5 }), { ...DEFAULT_ELEVEN_SETTINGS, stability: 1, similarity_boost: 0, style: 1, speed: 1.2 });
  assert.equal(parseVoiceSettings({ speed: 0.1 }).speed, 0.7);
});

test('a change is added to the stored settings, and everything stays in range', () => {
  assert.deepEqual(applyExpression(stored, { rate: 10, stability: -0.2, style: 0.3 }), { stability: 0.2, similarity_boost: 0.9, style: 0.4, speed: 1.2, use_speaker_boost: false });
  assert.deepEqual(applyExpression(DEFAULT_ELEVEN_SETTINGS, { rate: -20, stability: 0.15, style: 0 }), { ...DEFAULT_ELEVEN_SETTINGS, speed: 0.8, stability: 0.65 });
  assert.equal(applyExpression(DEFAULT_ELEVEN_SETTINGS, { rate: -30, stability: -1, style: 1 }).stability, 0);
  assert.equal(applyExpression(DEFAULT_ELEVEN_SETTINGS, { rate: -30, stability: -1, style: 1 }).style, 1);
  assert.equal(applyExpression({ ...stored, speed: 1.15 }, { rate: 20, stability: 0, style: 0 }).speed, 1.2, 'speed stops at 1.2');
  assert.equal(applyExpression({ ...stored, speed: 0.75 }, { rate: -30, stability: 0, style: 0 }).speed, 0.7, 'and at 0.7');
  assert.equal(applyExpression(stored, { rate: 0, stability: 0, style: 0.5 }).similarity_boost, 0.9, 'similarity is never changed');
  assert.deepEqual([hasExpression(undefined), hasExpression({ rate: 0, stability: 0, style: 0 }), hasExpression({ rate: 0, stability: 0, style: 0.1 })], [false, false, true]);
});

test('the stored settings are read from GET /voices/{id}/settings, once, and never fail', async () => {
  resetVoiceSettingsMemory();
  const seen: Array<{ url: string; headers: unknown; method: unknown }> = [];
  const fetchImpl = (async (url: string, init: RequestInit) => { seen.push({ url, headers: init.headers, method: init.method }); return new Response(JSON.stringify(stored), { status: 200 }); }) as unknown as typeof fetch;
  const first = await fetchVoiceSettings('voice 1', { apiKey: 'k', fetchImpl });
  assert.deepEqual(first, { settings: stored, stored: true });
  assert.deepEqual(seen[0], { url: 'https://api.elevenlabs.io/v1/voices/voice%201/settings', headers: { 'xi-api-key': 'k' }, method: 'GET' });
  const refused = await fetchVoiceSettings('v', { apiKey: 'k', fetchImpl: (async () => new Response('', { status: 401 })) as unknown as typeof fetch });
  assert.deepEqual(refused, { settings: DEFAULT_ELEVEN_SETTINGS, stored: false });
  const unreachable = await fetchVoiceSettings('v', { apiKey: 'k', fetchImpl: (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch });
  assert.equal(unreachable.stored, false);
  const garbage = await fetchVoiceSettings('v', { apiKey: 'k', fetchImpl: (async () => new Response('not json', { status: 200 })) as unknown as typeof fetch });
  assert.equal(garbage.stored, false);
  assert.deepEqual(await fetchVoiceSettings('v', { apiKey: '' }), { settings: DEFAULT_ELEVEN_SETTINGS, stored: false }, 'no key: the defaults, no request');
  assert.deepEqual(await fetchVoiceSettings('', { apiKey: 'k', fetchImpl }), { settings: DEFAULT_ELEVEN_SETTINGS, stored: false });
});

test('the settings to send are the stored ones with the change added, and nothing when no change is asked', async () => {
  resetVoiceSettingsMemory();
  let requests = 0;
  const fetchImpl = (async () => { requests += 1; return new Response(JSON.stringify(stored), { status: 200 }); }) as unknown as typeof fetch;
  assert.equal(await voiceSettingsFor('v', undefined, { apiKey: 'k', fetchImpl }), undefined);
  assert.equal(await voiceSettingsFor('v', { rate: 0, stability: 0, style: 0 }, { apiKey: 'k', fetchImpl }), undefined);
  assert.equal(requests, 0, 'a plain line asks ElevenLabs nothing extra');
  assert.deepEqual(await voiceSettingsFor('v', { rate: -10, stability: 0.15, style: 0 }, { apiKey: 'k', fetchImpl }), { stability: 0.55, similarity_boost: 0.9, style: 0.1, speed: 0.99, use_speaker_boost: false });
  assert.equal(requests, 1);
  // the defaults are used (and the change still applies) when the stored settings cannot be read
  const noRead = await voiceSettingsFor('v', { rate: 0, stability: -0.2, style: 0.3 }, { apiKey: 'k', fetchImpl: (async () => new Response('', { status: 500 })) as unknown as typeof fetch });
  assert.deepEqual(noRead, { ...DEFAULT_ELEVEN_SETTINGS, stability: 0.3, style: 0.3 });
});
