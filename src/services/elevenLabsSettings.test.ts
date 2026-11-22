import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ELEVEN_SETTINGS, applyExpression, applyTuning, describeTuning, fetchVoiceSettings, hasExpression, hasTuning, parseVoiceSettings, resetVoiceSettingsMemory, sanitizeTuning, tuningKey, voiceSettingsFor,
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

test('what the user set is kept to its ranges, and only the fields that were set stay', () => {
  assert.deepEqual(sanitizeTuning({ stability: 0.3, speed: 0.9, use_speaker_boost: false }), { stability: 0.3, speed: 0.9, use_speaker_boost: false });
  assert.deepEqual(sanitizeTuning({ stability: 4, similarity_boost: -1, style: 0.456, speed: 9 }), { stability: 1, similarity_boost: 0, style: 0.46, speed: 1.2 });
  assert.equal(sanitizeTuning({ speed: 0.1 })?.speed, 0.7);
  assert.deepEqual(sanitizeTuning({ stability: 'high', style: NaN, speed: Infinity, use_speaker_boost: 'yes', other: 1 }), undefined, 'nothing usable is nothing');
  for (const nothing of [undefined, null, 5, 'x', [], {}, { stability: undefined }]) assert.equal(sanitizeTuning(nothing), undefined);
  assert.equal(hasTuning({ style: 0 }), true, 'a style of 0 is a choice');
  assert.equal(hasTuning({}), false);
});

test('the tuning replaces the voice\'s own values, and says so in words and in a key', () => {
  assert.deepEqual(applyTuning(stored, { stability: 0.2, speed: 1 }), { stability: 0.2, similarity_boost: 0.9, style: 0.1, speed: 1, use_speaker_boost: false });
  assert.deepEqual(applyTuning(stored, undefined), stored);
  assert.deepEqual(applyTuning(stored, { speed: 99 }), { ...stored, speed: 1.2 });
  assert.equal(describeTuning({ speed: 0.9, stability: 0.3, use_speaker_boost: false }), 'speed 0.9, stability 0.3, speaker boost off');
  assert.equal(describeTuning({ similarity_boost: 0.8, style: 0, use_speaker_boost: true }), 'similarity 0.8, style 0, speaker boost on');
  assert.equal(describeTuning({}), '');
  assert.equal(tuningKey({ style: 0.4, stability: 0.3 }), 'stability=0.3,style=0.4', 'the same tuning is the same key whatever the order');
  assert.equal(tuningKey({ stability: 0.3, style: 0.4 }), tuningKey({ style: 0.4, stability: 0.3 }));
  assert.equal(tuningKey(undefined), '');
  assert.notEqual(tuningKey({ stability: 0.3 }), tuningKey({ stability: 0.35 }));
});

test('the settings sent are the stored ones with the tuning over them and the line\'s mood added on top', async () => {
  resetVoiceSettingsMemory();
  let requests = 0;
  const fetchImpl = (async () => { requests += 1; return new Response(JSON.stringify(stored), { status: 200 }); }) as unknown as typeof fetch;
  // Tuning alone.
  assert.deepEqual(await voiceSettingsFor('v', undefined, { apiKey: 'k', fetchImpl, tuning: { stability: 0.3, style: 0.4 } }), { stability: 0.3, similarity_boost: 0.9, style: 0.4, speed: 1.1, use_speaker_boost: false });
  // Tuning and a mood: the mood moves the tuned values, not the stored ones.
  assert.deepEqual(
    await voiceSettingsFor('v', { rate: 10, stability: -0.2, style: 0.3 }, { apiKey: 'k', fetchImpl, tuning: { stability: 0.3, style: 0.4, speed: 1 } }),
    { stability: 0.1, similarity_boost: 0.9, style: 0.7, speed: 1.1, use_speaker_boost: false },
  );
  // A mood alone is what it was; nothing at all asks ElevenLabs nothing.
  assert.deepEqual(await voiceSettingsFor('v', { rate: -10, stability: 0.15, style: 0 }, { apiKey: 'k', fetchImpl }), { stability: 0.55, similarity_boost: 0.9, style: 0.1, speed: 0.99, use_speaker_boost: false });
  const before = requests;
  assert.equal(await voiceSettingsFor('v', undefined, { apiKey: 'k', fetchImpl }), undefined);
  assert.equal(await voiceSettingsFor('v', undefined, { apiKey: 'k', fetchImpl, tuning: {} }), undefined);
  assert.equal(await voiceSettingsFor('v', undefined, { apiKey: 'k', fetchImpl, tuning: { stability: 'x' } as never }), undefined);
  assert.equal(requests, before);
  // When the stored settings cannot be read, the defaults are what the tuning goes over.
  const noRead = await voiceSettingsFor('w', undefined, { apiKey: 'k', fetchImpl: (async () => new Response('', { status: 500 })) as unknown as typeof fetch, tuning: { speed: 0.8 } });
  assert.deepEqual(noRead, { ...DEFAULT_ELEVEN_SETTINGS, speed: 0.8 });
});

