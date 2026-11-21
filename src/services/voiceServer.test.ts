import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_VOICE_SERVER, bindKeyToServer, keyForServer, buildDownloadRequest, voiceServerFailureMessage, VOICE_SERVER_PRESETS, VoiceServerError, buildSpeechRequest, buildVoicesRequest, classifyHost, explainVoiceServerFailure,
  extractServerMessage, fillTemplate, joinServerUrl, parseServerUrl, parseSpeechResponse, parseTemplateBody, parseVoiceList, sanitizeVoiceServer,
  sniffAudio, voiceServerIsMetered, voiceServerProblem, type VoiceServerSettings,
} from './voiceServer.ts';

const settings = (extra: Partial<VoiceServerSettings> = {}): VoiceServerSettings => ({ ...DEFAULT_VOICE_SERVER, baseUrl: 'http://127.0.0.1:3900', ...extra });
const WAV = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45, 1, 2, 3]);
const MP3 = new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0]);
const bytesOf = (text: string) => new TextEncoder().encode(text);

test('hosts are told apart: this computer, your network, Tailscale, outside', () => {
  for (const host of ['localhost', '127.0.0.1', '127.5.5.5', '[::1]', 'app.localhost']) assert.equal(classifyHost(host), 'local', host);
  for (const host of ['192.168.1.20', '10.0.0.7', '172.16.4.1', '172.31.255.1', 'gpubox', 'studio.local', 'nas.lan', 'fd12:3456::1', 'fe80::1']) assert.equal(classifyHost(host), 'lan', host);
  for (const host of ['100.64.0.1', '100.127.255.1', 'pc.tail1234.ts.net']) assert.equal(classifyHost(host), 'tailscale', host);
  for (const host of ['api.openai.com', '8.8.8.8', '172.32.0.1', '172.15.0.1', '100.63.0.1', '100.128.0.1', '192.169.0.1', '2001:db8::1', '']) assert.equal(classifyHost(host), 'outside', host);
});

