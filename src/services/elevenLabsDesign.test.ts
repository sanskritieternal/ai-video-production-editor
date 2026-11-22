import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DESIGN_RULES, DesignError, buildCreateRequest, buildDesignRequest, checkDescription, createDesignedVoice, designVoicePreviews, explainDesignFailure,
  parseCreatedVoice, parsePreviews, previewUrl,
} from './elevenLabsDesign.ts';

const description = 'A warm woman in her sixties with a soft Indian English accent, speaking slowly like a storyteller.';
const longText = 'It was a quiet evening in the village, and the lamps were being lit one by one along the river. Nobody spoke for a while.';

test('the description is checked against the reference\'s limits', () => {
  assert.equal(checkDescription(`  ${description}  \n`), description);
  assert.equal(checkDescription('A   deep\n voice,   calm and slow.'), 'A deep voice, calm and slow.');
  assert.throws(() => checkDescription('A calm voice'), (error: unknown) => error instanceof DesignError && error.code === 'BAD_INPUT' && /at least 20 characters \(it has 12\)/.test(error.message));
  assert.throws(() => checkDescription('x'.repeat(1001)), /1000 characters at most \(it has 1001\)/);
  assert.equal(checkDescription('x'.repeat(1000)).length, 1000);
  assert.equal(DESIGN_RULES.minText, 100);
});

test('the preview request is JSON with the key in the header, and lets ElevenLabs write the text unless one is given', () => {
  const auto = buildDesignRequest({ description }, ' sk-test ');
  assert.equal(auto.url, 'https://api.elevenlabs.io/v1/text-to-voice/design?output_format=mp3_44100_64');
  assert.deepEqual(auto.headers, { 'xi-api-key': 'sk-test', 'Content-Type': 'application/json' });
  assert.deepEqual(JSON.parse(auto.body), { voice_description: description, auto_generate_text: true });
  assert.ok(!auto.url.includes('sk-test') && !auto.body.includes('sk-test'));
  const own = buildDesignRequest({ description, text: `  ${longText} ` }, 'k', 'https://example.test/v1/');
  assert.equal(own.url, 'https://example.test/v1/text-to-voice/design?output_format=mp3_44100_64');
  assert.deepEqual(JSON.parse(own.body), { voice_description: description, text: longText });
  assert.deepEqual(JSON.parse(buildDesignRequest({ description, text: '   ' }, 'k').body), { voice_description: description, auto_generate_text: true });
});

test('bad input is refused with a sentence before anything is sent', () => {
  const refused = (fn: () => unknown, code: string, pattern: RegExp) => assert.throws(fn, (error: unknown) => error instanceof DesignError && error.code === code && pattern.test(error.message));
  refused(() => buildDesignRequest({ description: 'short' }, 'k'), 'BAD_INPUT', /at least 20/);
  refused(() => buildDesignRequest({ description, text: 'Too short for a preview.' }, 'k'), 'BAD_INPUT', /100 to 1000 characters \(it has 24\)/);
  refused(() => buildDesignRequest({ description, text: 'y'.repeat(1001) }, 'k'), 'BAD_INPUT', /100 to 1000/);
  refused(() => buildDesignRequest({ description }, '  '), 'NO_KEY', /Settings/);
});

test('the previews are read from the answer, and an answer with none is an error', () => {
  const answer = {
    previews: [
      { audio_base_64: 'AAAA', generated_voice_id: 'gv1', media_type: 'audio/mpeg', duration_secs: 11.5, language: 'en' },
      { audio_base_64: 'BBBB', generated_voice_id: 'gv2', media_type: 'audio/wav', duration_secs: 'x', language: null },
      { audio_base_64: '', generated_voice_id: 'gv3', media_type: 'audio/mpeg' },
      { generated_voice_id: 'gv4' },
      null,
    ],
    text: longText,
  };
  assert.deepEqual(parsePreviews(answer), {
    previews: [
      { generatedVoiceId: 'gv1', mediaType: 'audio/mpeg', base64: 'AAAA', seconds: 11.5, language: 'en' },
      { generatedVoiceId: 'gv2', mediaType: 'audio/wav', base64: 'BBBB' },
    ],
    text: longText,
  });
  assert.equal(parsePreviews({ previews: [{ audio_base_64: 'A', generated_voice_id: 'g' }] }).previews[0].mediaType, 'audio/mpeg');
  for (const bad of [undefined, null, {}, { previews: [] }, { previews: 'no' }]) assert.throws(() => parsePreviews(bad), (error: unknown) => error instanceof DesignError && error.code === 'NO_PREVIEWS');
  assert.equal(previewUrl({ mediaType: 'audio/mpeg', base64: 'AAAA' }), 'data:audio/mpeg;base64,AAAA');
});