test('the tuning of each voice is kept clean, and put in or taken out by voice', async () => {
  const { sanitizeVoiceTunings, withVoiceTuning } = await import('./elevenLabsSettings.ts');
  assert.deepEqual(sanitizeVoiceTunings({ a: { stability: 0.3 }, b: { stability: 'x' }, '  c ': { style: 4 }, '': { speed: 1 }, d: null }), { a: { stability: 0.3 }, c: { style: 1 } });
  for (const nothing of [undefined, null, 4, 'x', [], {}, { a: {} }]) assert.equal(sanitizeVoiceTunings(nothing), undefined);
  assert.deepEqual(withVoiceTuning(undefined, 'a', { speed: 0.9 }), { a: { speed: 0.9 } });
  assert.deepEqual(withVoiceTuning({ a: { speed: 0.9 } }, ' b ', { style: 0.2 }), { a: { speed: 0.9 }, b: { style: 0.2 } });
  assert.deepEqual(withVoiceTuning({ a: { speed: 0.9 }, b: { style: 0.2 } }, 'a', undefined), { b: { style: 0.2 } }, 'a voice with nothing set is taken out');
  assert.equal(withVoiceTuning({ a: { speed: 0.9 } }, 'a', {}), undefined, 'and an empty map is no map');
  assert.deepEqual(withVoiceTuning({ a: { speed: 0.9 } }, '', { style: 1 }), { a: { speed: 0.9 } }, 'no voice, no change');
  const many = Object.fromEntries(Array.from({ length: 80 }, (_, i) => ['v' + i, { speed: 0.9 }]));
  assert.equal(Object.keys(sanitizeVoiceTunings(many) || {}).length, 40, 'at most 40 voices are kept');
});

test('a line gets the tuning of every voice with its own voice\'s tuning over it', async () => {
  const { effectiveTuning, tuningKey } = await import('./elevenLabsSettings.ts');
  const settings = { voice: 'a', elevenSettings: { stability: 0.5, speed: 0.9 }, elevenVoiceSettings: { a: { stability: 0.2 }, b: { style: 0.7 } } };
  assert.deepEqual(effectiveTuning(settings), { stability: 0.2, speed: 0.9 }, 'the voice\'s own field wins, the shared one stays for the rest');
  assert.deepEqual(effectiveTuning({ ...settings, voice: 'b' }), { stability: 0.5, speed: 0.9, style: 0.7 });
  assert.deepEqual(effectiveTuning({ ...settings, voice: 'c' }), { stability: 0.5, speed: 0.9 }, 'a voice with nothing of its own gets the shared set');
  assert.deepEqual(effectiveTuning({ voice: 'a', elevenVoiceSettings: { a: { style: 0.1 } } }), { style: 0.1 });
  assert.equal(effectiveTuning({ voice: 'a' }), undefined);
  assert.equal(effectiveTuning(undefined), undefined);
  assert.equal(effectiveTuning({ voice: ' a ', elevenVoiceSettings: { a: { style: 0.1 } } })?.style, 0.1, 'a voice id with spaces round it is the same voice');
  assert.equal(tuningKey(effectiveTuning(settings)), 'speed=0.9,stability=0.2');
});