test('server addresses: scheme chosen by where the server is, no sign-in, no query, no plain http outside', () => {
  assert.deepEqual(parseServerUrl('127.0.0.1:3900'), { ok: true, href: 'http://127.0.0.1:3900', origin: 'http://127.0.0.1:3900', host: '127.0.0.1:3900', kind: 'local', basePath: '' });
  const outside = parseServerUrl('api.openai.com');
  assert.equal(outside.ok && outside.href, 'https://api.openai.com');
  assert.equal(outside.ok && outside.kind, 'outside');
  const prefixed = parseServerUrl('http://gpubox:8000/v1/');
  assert.equal(prefixed.ok && prefixed.href, 'http://gpubox:8000/v1');
  assert.match((parseServerUrl('') as any).error, /Enter the address/);
  assert.match((parseServerUrl('http://user:secret@127.0.0.1:3900') as any).error, /API key field/);
  assert.match((parseServerUrl('http://127.0.0.1:3900/?token=1') as any).error, /\? and #/);
  assert.match((parseServerUrl('http://voice.example.com') as any).error, /must use https/);
  assert.match((parseServerUrl('ftp://127.0.0.1') as any).error, /http:\/\/ or https:\/\//);
  assert.match((parseServerUrl('http://') as any).error, /not a complete address/);
});

test('routes join the base address and stay on the same server', () => {
  assert.equal(joinServerUrl('http://127.0.0.1:3900', '/v1/audio/speech'), 'http://127.0.0.1:3900/v1/audio/speech');
  assert.equal(joinServerUrl('http://127.0.0.1:3900/', 'v1/audio/speech'), 'http://127.0.0.1:3900/v1/audio/speech');
  assert.equal(joinServerUrl('http://gpubox:8000/v1', '/v1/audio/speech'), 'http://gpubox:8000/v1/audio/speech');
  assert.equal(joinServerUrl('http://gpubox:8000/api', '/render'), 'http://gpubox:8000/api/render');
  assert.equal(joinServerUrl('http://127.0.0.1:3900', 'http://127.0.0.1:3900/files/a.wav'), 'http://127.0.0.1:3900/files/a.wav');
  assert.throws(() => joinServerUrl('http://127.0.0.1:3900', 'https://evil.example/a.wav'), /another server/);
  assert.throws(() => joinServerUrl('http://127.0.0.1:3900', '//evil.example/a.wav'), /cannot start with \/\//);
  assert.throws(() => joinServerUrl('http://127.0.0.1:3900', ' '), /route is empty/);
});

test('OpenAI-style request: body, headers, speed from the Voice page and an optional language', () => {
  const built = buildSpeechRequest(settings({ language: 'hi' }), 'sk-test', { text: ' Namaste. ', voice: 'asha', rate: 25 });
  assert.equal(built.ok, true);
  const spec = (built as any).spec;
  assert.equal(spec.url, 'http://127.0.0.1:3900/v1/audio/speech');
  assert.equal(spec.method, 'POST');
  assert.equal(spec.headers.Authorization, 'Bearer sk-test');
  assert.equal(spec.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(spec.body), { input: 'Namaste.', response_format: 'wav', model: 'tts-1', voice: 'asha', speed: 1.25, language: 'hi' });
  // Nothing extra when not set: servers that reject unknown fields (OpenAI) get exactly the standard ones.
  const plain = JSON.parse((buildSpeechRequest(settings(), '', { text: 'Hi', voice: '' }) as any).spec.body);
  assert.deepEqual(plain, { input: 'Hi', response_format: 'wav', model: 'tts-1' });
  assert.equal((buildSpeechRequest(settings(), '', { text: 'Hi', voice: '' }) as any).spec.headers.Authorization, undefined);
  assert.equal(JSON.parse((buildSpeechRequest(settings(), '', { text: 'Hi', voice: '', rate: 900 }) as any).spec.body).speed, 2.0 * 2);
});

test('the key goes in the header you choose, and a bad header name is refused', () => {
  const custom = buildSpeechRequest(settings({ keyHeader: 'x-api-key', keyPrefix: '' }), 'abc', { text: 'Hi', voice: '' });
  assert.equal((custom as any).spec.headers['x-api-key'], 'abc');
  const bad = buildSpeechRequest(settings({ keyHeader: 'bad header\r\nX: y' }), 'abc', { text: 'Hi', voice: '' });
  assert.equal(bad.ok, false);
  assert.match((bad as any).error, /not a valid header name/);
});

test('text must exist and fit the server limit, with advice', () => {
  assert.match((buildSpeechRequest(settings(), '', { text: '  ', voice: '' }) as any).error, /no text/);
  const long = buildSpeechRequest(settings({ maxChars: 200 }), '', { text: 'x'.repeat(250), voice: '' });
  assert.match((long as any).error, /250 characters.*at most 200.*One clip per paragraph/);
});

test('an address outside your network is blocked until it is allowed, and counted as paid', () => {
  const cloud = settings({ baseUrl: 'https://api.openai.com' });
  assert.match(voiceServerProblem(cloud) || '', /outside your network.*Allow this outside service/);
  assert.equal(buildSpeechRequest(cloud, 'k', { text: 'Hi', voice: 'alloy' }).ok, false);
  assert.equal(voiceServerProblem({ ...cloud, allowOutside: true }), null);
  assert.equal(voiceServerIsMetered(cloud), true);
  assert.equal(voiceServerIsMetered(settings()), false);
  assert.equal(voiceServerIsMetered(settings({ baseUrl: 'http://100.100.1.2:8000' })), false);
  assert.equal(voiceServerIsMetered(settings({ baseUrl: '' })), false);
});

test('templates: bare placeholders keep their type, longer text inserts, empty values drop the field', () => {
  const parsed = parseTemplateBody('{"model":"m","text":"{{text}}","voice":"{{voice}}","speed":"{{speed}}","opts":{"lang":"{{language}}","say":"Read: {{text}}"},"list":["{{voice}}","x"]}');
  assert.equal(parsed.ok, true);
  const full = fillTemplate((parsed as any).value, { text: 'Hello', voice: 'asha', language: 'hi', speed: 1.5, model: null, format: 'wav' });
  assert.deepEqual(full, { model: 'm', text: 'Hello', voice: 'asha', speed: 1.5, opts: { lang: 'hi', say: 'Read: Hello' }, list: ['asha', 'x'] });
  const sparse = fillTemplate((parsed as any).value, { text: 'Hello', voice: null, language: '', speed: null, model: null, format: 'wav' });
  assert.deepEqual(sparse, { model: 'm', text: 'Hello', opts: { say: 'Read: Hello' }, list: ['x'] });
  assert.match((parseTemplateBody('{"a":"{{nope}}","t":"{{text}}"}') as any).error, /Unknown placeholder \{\{nope\}\}/);
  assert.match((parseTemplateBody('{"a":"b"}') as any).error, /does not use \{\{text\}\}/);
  assert.match((parseTemplateBody('{bad json') as any).error, /not valid JSON/);
});

test('template request: route, body and key header', () => {
  const mirli = VOICE_SERVER_PRESETS.find((preset) => preset.id === 'mirli')!;
  const built = buildSpeechRequest(sanitizeVoiceServer({ ...DEFAULT_VOICE_SERVER, ...mirli.settings }), '', { text: 'Hello "world"', voice: 'asha' });
  assert.equal(built.ok, true);
  const spec = (built as any).spec;
  assert.equal(spec.url, 'http://127.0.0.1:17494/api/render');
  assert.deepEqual(JSON.parse(spec.body), { model: 'audiocpp-chatterbox', text: 'Hello "world"', voice: 'asha', keep: false });
  const noRoute = buildSpeechRequest(settings({ mode: 'template', templatePath: ' ' }), '', { text: 'Hi', voice: '' });
  assert.match((noRoute as any).error, /Enter the route/);
});

test('every preset fills a usable form', () => {
  for (const preset of VOICE_SERVER_PRESETS) {
    const filled = sanitizeVoiceServer({ ...DEFAULT_VOICE_SERVER, ...preset.settings, allowOutside: true });
    // "Other" has no address of its own: the form asks for one.
    if (preset.id === 'other') assert.match(voiceServerProblem(filled) || '', /Enter the address/);
    else assert.equal(voiceServerProblem(filled), null, preset.id);
    assert.ok(preset.note.length > 20, preset.id);
  }
  const openai = VOICE_SERVER_PRESETS.find((preset) => preset.id === 'openai')!;
  assert.equal(voiceServerIsMetered(sanitizeVoiceServer({ ...DEFAULT_VOICE_SERVER, ...openai.settings })), true);
});

test('voices list request needs a route, and parses the shapes seen in the servers', () => {
  assert.match((buildVoicesRequest(settings(), '') as any).error, /no voice list route/);
  const spec = (buildVoicesRequest(settings({ voicesPath: '/v1/audio/voices' }), 'k') as any).spec;
  assert.equal(spec.url, 'http://127.0.0.1:3900/v1/audio/voices');
  assert.equal(spec.method, 'GET');
  assert.equal(spec.headers.Authorization, 'Bearer k');
  // VoiceStudio: { voices: [...] }; voxwell: a plain list; OpenAI-style: { data: [...] }; plain names.
  assert.deepEqual(parseVoiceList({ voices: [{ id: 'p1', voice_id: 'p1', name: 'Asha', type: 'profile', language: 'hi' }, { id: 'alloy', name: 'alloy', type: 'openai_alias' }] }).map((v) => v.id), ['p1', 'alloy']);
  assert.equal(parseVoiceList({ voices: [{ id: 'p1', name: 'Asha', type: 'profile', language: 'hi' }] })[0].label, 'Asha · hi · profile');
  assert.deepEqual(parseVoiceList([{ id: 'v1', name: 'Ravi', source: 'upload' }, { id: 'v1', name: 'dup' }]), [{ id: 'v1', label: 'Ravi · upload' }]);
  assert.deepEqual(parseVoiceList({ data: [{ voice_id: 'x' }] }), [{ id: 'x', label: 'x' }]);
  assert.deepEqual(parseVoiceList(['alloy', 'nova']).map((v) => v.id), ['alloy', 'nova']);
  assert.deepEqual(parseVoiceList({ nothing: true }), []);
  assert.deepEqual(parseVoiceList(null), []);
});

test('audio is recognised by its first bytes', () => {
  assert.equal(sniffAudio(WAV)?.extension, 'wav');
  assert.equal(sniffAudio(MP3)?.extension, 'mp3');
  assert.equal(sniffAudio(new Uint8Array([0xff, 0xfb, 0x90, 0x00]))?.extension, 'mp3');
  assert.equal(sniffAudio(new Uint8Array([0xff, 0xf1, 0x50, 0x80]))?.extension, 'aac');
  assert.equal(sniffAudio(bytesOf('OggS....'))?.extension, 'ogg');
  assert.equal(sniffAudio(bytesOf('fLaC....'))?.extension, 'flac');
  assert.equal(sniffAudio(new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70]))?.extension, 'm4a');
  assert.equal(sniffAudio(bytesOf('{"error":"no"}')), null);
  assert.equal(sniffAudio(bytesOf('<html>')), null);
  assert.equal(sniffAudio(new Uint8Array([1, 2])), null);
});

test('a good answer is audio; a JSON or HTML answer says what the server said', () => {
  const ok = parseSpeechResponse(settings(), { ok: true, status: 200, contentType: 'audio/wav', bytes: WAV });
  assert.deepEqual([ok.kind, (ok as any).mimeType], ['audio', 'audio/wav']);
  assert.throws(() => parseSpeechResponse(settings(), { ok: true, status: 200, contentType: 'application/json', bytes: bytesOf('{"detail":"model not loaded"}') }), /not with audio \(application\/json\)\. It said: model not loaded/);
  assert.throws(() => parseSpeechResponse(settings(), { ok: true, status: 200, bytes: bytesOf('<html><body>Login</body></html>') }), /not with audio/);
  assert.throws(() => parseSpeechResponse(settings(), { ok: true, status: 200, bytes: new Uint8Array() }), /without any audio/);
});

test('template answers can hold the audio as base64, or a link to it on the same server', () => {
  const wavBase64 = btoa(String.fromCharCode(...WAV));
  const t = settings({ mode: 'template', responsePath: 'result.audio' });
  const inline = parseSpeechResponse(t, { ok: true, status: 200, bytes: bytesOf(JSON.stringify({ result: { audio: wavBase64 } })) });
  assert.equal(inline.kind, 'audio');
  assert.deepEqual([...(inline as any).bytes], [...WAV]);
  const dataUrl = parseSpeechResponse(t, { ok: true, status: 200, bytes: bytesOf(JSON.stringify({ result: { audio: `data:audio/wav;base64,${wavBase64}` } })) });
  assert.equal(dataUrl.kind, 'audio');
  const link = parseSpeechResponse(t, { ok: true, status: 200, bytes: bytesOf(JSON.stringify({ result: { audio: 'http://127.0.0.1:3900/files/1.wav' } })) });
  assert.deepEqual(link, { kind: 'download', url: 'http://127.0.0.1:3900/files/1.wav' });
  assert.throws(() => parseSpeechResponse(t, { ok: true, status: 200, bytes: bytesOf(JSON.stringify({ result: { audio: 'https://evil.example/a.wav' } })) }), /another server/);
  assert.throws(() => parseSpeechResponse(t, { ok: true, status: 200, bytes: bytesOf(JSON.stringify({ other: 1, message: 'busy' })) }), /nothing at "result\.audio" \(it has: other, message\).*it said: busy/);
  assert.throws(() => parseSpeechResponse(t, { ok: true, status: 200, bytes: bytesOf(JSON.stringify({ result: { audio: 'not base64 !!' } })) }), /neither audio nor a link/);
});

test('failures are explained in plain words', () => {
  const ctx = { origin: 'http://127.0.0.1:3900', path: '/v1/audio/speech', timeoutSeconds: 90 };
  assert.match(explainVoiceServerFailure({ ok: false, code: 'ECONNREFUSED' }, ctx), /Nothing is listening at http:\/\/127\.0\.0\.1:3900\. Start the server/);
  assert.match(explainVoiceServerFailure({ ok: false, code: 'ENOTFOUND' }, ctx), /could not be found/);
  assert.match(explainVoiceServerFailure({ ok: false, code: 'ECONNRESET' }, ctx), /closed the connection/);
  assert.match(explainVoiceServerFailure({ ok: false, code: 'TIMEOUT' }, ctx), /within 90 seconds.*raise the timeout/);
  assert.match(explainVoiceServerFailure({ ok: false, code: 'REDIRECT', location: 'https://x/y' }, ctx), /redirect to https:\/\/x\/y.*never sent elsewhere/);
  assert.match(explainVoiceServerFailure({ ok: false, code: 'FETCH_FAILED' }, ctx), /CORS/);
  assert.match(explainVoiceServerFailure({ ok: false, status: 401, text: '{"error":{"message":"Bad key"}}' }, ctx), /refused the key \(HTTP 401\).*Bad key/);
  assert.match(explainVoiceServerFailure({ ok: false, status: 404 }, ctx), /no \/v1\/audio\/speech \(HTTP 404\)/);
  assert.match(explainVoiceServerFailure({ ok: false, status: 400, text: '{"detail":[{"msg":"voice not found"}]}' }, ctx), /HTTP 400\): voice not found\. Check the voice name/);
  assert.match(explainVoiceServerFailure({ ok: false, status: 429 }, ctx), /busy or rate-limiting/);
  assert.match(explainVoiceServerFailure({ ok: false, status: 500, text: 'CUDA out of memory' }, ctx), /HTTP 500\): CUDA out of memory.*Check its log/);
  assert.match(explainVoiceServerFailure({ ok: false, status: 418 }, ctx), /HTTP 418/);
  assert.match(explainVoiceServerFailure({ ok: false }, ctx), /did not answer/);
  // An error answer thrown from parseSpeechResponse keeps the code.
  try { parseSpeechResponse(settings(), { ok: false, status: 404 }); assert.fail('should throw'); }
  catch (error) { assert.ok(error instanceof VoiceServerError); assert.equal((error as VoiceServerError).code, 'HTTP_404'); }
});

