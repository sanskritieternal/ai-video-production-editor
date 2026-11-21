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

// A text message in the shape the service really sends (captured 2026-11-21).
const metadataMessage = (entries) => `X-RequestId:abc\r\nContent-Type:application/json; charset=utf-8\r\nPath:audio.metadata\r\n\r\n${JSON.stringify({ Metadata: entries })}`;
const wordEntry = (text, offset, duration) => ({ Type: 'WordBoundary', Data: { Offset: offset, Duration: duration, text: { Text: text, Length: text.length, BoundaryType: 'WordBoundary' } } });
const sentenceEntry = (text, offset, duration) => ({ Type: 'SentenceBoundary', Data: { Offset: offset, Duration: duration, text: { Text: text, Length: text.length, BoundaryType: 'SentenceBoundary' } } });

test('word and sentence boundaries are read in seconds, from 100-nanosecond ticks', () => {
  const found = _test.parseBoundaryMessage(metadataMessage([sentenceEntry('Hello there.', 1000000, 16500000), wordEntry('Hello', 1000000, 3875000)]));
  assert.deepEqual(found, [
    { kind: 'sentence', text: 'Hello there.', start: 0.1, end: 1.75 },
    { kind: 'word', text: 'Hello', start: 0.1, end: 0.4875 },
  ]);
});

test('boundary parsing ignores other messages, broken JSON and incomplete entries, and unescapes XML text', () => {
  assert.deepEqual(_test.parseBoundaryMessage('Path:turn.start\r\n\r\n{}'), []);
  assert.deepEqual(_test.parseBoundaryMessage('Path:audio.metadata\r\n\r\n{not json'), []);
  assert.deepEqual(_test.parseBoundaryMessage('Path:audio.metadata with no body'), []);
  const found = _test.parseBoundaryMessage(metadataMessage([
    wordEntry('Tom &amp; Jerry', 0, 5000000), { Type: 'Other', Data: {} }, { Type: 'WordBoundary', Data: { Offset: 'x', Duration: 1, text: { Text: 'bad' } } }, wordEntry('', 0, 1),
    wordEntry('&lt;ok&gt; &#39;q&#39; &#x41;', 5000000, 1000000),
  ]));
  assert.deepEqual(found.map((entry) => entry.text), ['Tom & Jerry', "<ok> 'q' A"]);
});

class TimedSocket extends EventEmitter {
  constructor(url, options) {
    super();
    TimedSocket.requests = TimedSocket.requests || [];
    TimedSocket.config = TimedSocket.config || [];
    TimedSocket.config.push(options);
    setImmediate(() => this.emit('open'));
  }
  send(message) {
    const text = String(message);
    if (text.includes('Path:speech.config')) TimedSocket.configMessage = text;
    if (!text.includes('Path:ssml')) return;
    const header = Buffer.from('Path:audio\r\n');
    // Each request answers with 6000 bytes of audio (one second) and the same two words.
    setImmediate(() => {
      this.emit('message', Buffer.from(metadataMessage([wordEntry('one', 1000000, 3000000), wordEntry('two', 5000000, 2000000)])), false);
      this.emit('message', Buffer.concat([Buffer.from([0, header.length]), header, Buffer.alloc(6000, 7)]), true);
      this.emit('message', Buffer.from('Path:turn.end\r\n\r\n{}'), false);
    });
  }
  close() {}
}

test('the request asks the service for word and sentence boundaries', async () => {
  await synthesize({ text: 'One two.', voice: 'en-US-AriaNeural' }, { WebSocketImpl: TimedSocket });
  assert.match(TimedSocket.configMessage, /"sentenceBoundaryEnabled":"true"/);
  assert.match(TimedSocket.configMessage, /"wordBoundaryEnabled":"true"/);
});

test('synthesize returns the time of every word, and long text keeps them in order across chunks', async () => {
  const single = await synthesize({ text: 'One two.', voice: 'en-US-AriaNeural' }, { WebSocketImpl: TimedSocket });
  assert.equal(single.ok, true);
  assert.deepEqual(single.timings.words, [{ text: 'one', start: 0.1, end: 0.4 }, { text: 'two', start: 0.5, end: 0.7 }]);
  assert.deepEqual(single.timings.sentences, []);
  // Two chunks: the second chunk's times start after the first chunk's audio (6000 bytes = 1 s at 48 kbit/s).
  const long = `${'Sentence number one is here. '.repeat(120)}`.trim();
  const chunks = _test.splitText(long);
  assert.ok(chunks.length >= 2);
  const result = await synthesize({ text: long, voice: 'en-US-AriaNeural' }, { WebSocketImpl: TimedSocket });
  assert.equal(result.ok, true);
  assert.equal(result.timings.words.length, chunks.length * 2);
  assert.equal(result.timings.words[2].start, 1.1);
  assert.equal(result.timings.words[3].start, 1.5);
  assert.equal(result.timings.words[result.timings.words.length - 1].start, +(chunks.length - 1 + 0.5).toFixed(3));
  for (let i = 1; i < result.timings.words.length; i += 1) assert.ok(result.timings.words[i].start >= result.timings.words[i - 1].start);
});

test('a voice that sends no boundaries still returns its audio, with empty timings', async () => {
  const result = await synthesize({ text: 'Hello there.', voice: 'en-GB-SoniaNeural' }, { WebSocketImpl: FakeSocket });
  assert.equal(result.ok, true);
  assert.deepEqual(result.timings, { words: [], sentences: [] });
});
