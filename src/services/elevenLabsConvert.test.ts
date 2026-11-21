import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ConvertError, DEFAULT_CONVERSION_MODEL, buildConvertRequest, chooseConversionModel, conversionLanguageWarning, conversionModels,
  convertWithElevenLabs, explainConvertFailure, fetchConversionModels, resetConversionModels,
} from './elevenLabsConvert.ts';

const audio = new Uint8Array([1, 2, 3, 4]);

test('the request is a multipart upload to the voice changer, with the key in the header only', async () => {
  const request = buildConvertRequest({ voiceId: 'abc 123', audio, mimeType: 'audio/wav', fileName: 'line.wav', removeBackgroundNoise: true, seed: 7 }, ' sk-test ');
  assert.equal(request.url, 'https://api.elevenlabs.io/v1/voice-changer/abc%20123?output_format=mp3_44100_128');
  assert.deepEqual(request.headers, { 'xi-api-key': 'sk-test' });
  assert.equal(request.form.get('model_id'), DEFAULT_CONVERSION_MODEL);
  assert.equal(request.form.get('remove_background_noise'), 'true');
  assert.equal(request.form.get('seed'), '7');
  const file = request.form.get('audio') as File;
  assert.equal(file.name, 'line.wav');
  assert.equal(file.type, 'audio/wav');
  assert.equal(file.size, 4);
  assert.ok(!request.url.includes('sk-test'));
  const plain = buildConvertRequest({ voiceId: 'v', audio, modelId: 'eleven_multilingual_sts_v2' }, 'k', 'https://example.test/v1/');
  assert.equal(plain.url, 'https://example.test/v1/voice-changer/v?output_format=mp3_44100_128');
  assert.equal(plain.form.get('model_id'), 'eleven_multilingual_sts_v2');
  assert.equal(plain.form.get('remove_background_noise'), null);
  assert.equal(plain.form.get('seed'), null);
  assert.equal((plain.form.get('audio') as File).name, 'recording.mp3');
});

test('bad input is refused with a sentence', () => {
  const refused = (input: Parameters<typeof buildConvertRequest>[0], key: string, code: string) => {
    assert.throws(() => buildConvertRequest(input, key), (error: unknown) => error instanceof ConvertError && error.code === code);
  };
  refused({ voiceId: ' ', audio }, 'k', 'BAD_INPUT');
  refused({ voiceId: 'v', audio: new Uint8Array() }, 'k', 'BAD_INPUT');
  refused({ voiceId: 'v', audio }, '  ', 'NO_KEY');
});

test('only models that can change a voice are listed, with their languages', () => {
  const models = conversionModels([
    { model_id: 'eleven_multilingual_v2', name: 'Multilingual v2', can_do_voice_conversion: false, languages: [{ language_id: 'en' }] },
    { model_id: 'eleven_english_sts_v2', name: 'English v2', can_do_voice_conversion: true, languages: [{ language_id: 'en', name: 'English' }] },
    { model_id: 'eleven_multilingual_sts_v2', name: 'Multilingual STS', can_do_voice_conversion: true, languages: [{ language_id: 'EN' }, { language_id: 'hi' }, { language_id: 'pt-BR' }, { language_id: 'hi' }] },
    { model_id: 'alpha_sts', can_do_voice_conversion: true, requires_alpha_access: true, languages: [] },
    { name: 'no id', can_do_voice_conversion: true },
    null,
  ]);
  assert.deepEqual(models, [
    { id: 'eleven_english_sts_v2', name: 'English v2', languages: ['en'] },
    { id: 'eleven_multilingual_sts_v2', name: 'Multilingual STS', languages: ['en', 'hi', 'pt'] },
  ]);
  assert.deepEqual(conversionModels({ not: 'a list' }), []);
});

test('the model lists the language of the recording, else the widest one, else ElevenLabs\' default', () => {
  const english = { id: 'eleven_english_sts_v2', name: 'English', languages: ['en'] };
  const wide = { id: 'eleven_multilingual_sts_v2', name: 'Multilingual', languages: ['en', 'hi', 'fr'] };
  const narrow = { id: 'hindi_only', name: 'Hindi only', languages: ['hi'] };
  assert.equal(chooseConversionModel([english, wide], 'hi').id, 'eleven_multilingual_sts_v2');
  assert.equal(chooseConversionModel([english, wide], 'hi-IN').id, 'eleven_multilingual_sts_v2');
  assert.equal(chooseConversionModel([english, narrow, wide], 'hi').id, 'eleven_multilingual_sts_v2', 'the widest of those that list it');
  assert.equal(chooseConversionModel([english, wide], 'gu').id, 'eleven_multilingual_sts_v2', 'none lists it: the widest');
  assert.equal(chooseConversionModel([english, wide]).id, 'eleven_multilingual_sts_v2');
  const none = chooseConversionModel([], 'hi');
  assert.deepEqual([none.id, none.listed], [DEFAULT_CONVERSION_MODEL, false]);
  assert.equal(chooseConversionModel([english], 'en').listed, true);
});