test('error messages are pulled out of the usual shapes', () => {
  assert.equal(extractServerMessage('{"error":"plain"}'), 'plain');
  assert.equal(extractServerMessage('{"error":{"message":"nested","type":"x"}}'), 'nested');
  assert.equal(extractServerMessage('{"detail":"d"}'), 'd');
  assert.equal(extractServerMessage('{"detail":[{"msg":"a"},{"msg":"b"}]}'), 'a; b');
  assert.equal(extractServerMessage('{"message":"m"}'), 'm');
  assert.equal(extractServerMessage('Out of memory'), 'Out of memory');
  assert.equal(extractServerMessage('<html>Bad gateway</html>'), '');
  assert.equal(extractServerMessage(undefined), '');
  assert.equal(extractServerMessage('x'.repeat(500)).length, 240);
});

test('saved settings are cleaned: wrong types fall back, numbers are clamped', () => {
  const clean = sanitizeVoiceServer({ mode: 'weird', baseUrl: '  http://127.0.0.1:3900  ', responseFormat: 'ogg', maxChars: 5, timeoutSeconds: 99999, allowOutside: 'yes', model: 7, extra: 'x' });
  assert.equal(clean.mode, 'openai');
  assert.equal(clean.baseUrl, 'http://127.0.0.1:3900');
  assert.equal(clean.responseFormat, 'wav');
  assert.equal(clean.maxChars, 100);
  assert.equal(clean.timeoutSeconds, 600);
  assert.equal(clean.allowOutside, false);
  assert.equal(clean.model, DEFAULT_VOICE_SERVER.model);
  assert.equal('extra' in clean, false);
  assert.deepEqual(sanitizeVoiceServer(null), DEFAULT_VOICE_SERVER);
  assert.deepEqual(sanitizeVoiceServer(sanitizeVoiceServer({ baseUrl: 'http://x:1', mode: 'template' })), sanitizeVoiceServer({ baseUrl: 'http://x:1', mode: 'template' }));
});

