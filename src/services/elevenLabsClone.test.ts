import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CloneError, buildCloneRequest, cloneVoiceWithElevenLabs, explainCloneFailure, extractElevenLabsMessage, parseCloneResponse,
} from './elevenLabsClone.ts';

const WAV = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45, 1, 2, 3, 4]);
const KEY = 'sk_test_key_123';

/** A fetch that records what it was given and answers with a fixed response. */
const fakeFetch = (status: number, body: string, seen: Array<{ url: string; init: RequestInit }> = []) => {
  const impl = (async (url: string, init: RequestInit) => {
    seen.push({ url, init });
    return new Response(body, { status, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;
  return { impl, seen };
};

test('the request follows the ElevenLabs reference: route, key header, name, one wav file', async () => {
  const request = buildCloneRequest({ name: '  Ravi   voice ', wav: WAV, description: 'Warm, calm' }, KEY);
  assert.equal(request.url, 'https://api.elevenlabs.io/v1/voices/add');
  assert.deepEqual(request.headers, { 'xi-api-key': KEY });
  assert.equal(request.form.get('name'), 'Ravi voice');
  assert.equal(request.form.get('description'), 'Warm, calm');
  const file = request.form.get('files') as File;
  assert.equal(file.name, 'voice-sample.wav');
  assert.equal(file.type, 'audio/wav');
  assert.equal(file.size, WAV.length);
  assert.deepEqual([...new Uint8Array(await file.arrayBuffer())], [...WAV]);
  // Their noise removal is off unless asked for; the key never goes in the form.
  assert.equal(request.form.get('remove_background_noise'), null);
  assert.ok(![...request.form.entries()].some(([, value]) => typeof value === 'string' && value.includes(KEY)));
  assert.equal(buildCloneRequest({ name: 'x', wav: WAV, removeBackgroundNoise: true }, KEY).form.get('remove_background_noise'), 'true');
  assert.equal(buildCloneRequest({ name: 'x', wav: WAV }, KEY, 'http://127.0.0.1:9/v1/').url, 'http://127.0.0.1:9/v1/voices/add');
});

test('bad input is refused before anything is sent, with a sentence that says what to fix', () => {
  const code = (fn: () => unknown) => { try { fn(); return 'no error'; } catch (error) { assert.ok(error instanceof CloneError); return `${(error as CloneError).code}: ${(error as Error).message}`; } };
  assert.match(code(() => buildCloneRequest({ name: ' ', wav: WAV }, KEY)), /BAD_INPUT: Give the voice a name/);
  assert.match(code(() => buildCloneRequest({ name: 'x'.repeat(81), wav: WAV }, KEY)), /too long/);
  assert.match(code(() => buildCloneRequest({ name: 'x', wav: new Uint8Array() }, KEY)), /no audio/);
  assert.match(code(() => buildCloneRequest({ name: 'x', wav: new Uint8Array(10 * 1024 * 1024 + 1) }, KEY)), /too large to send/);
  assert.match(code(() => buildCloneRequest({ name: 'x', wav: WAV }, '  ')), /NO_KEY: Add your ElevenLabs key in Settings/);
});

test('a good answer gives the voice id and says when verification or a library match is involved', async () => {
  const seen: Array<{ url: string; init: RequestInit }> = [];
  const { impl } = fakeFetch(200, JSON.stringify({ voice_id: 'abc123', requires_verification: false }), seen);
  const result = await cloneVoiceWithElevenLabs({ name: 'Ravi', wav: WAV }, { apiKey: KEY, fetchImpl: impl });
  assert.deepEqual(result, { voiceId: 'abc123', requiresVerification: false, libraryMatch: false });
  assert.equal(seen[0].init.method, 'POST');
  assert.ok(seen[0].init.body instanceof FormData);
  assert.deepEqual(seen[0].init.headers, { 'xi-api-key': KEY });
  const verify = parseCloneResponse({ voice_id: 'v2', requires_verification: true, library_voice_match: { library_voice_id: 'l1', public_owner_id: 'o1' } });
  assert.deepEqual(verify, { voiceId: 'v2', requiresVerification: true, libraryMatch: true });
  assert.throws(() => parseCloneResponse({}), /without a voice id/);
  assert.throws(() => parseCloneResponse(null), /without a voice id/);
  await assert.rejects(() => cloneVoiceWithElevenLabs({ name: 'x', wav: WAV }, { apiKey: KEY, fetchImpl: fakeFetch(200, '{"nothing":1}').impl }), /without a voice id/);
  await assert.rejects(() => cloneVoiceWithElevenLabs({ name: 'x', wav: WAV }, { apiKey: KEY, fetchImpl: fakeFetch(200, 'not json').impl }), /without a voice id/);
});

test('failures are explained in plain words and carry their status', async () => {
  const run = (status: number, body: string) => cloneVoiceWithElevenLabs({ name: 'x', wav: WAV }, { apiKey: KEY, fetchImpl: fakeFetch(status, body).impl }).then(() => 'resolved', (error: CloneError) => error);
  const unauthorized = await run(401, '{"detail":{"status":"invalid_api_key","message":"Invalid API key"}}') as CloneError;
  assert.equal(unauthorized.code, 'HTTP_401');
  assert.equal(unauthorized.status, 401);
  assert.match(unauthorized.message, /refused the key \(HTTP 401\).*Invalid API key/);
  const plan = await run(402, '{"detail":{"message":"Instant voice cloning requires a paid subscription"}}') as CloneError;
  assert.match(plan.message, /plan does not allow this \(HTTP 402\).*includes it/);
  assert.match(explainCloneFailure(400, '{"detail":{"status":"can_not_use_instant_voice_cloning","message":"x"}}'), /plan does not allow this/);
  assert.match(explainCloneFailure(400, '{"detail":{"message":"You have reached your voice limit"}}'), /no room for another voice.*Delete one/);
  assert.match(explainCloneFailure(422, '{"detail":[{"loc":["body","files"],"msg":"audio too short","type":"x"}]}'), /could not use the samples \(HTTP 422\).*audio too short/);
  assert.match(explainCloneFailure(403, ''), /refused the request \(HTTP 403\)/);
  assert.match(explainCloneFailure(413, ''), /too large/);
  assert.match(explainCloneFailure(429, ''), /rate-limiting/);
  assert.match(explainCloneFailure(503, 'Service down'), /had a problem \(HTTP 503\).*Service down/);
  assert.match(explainCloneFailure(418, ''), /answered HTTP 418/);
});

test('error messages are pulled out of the shapes ElevenLabs uses, and never echo a page', () => {
  assert.equal(extractElevenLabsMessage('{"detail":"plain"}'), 'plain');
  assert.equal(extractElevenLabsMessage('{"detail":{"status":"s","message":"nested"}}'), 'nested');
  assert.equal(extractElevenLabsMessage('{"detail":{"status":"only_status"}}'), 'only_status');
  assert.equal(extractElevenLabsMessage('{"detail":[{"msg":"a"},{"msg":"b"}]}'), 'a; b');
  assert.equal(extractElevenLabsMessage('{"message":"m"}'), 'm');
  assert.equal(extractElevenLabsMessage(JSON.stringify({ unrelated: 'x'.repeat(300) })), '', 'JSON with no message says nothing');
  assert.equal(extractElevenLabsMessage('Service unavailable').length > 0, true, 'plain text is kept');
  assert.equal(extractElevenLabsMessage('x'.repeat(500)).length, 240);
  assert.equal(extractElevenLabsMessage('<html>Bad gateway</html>'), '');
  assert.equal(extractElevenLabsMessage(JSON.stringify({ blob: 'A'.repeat(5000) })), '');
  assert.equal(extractElevenLabsMessage(''), '');
});

test('no key, a dead network and a slow answer each say what happened', async () => {
  await assert.rejects(() => cloneVoiceWithElevenLabs({ name: 'x', wav: WAV }, { apiKey: '', fetchImpl: fakeFetch(200, '{}').impl }), (error: CloneError) => error.code === 'NO_KEY');
  const offline = (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch;
  await assert.rejects(() => cloneVoiceWithElevenLabs({ name: 'x', wav: WAV }, { apiKey: KEY, fetchImpl: offline }), (error: CloneError) => error.code === 'NETWORK' && /Could not reach ElevenLabs.*internet/.test(error.message));
  const slow = ((_url: string, init: RequestInit) => new Promise((_resolve, reject) => { init.signal!.addEventListener('abort', () => reject(new Error('aborted'))); })) as unknown as typeof fetch;
  await assert.rejects(() => cloneVoiceWithElevenLabs({ name: 'x', wav: WAV }, { apiKey: KEY, fetchImpl: slow, timeoutMs: 60 }), (error: CloneError) => error.code === 'TIMEOUT' && /may still have been made/.test(error.message));
});