test('a warning when the model does not list the language, or the list could not be read', () => {
  const wide = { id: 'm', name: 'Multilingual', languages: ['en', 'hi'] };
  assert.equal(conversionLanguageWarning({ ...wide, listed: true }, 'hi'), '');
  assert.equal(conversionLanguageWarning({ ...wide, listed: true }, undefined), '');
  assert.equal(conversionLanguageWarning({ id: 'm', name: 'No list', languages: [], listed: true }, 'gu'), '');
  assert.match(conversionLanguageWarning({ ...wide, listed: true }, 'gu'), /"Multilingual" does not list the language "gu" \(it lists 2\)/);
  assert.match(conversionLanguageWarning({ id: DEFAULT_CONVERSION_MODEL, name: DEFAULT_CONVERSION_MODEL, languages: [], listed: false }, 'hi'), /model list could not be read/);
  assert.equal(conversionLanguageWarning({ id: DEFAULT_CONVERSION_MODEL, name: 'x', languages: [], listed: false }, ''), '');
});

test('failures say what to do', () => {
  assert.match(explainConvertFailure(401, ''), /refused the key.*Settings/);
  assert.match(explainConvertFailure(402, ''), /plan or credits/);
  assert.match(explainConvertFailure(400, JSON.stringify({ detail: { status: 'can_not_use_voice_changer', message: 'Upgrade your plan.' } })), /plan or credits.*Upgrade your plan/);
  assert.match(explainConvertFailure(403, ''), /lack access/);
  assert.match(explainConvertFailure(404, JSON.stringify({ detail: { message: 'Voice not found' } })), /does not know this voice.*Voice not found/);
  assert.match(explainConvertFailure(422, JSON.stringify({ detail: [{ msg: 'audio missing' }] })), /could not change this recording.*audio missing/);
  assert.match(explainConvertFailure(413, ''), /too large/);
  assert.match(explainConvertFailure(429, ''), /rate-limiting/);
  assert.match(explainConvertFailure(503, ''), /had a problem/);
  assert.match(explainConvertFailure(418, ''), /HTTP 418/);
});

test('a conversion sends the form and returns the audio', async () => {
  let seen: { url: string; init: RequestInit } | null = null;
  const fetchImpl = (async (url: string, init: RequestInit) => {
    seen = { url, init };
    return new Response(new Uint8Array([9, 8, 7]), { status: 200, headers: { 'Content-Type': 'audio/mpeg; charset=binary' } });
  }) as unknown as typeof fetch;
  const result = await convertWithElevenLabs({ voiceId: 'v1', audio }, { apiKey: 'k', fetchImpl });
  assert.deepEqual([...result.bytes], [9, 8, 7]);
  assert.equal(result.mimeType, 'audio/mpeg');
  assert.equal(seen!.url, 'https://api.elevenlabs.io/v1/voice-changer/v1?output_format=mp3_44100_128');
  assert.equal(seen!.init.method, 'POST');
  assert.ok(seen!.init.body instanceof FormData);
});

test('a refused, empty, unreachable or slow conversion is a ConvertError with a sentence', async () => {
  const fail = async (fetchImpl: typeof fetch, pattern: RegExp, extra: { timeoutMs?: number } = {}) => {
    await assert.rejects(() => convertWithElevenLabs({ voiceId: 'v', audio }, { apiKey: 'k', fetchImpl, ...extra }), (error: unknown) => error instanceof ConvertError && pattern.test(error.message));
  };
  await fail((async () => new Response('{"detail":{"message":"Voice not found"}}', { status: 404 })) as unknown as typeof fetch, /does not know this voice.*Voice not found/);
  await fail((async () => new Response(new Uint8Array(), { status: 200 })) as unknown as typeof fetch, /without audio/);
  await fail((async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch, /Could not reach ElevenLabs \(fetch failed\)/);
  await fail(((_url: string, init: RequestInit) => new Promise((_resolve, reject) => { init.signal!.addEventListener('abort', () => reject(new Error('aborted'))); })) as unknown as typeof fetch, /did not answer within 0 seconds|did not answer within \d+ seconds/, { timeoutMs: 20 });
  await assert.rejects(() => convertWithElevenLabs({ voiceId: 'v', audio }, { apiKey: '' }), /Add your ElevenLabs key/);
});

test('the models of the account are read from GET /models', async () => {
  resetConversionModels();
  let seen: { url: string; headers: unknown } | null = null;
  const fetchImpl = (async (url: string, init: RequestInit) => {
    seen = { url, headers: init.headers };
    return new Response(JSON.stringify([{ model_id: 'eleven_multilingual_sts_v2', name: 'Multilingual STS', can_do_voice_conversion: true, languages: [{ language_id: 'hi' }] }, { model_id: 'tts_only', can_do_voice_conversion: false }]), { status: 200 });
  }) as unknown as typeof fetch;
  const models = await fetchConversionModels({ apiKey: 'k', fetchImpl });
  assert.deepEqual(models, [{ id: 'eleven_multilingual_sts_v2', name: 'Multilingual STS', languages: ['hi'] }]);
  assert.equal(seen!.url, 'https://api.elevenlabs.io/v1/models');
  assert.deepEqual(seen!.headers, { 'xi-api-key': 'k' });
  await assert.rejects(() => fetchConversionModels({ apiKey: '', fetchImpl }), /Add your ElevenLabs key/);
  await assert.rejects(() => fetchConversionModels({ apiKey: 'k', fetchImpl: (async () => new Response('', { status: 401 })) as unknown as typeof fetch }), /refused the key/);
  assert.deepEqual(await fetchConversionModels({ apiKey: 'k', fetchImpl: (async () => new Response('not json', { status: 200 })) as unknown as typeof fetch }), [], 'an unreadable list is an empty list');
});