test('a link in a template answer is downloaded from the same server, with the key', () => {
  const t = settings({ mode: 'template' });
  const spec = (buildDownloadRequest(t, 'k', 'http://127.0.0.1:3900/files/1.wav') as any).spec;
  assert.equal(spec.url, 'http://127.0.0.1:3900/files/1.wav');
  assert.equal(spec.method, 'GET');
  assert.equal(spec.headers.Authorization, 'Bearer k');
  assert.equal((buildDownloadRequest(t, 'k', '/files/2.wav') as any).spec.url, 'http://127.0.0.1:3900/files/2.wav');
  assert.match((buildDownloadRequest(t, 'k', 'https://evil.example/a.wav') as any).error, /another server/);
  assert.match(voiceServerFailureMessage(settings(), { ok: false, status: 404 }, '/v1/audio/voices'), /no \/v1\/audio\/voices/);
});

test('a key is only sent to the server it was typed for', () => {
  const stored = bindKeyToServer('  sk-123  ', 'http://127.0.0.1:3900/v1');
  assert.deepEqual(stored, { origin: 'http://127.0.0.1:3900', key: 'sk-123' });
  assert.equal(keyForServer(stored, 'http://127.0.0.1:3900'), 'sk-123');
  assert.equal(keyForServer(stored, 'http://127.0.0.1:3900/other/path'), 'sk-123');
  // Another port, host or scheme is another server: no key.
  assert.equal(keyForServer(stored, 'http://127.0.0.1:8765'), '');
  assert.equal(keyForServer(stored, 'http://localhost:3900'), '');
  assert.equal(keyForServer(stored, 'https://api.openai.com'), '');
  assert.equal(keyForServer(stored, ''), '');
  assert.equal(keyForServer(null, 'http://127.0.0.1:3900'), '');
  assert.equal(bindKeyToServer('', 'http://127.0.0.1:3900'), null);
  assert.equal(bindKeyToServer('k', 'not a url'), null);
});

