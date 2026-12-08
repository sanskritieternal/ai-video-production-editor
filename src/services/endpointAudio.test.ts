import test from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); },
  },
};

const { saveEndpoint, listEndpointChoices, findEndpointChoice, endpointTakesAudio, readEndpoints } = await import('./customEndpoints.ts');
const { findModelCapability } = await import('./modelCapabilityRegistry.ts');
const pages = await import('./endpointPages.ts');
const { runEndpointMedia } = await import('./endpointRunner.ts');

const AVATAR_BODY = '{"image":"{{imageBase64}}","audio":"{{audioBase64}}","audio_type":"{{audioMimeType}}","prompt":"{{prompt}}"}';
assert.ok(saveEndpoint({ label: 'Talker', baseUrl: 'http://127.0.0.1:9100', models: [{ id: 'talk', label: 'Talk' }], media: 'video', format: 'json', mapping: { submitPath: 'avatar', requestBody: AVATAR_BODY, resultUrlField: 'url' } }).ok);
assert.ok(saveEndpoint({ label: 'Plain', baseUrl: 'http://127.0.0.1:9100', models: [{ id: 'p', label: 'P' }], media: 'video', format: 'json', mapping: { submitPath: 'g', requestBody: '{"p":"{{prompt}}","i":"{{imageBase64}}"}', resultUrlField: 'url' } }).ok);

const talker = () => readEndpoints().find((endpoint) => endpoint.label === 'Talker')!;
const plain = () => readEndpoints().find((endpoint) => endpoint.label === 'Plain')!;

test('a video endpoint with {{audioBase64}} in its request is an avatar endpoint', () => {
  assert.equal(endpointTakesAudio(talker()), true);
  assert.equal(endpointTakesAudio(plain()), false);
});

test('avatar endpoints appear on the Avatar page only, not in the other video pickers', () => {
  assert.deepEqual(listEndpointChoices('video').map((choice) => choice.id), ['ep-plain/p']);
  assert.deepEqual(pages.endpointOptions('video').map((option) => option.id), ['ep-plain/p']);
  assert.deepEqual(pages.avatarEndpointOptions().map((option) => option.id), ['ep-talker/talk']);
  assert.ok(findEndpointChoice('ep-talker/talk', 'video'), 'generateWithEndpoint still finds it');
  assert.equal(findModelCapability('ep-talker/talk', 'avatar-workspace')?.inputs.audio, 'required');
  assert.equal(findModelCapability('ep-talker/talk', 'video-workspace'), undefined);
  assert.equal(findModelCapability('ep-talker/talk', 'nodes'), undefined);
  assert.ok(findModelCapability('ep-plain/p', 'video-workspace'));
});

test('the picture and the voice track go into the request; a missing track or a surplus one is refused before anything is sent', async () => {
  const calls: Array<{ url: string; body?: any }> = [];
  const http = async (url: string, init: { body?: unknown } = {}) => { calls.push({ url, body: init.body }); return { ok: true, status: 200, text: JSON.stringify({ url: 'http://127.0.0.1:9100/out.mp4' }) }; };
  await assert.rejects(runEndpointMedia(talker(), { prompt: 'talk', model: 'talk', imageBase64: 'AAAA', imageMimeType: 'image/png' }, { http }), /needs a voice track/);
  await assert.rejects(runEndpointMedia(plain(), { prompt: 'x', model: 'p', audioBase64: 'QQ==', audioMimeType: 'audio/mpeg' }, { http }), /does not take audio/);
  assert.equal(calls.length, 0);
  await runEndpointMedia(talker(), { prompt: 'talk', model: 'talk', imageBase64: 'AAAA', imageMimeType: 'image/png', audioBase64: 'QQ==', audioMimeType: 'audio/mpeg' }, { http }).catch(() => undefined);
  assert.equal(calls[0].url, 'http://127.0.0.1:9100/avatar');
  assert.deepEqual(calls[0].body, { image: 'AAAA', audio: 'QQ==', audio_type: 'audio/mpeg', prompt: 'talk' });
});
