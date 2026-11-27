const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const core = require('./local-voice-core');

test('the voice table has the model\'s own ids for English and Hindi', () => {
  const byId = Object.fromEntries(core.VOICES.map((voice) => [voice.id, voice]));
  assert.equal(byId.af_heart.sid, 3);
  assert.equal(byId.am_michael.sid, 16);
  assert.equal(byId.hf_alpha.sid, 31);
  assert.equal(byId.hm_psi.sid, 34);
  assert.equal(byId.hf_alpha.language, 'hi');
  assert.equal(byId.hf_alpha.locale, 'hi-IN');
  assert.equal(byId.bm_george.locale, 'en-GB');
  assert.equal(byId.af_heart.locale, 'en-US');
  assert.equal(byId.hm_omega.gender, 'Male');
  assert.equal(new Set(core.VOICES.map((voice) => voice.sid)).size, core.VOICES.length, 'every voice has its own id');
  assert.equal(core.VOICES.filter((voice) => voice.language === 'hi').length, 4);
  assert.ok(Object.isFrozen(core.VOICES));
});

test('the model is pinned by size and checksum', () => {
  assert.match(core.KOKORO.sha256, /^[0-9a-f]{64}$/);
  assert.equal(core.KOKORO.bytes, 132353410);
  assert.match(core.KOKORO.url, /^https:\/\/github\.com\/k2-fsa\/sherpa-onnx\/releases\/download\//);
});

test('a speed in percent becomes the model speed, kept in range', () => {
  assert.equal(core.speedFromRate(0), 1);
  assert.equal(core.speedFromRate(25), 1.25);
  assert.equal(core.speedFromRate(-50), 0.5);
  assert.equal(core.speedFromRate(-90), 0.5);
  assert.equal(core.speedFromRate(400), 2);
  assert.equal(core.speedFromRate('abc'), 1);
  assert.equal(core.speedFromRate(undefined), 1);
});

test('a request is checked before the worker is asked', () => {
  const good = core.checkSpeakRequest({ text: '  Hello   there\u0007 ', voice: 'hf_alpha', rate: 10 });
  assert.equal(good.ok, true);
  assert.equal(good.text, 'Hello there');
  assert.equal(good.voice.sid, 31);
  assert.equal(good.speed, 1.1);
  assert.equal(core.checkSpeakRequest({ text: 'Hi' }).voice.id, core.DEFAULT_VOICE);
  assert.equal(core.checkSpeakRequest({ text: '   ' }).ok, false);
  assert.equal(core.checkSpeakRequest(null).ok, false);
  assert.match(core.checkSpeakRequest({ text: 'Hi', voice: 'zz_nobody' }).error, /not one of the local voices/);
  assert.match(core.checkSpeakRequest({ text: 'a'.repeat(core.MAX_REQUEST_CHARS + 1) }).error, /too long/);
});

test('text is cut at the ends of sentences, Hindi included, and never past the limit', () => {
  assert.deepEqual(core.splitForSpeech('One. Two! Three?', 400), ['One. Two! Three?']);
  assert.deepEqual(core.splitForSpeech('One sentence here. Another sentence here.', 22), ['One sentence here.', 'Another sentence here.']);
  assert.deepEqual(core.splitForSpeech('यह पहला वाक्य है। यह दूसरा वाक्य है।', 20), ['यह पहला वाक्य है।', 'यह दूसरा वाक्य है।']);
  const long = `${'word '.repeat(300)}end.`;
  const pieces = core.splitForSpeech(long, 100);
  assert.ok(pieces.length > 10);
  assert.ok(pieces.every((piece) => [...piece].length <= 100), 'no piece is over the limit');
  assert.equal(pieces.join(' ').replace(/\s+/g, ' '), long.replace(/\s+/g, ' '));
  assert.deepEqual(core.splitForSpeech('   '), []);
  const noSpaces = core.splitForSpeech('x'.repeat(250), 100);
  assert.deepEqual(noSpaces.map((piece) => piece.length), [100, 100, 50]);
});

const samples = (count, value) => Float32Array.from({ length: count }, () => value);

test('the WAV file is mono 16-bit with the right header and clipped samples', () => {
  const wav = core.encodeWav16(Float32Array.from([0, 1, -1, 2, -2, NaN, 0.5]), 24000);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt16LE(34), 16);
  assert.equal(wav.readUInt32LE(40), 14);
  assert.equal(wav.length, 44 + 14);
  assert.equal(wav.readInt16LE(46), 32767);
  assert.equal(wav.readInt16LE(48), -32768);
  assert.equal(wav.readInt16LE(50), 32767, 'above 1 is clipped');
  assert.equal(wav.readInt16LE(52), -32768);
  assert.equal(wav.readInt16LE(54), 0, 'NaN becomes silence');
  assert.equal(wav.readInt16LE(56), 16384);
});

test('several WAV files join into one with a short silence between them', () => {
  const a = core.encodeWav16(samples(100, 0.5), 24000);
  const b = core.encodeWav16(samples(50, -0.5), 24000);
  const joined = core.joinWav16([a, b], 24000, 100);
  const gap = Math.round(24000 * 0.1);
  assert.equal(joined.readUInt32LE(40), (100 + gap + 50) * 2);
  assert.equal(joined.readUInt32LE(4), 36 + (100 + gap + 50) * 2);
  assert.equal(joined.length, 44 + (100 + gap + 50) * 2);
  assert.equal(joined.readInt16LE(44), 16384);
  assert.equal(joined.readInt16LE(44 + 100 * 2), 0, 'the gap is silent');
  assert.equal(joined.readInt16LE(44 + (100 + gap) * 2), -16384);
  assert.equal(core.joinWav16([a], 24000).readUInt32LE(40), 200, 'one file has no gap');
});

test('the installed state needs every file, both folders and the marker', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lv-core-'));
  try {
    assert.equal(core.readModelState(root).installed, false);
    const dir = core.modelDirOf(root);
    fs.mkdirSync(path.join(dir, 'dict'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'espeak-ng-data'), { recursive: true });
    for (const file of core.KOKORO.files) fs.writeFileSync(path.join(dir, file), 'x');
    const noMarker = core.readModelState(root);
    assert.equal(noMarker.installed, false);
    assert.deepEqual(noMarker.missing, [core.MARKER]);
    fs.writeFileSync(path.join(dir, core.MARKER), '{}');
    assert.equal(core.readModelState(root).installed, true);
    fs.rmSync(path.join(dir, 'voices.bin'));
    assert.deepEqual(core.readModelState(root).missing, ['voices.bin']);
    assert.equal(core.readModelState('').installed, false);
    assert.equal(core.readModelState(undefined).installed, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('the checksum of a file is read in chunks', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lv-sha-'));
  try {
    const file = path.join(root, 'a.bin');
    fs.writeFileSync(file, 'abc');
    assert.equal(await core.sha256File(file), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