test('presets set the audio format, so switching presets never leaves mp3 on a local server', () => {
  for (const preset of VOICE_SERVER_PRESETS.filter((entry) => entry.id !== 'other')) {
    assert.ok(preset.settings.responseFormat, preset.id);
  }
  assert.equal(VOICE_SERVER_PRESETS.find((entry) => entry.id === 'voxwell')!.settings.responseFormat, 'wav');
  assert.equal(VOICE_SERVER_PRESETS.find((entry) => entry.id === 'openai')!.settings.responseFormat, 'mp3');
});

test('a wrong response path lists the fields of the answer and never echoes a large JSON answer', () => {
  const t = settings({ mode: 'template', responsePath: 'nothing.here' });
  const blob = JSON.stringify({ result: { audio: 'A'.repeat(5000) } });
  try { parseSpeechResponse(t, { ok: true, status: 200, bytes: bytesOf(blob) }); assert.fail('should throw'); }
  catch (error) {
    assert.ok(error instanceof VoiceServerError);
    assert.equal((error as VoiceServerError).code, 'NO_FIELD');
    assert.match((error as Error).message, /nothing at "nothing\.here" \(it has: result\)/);
    assert.ok((error as Error).message.length < 220, 'the audio blob is not repeated');
  }
  assert.equal(extractServerMessage(blob), '');
});
