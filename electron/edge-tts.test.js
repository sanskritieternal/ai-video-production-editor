const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { synthesize, listVoices, _test } = require('./edge-tts');

test('Sec-MS-GEC v2 matches edge-tts and is stable inside one 5-minute window', () => {
  const { secMsGecV2 } = require('./edge-tts-token');
  // Reference values computed with edge-tts 7.3 (drm.generate_sec_ms_gec_v2).
  assert.equal(secMsGecV2(1795240000), 'E9A6E6F2A7389052-D02974EDB6EE478A9E7B2CC1617181B8F13A4A57751BCCF75002055830ABF158');
  assert.equal(secMsGecV2(0), '52BC7A17B50DFEC9-28C4394775C8751CD2F6859C030C06DB1489ACAB3B3A7651831FC26895177ED6');
  const at = Date.UTC(2026, 10, 21, 12, 0, 10);
  const a = _test.secMsGec(at);
  assert.match(a, /^[0-9A-F]{16}-[0-9A-F]{64}$/);
  assert.equal(_test.secMsGec(at + 60_000), a);
  assert.notEqual(_test.secMsGec(at + 300_000), a);
});

test('SSML escapes text and clamps prosody', () => {
  const ssml = _test.buildSsml({ text: 'Tom & "Jerry" <run>', voice: 'en-US-AriaNeural', rate: 500, pitch: -5, volume: 10 });
  assert.match(ssml, /xml:lang='en-US'/);
  assert.match(ssml, /Tom &amp; &quot;Jerry&quot; &lt;run&gt;/);
  assert.match(ssml, /rate='\+200%'/);
  assert.match(ssml, /pitch='-5Hz'/);
  assert.match(ssml, /volume='\+10%'/);
});

test('voice names are checked', () => {
  assert.ok(_test.isVoiceName('en-US-AriaNeural'));
  assert.ok(_test.isVoiceName('hi-IN-SwaraNeural'));
  assert.ok(_test.isVoiceName('zh-CN-liaoning-XiaobeiNeural'));
  assert.ok(!_test.isVoiceName("en-US-Aria'/><x"));
  assert.ok(!_test.isVoiceName('Kore'));
});

test('long text is split under the byte limit at sentence ends', () => {
  const text = Array.from({ length: 120 }, (_, i) => `Sentence number ${i} is here.`).join(' ');
  const chunks = _test.splitText(text, 500);
  assert.ok(chunks.length > 4);
  for (const chunk of chunks) assert.ok(Buffer.byteLength(chunk) <= 500);
  assert.ok(chunks.every((chunk) => chunk.endsWith('.')));
  assert.equal(chunks.join(' '), text);
});

test('audio is read from binary frames only when the header says audio', () => {
  const header = Buffer.from('X-RequestId:1\r\nPath:audio\r\n');
  const frame = Buffer.alloc(2 + header.length + 3);
  frame.writeUInt16BE(header.length, 0);
  header.copy(frame, 2);
  frame.set([1, 2, 3], 2 + header.length);
  assert.deepEqual([..._test.audioFromFrame(frame)], [1, 2, 3]);
  const meta = Buffer.from('Path:audio.metadata\r\n');
  const metaFrame = Buffer.concat([Buffer.from([0, meta.length]), meta]);
  assert.equal(_test.audioFromFrame(Buffer.from([0, 200])), null);
  assert.equal(_test.audioFromFrame(metaFrame)?.length ?? 0, 0);
});

class FakeSocket extends EventEmitter {
  constructor(url, options) {
    super();
    FakeSocket.last = { url, options, sent: [] };
    setImmediate(() => this.emit('open'));
  }
  send(message) {
    FakeSocket.last.sent.push(message);
    if (!String(message).includes('Path:ssml')) return;
    const header = Buffer.from('Path:audio\r\n');
    setImmediate(() => {
      this.emit('message', Buffer.concat([Buffer.from([0, header.length]), header, Buffer.from([9, 9])]), true);
      this.emit('message', Buffer.from('Path:turn.end\r\n\r\n{}'), false);
    });
  }
  close() {}
}

test('synthesize joins audio from the socket and sends a signed URL', async () => {
  const result = await synthesize({ text: 'Hello there.', voice: 'en-GB-SoniaNeural', rate: 10 }, { WebSocketImpl: FakeSocket });
  assert.equal(result.ok, true);
  assert.deepEqual([...result.bytes], [9, 9]);
  assert.match(FakeSocket.last.url, /Sec-MS-GEC=[0-9A-F]{16}-[0-9A-F]{64}&Sec-MS-GEC-Version=2-/);
  assert.equal(FakeSocket.last.sent.length, 2);
  assert.match(FakeSocket.last.sent[1], /en-GB-SoniaNeural/);
});

test('synthesize refuses empty text and bad voices without connecting', async () => {
  assert.equal((await synthesize({ text: '  ', voice: 'en-US-AriaNeural' })).ok, false);
  assert.match((await synthesize({ text: 'hi', voice: 'Kore' })).error, /not an Edge voice/);
});

test('voice list is normalized and cached', async () => {
  let calls = 0;
  const getJson = async () => {
    calls += 1;
    return [
      { ShortName: 'en-US-GuyNeural', Locale: 'en-US', Gender: 'Male', FriendlyName: 'Guy', VoiceTag: { VoicePersonalities: ['Passion'] } },
      { ShortName: 'bad name', Gender: 'Female' },
      { ShortName: 'de-DE-KatjaNeural', Locale: 'de-DE', Gender: 'Female', FriendlyName: 'Katja' },
    ];
  };
  const first = await listVoices({ refresh: true }, { getJson });
  assert.equal(first.ok, true);
  assert.deepEqual(first.voices.map((voice) => voice.name), ['de-DE-KatjaNeural', 'en-US-GuyNeural']);
  assert.deepEqual(first.voices[1].styles, ['Passion']);
  await listVoices({}, { getJson });
  assert.equal(calls, 1);
});