test('the request that makes a preview a voice, and the id in the answer', () => {
  const request = buildCreateRequest({ name: '  Meera   Sharma ', description, generatedVoiceId: ' gv1 ' }, 'sk-test');
  assert.equal(request.url, 'https://api.elevenlabs.io/v1/text-to-voice');
  assert.deepEqual(request.headers, { 'xi-api-key': 'sk-test', 'Content-Type': 'application/json' });
  assert.deepEqual(JSON.parse(request.body), { voice_name: 'Meera Sharma', voice_description: description, generated_voice_id: 'gv1' });
  const refused = (input: Parameters<typeof buildCreateRequest>[0], key: string, pattern: RegExp) => assert.throws(() => buildCreateRequest(input, key), (error: unknown) => error instanceof DesignError && pattern.test(error.message));
  refused({ name: ' ', description, generatedVoiceId: 'g' }, 'k', /name/);
  refused({ name: 'x'.repeat(81), description, generatedVoiceId: 'g' }, 'k', /too long/);
  refused({ name: 'Meera', description, generatedVoiceId: ' ' }, 'k', /Choose one of the previews/);
  refused({ name: 'Meera', description: 'short', generatedVoiceId: 'g' }, 'k', /at least 20/);
  refused({ name: 'Meera', description, generatedVoiceId: 'g' }, '', /Settings/);
  assert.equal(parseCreatedVoice({ voice_id: ' vid ' }), 'vid');
  for (const bad of [undefined, {}, { voice_id: '' }, { voice_id: 3 }]) assert.throws(() => parseCreatedVoice(bad), (error: unknown) => error instanceof DesignError && error.code === 'NO_VOICE');
});

test('failures say what to do', () => {
  assert.match(explainDesignFailure(401, ''), /refused the key.*Settings/);
  assert.match(explainDesignFailure(400, JSON.stringify({ detail: { message: 'You have too many voices.' } })), /no room for another voice/);
  assert.match(explainDesignFailure(402, ''), /plan or credits/);
  assert.match(explainDesignFailure(403, ''), /lack access/);
  assert.match(explainDesignFailure(409, ''), /preview may have expired/);
  assert.match(explainDesignFailure(409, JSON.stringify({ detail: { message: 'Busy.' } })), /ElevenLabs said: Busy\./);
  assert.match(explainDesignFailure(422, JSON.stringify({ detail: [{ msg: 'voice_description too short' }] })), /did not accept the description.*too short/);
  assert.match(explainDesignFailure(429, ''), /rate-limiting/);
  assert.match(explainDesignFailure(500, ''), /had a problem/);
  assert.match(explainDesignFailure(418, ''), /HTTP 418/);
});

test('designing sends the request and returns the previews; making a voice returns its id', async () => {
  const seen: Array<{ url: string; method: unknown; body: unknown }> = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    seen.push({ url, method: init.method, body: init.body });
    if (url.includes('/text-to-voice/design')) return new Response(JSON.stringify({ previews: [{ audio_base_64: 'AAAA', generated_voice_id: 'gv1', media_type: 'audio/mpeg', duration_secs: 9, language: 'en' }], text: longText }), { status: 200 });
    return new Response(JSON.stringify({ voice_id: 'new-voice', name: 'Meera' }), { status: 200 });
  }) as unknown as typeof fetch;
  const designed = await designVoicePreviews({ description }, { apiKey: 'k', fetchImpl });
  assert.equal(designed.previews[0].generatedVoiceId, 'gv1');
  assert.equal(designed.text, longText);
  const voiceId = await createDesignedVoice({ name: 'Meera', description, generatedVoiceId: 'gv1' }, { apiKey: 'k', fetchImpl });
  assert.equal(voiceId, 'new-voice');
  assert.deepEqual(seen.map((entry) => [entry.method, entry.url.replace('https://api.elevenlabs.io/v1', '')]), [['POST', '/text-to-voice/design?output_format=mp3_44100_64'], ['POST', '/text-to-voice']]);
});

test('a refused, empty, unreachable or slow call is a DesignError with a sentence', async () => {
  const fail = async (call: () => Promise<unknown>, pattern: RegExp) => assert.rejects(call, (error: unknown) => error instanceof DesignError && pattern.test(error.message));
  const respond = (status: number, body: string) => ((async () => new Response(body, { status })) as unknown as typeof fetch);
  await fail(() => designVoicePreviews({ description }, { apiKey: 'k', fetchImpl: respond(422, '{"detail":[{"msg":"bad"}]}') }), /did not accept the description.*bad/);
  await fail(() => designVoicePreviews({ description }, { apiKey: 'k', fetchImpl: respond(200, '{"previews":[]}') }), /without any voice to listen to/);
  await fail(() => designVoicePreviews({ description }, { apiKey: 'k', fetchImpl: respond(200, 'not json') }), /without any voice to listen to/);
  await fail(() => createDesignedVoice({ name: 'M', description, generatedVoiceId: 'g' }, { apiKey: 'k', fetchImpl: respond(200, '{}') }), /without a voice id/);
  await fail(() => createDesignedVoice({ name: 'M', description, generatedVoiceId: 'g' }, { apiKey: 'k', fetchImpl: respond(409, '') }), /preview may have expired/);
  await fail(() => designVoicePreviews({ description }, { apiKey: 'k', fetchImpl: (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch }), /Could not reach ElevenLabs \(fetch failed\)/);
  await fail(() => designVoicePreviews({ description }, { apiKey: 'k', timeoutMs: 20, fetchImpl: ((_url: string, init: RequestInit) => new Promise((_resolve, reject) => { init.signal!.addEventListener('abort', () => reject(new Error('aborted'))); })) as unknown as typeof fetch }), /did not answer within \d+ seconds/);
  await fail(() => designVoicePreviews({ description }, { apiKey: '' }), /Add your ElevenLabs key/);
});
