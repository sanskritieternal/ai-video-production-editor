const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const { EventEmitter } = require('node:events');
const { Readable } = require('node:stream');
const os = require('node:os');
const path = require('node:path');
const core = require('./local-voice-core');
const { createModelStore } = require('./local-models');
const { createLocalWhisper, _test } = require('./local-whisper');

const ARCHIVE = Buffer.from('pretend this is the whisper base archive');
const PACK = {
  ...core.WHISPER,
  needBytes: 1000,
  bytes: ARCHIVE.length,
  items: [{ ...core.WHISPER.items[0], url: 'https://github.com/k2-fsa/test/releases/download/asr/w.tar.bz2', bytes: ARCHIVE.length, sha256: crypto.createHash('sha256').update(ARCHIVE).digest('hex') }],
};

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'lw-test-'));
const fakeGet = (url, _options, callback) => {
  const request = new EventEmitter();
  setImmediate(() => {
    const response = Readable.from([ARCHIVE], { objectMode: false });
    response.statusCode = 200;
    response.headers = {};
    callback(response);
  });
  return request;
};
/** Lays out the archive as the real one is, but only with the members it was asked for. */
const tarCalls = [];
const fakeTar = async (_archive, dest, _signal, members = []) => {
  tarCalls.push(members);
  const top = path.join(dest, 'sherpa-onnx-whisper-base');
  await fsp.mkdir(top, { recursive: true });
  const names = members.length ? members.map((member) => path.basename(member)) : ['base-encoder.onnx', 'base-decoder.onnx', 'base-encoder.int8.onnx', 'base-decoder.int8.onnx', 'base-tokens.txt'];
  for (const name of names) await fsp.writeFile(path.join(top, name), 'x');
};
const fakeWorker = (log, reply) => () => {
  const child = new EventEmitter();
  child.kill = () => { log.killed = (log.killed || 0) + 1; setImmediate(() => child.emit('exit', 0)); };
  child.postMessage = (message) => { log.requests.push(message); setImmediate(() => child.emit('message', { id: message.id, ...reply(message) })); };
  return child;
};
const floats = (n) => new Float32Array(n).fill(0.1);

const make = async (reply, over = {}) => {
  const userData = tempDir();
  const log = { requests: [] };
  const store = createModelStore({ userDataPath: userData, get: fakeGet, runTar: fakeTar, freeBytes: async () => 10 ** 12, platform: 'linux', existsSync: () => false });
  const whisper = createLocalWhisper({ store, forkWorker: fakeWorker(log, reply || (() => ({ ok: true, text: 'hello there', lang: 'en' }))), workerFile: 'w.js', pack: PACK, ...over });
  return { whisper, store, userData, log, cleanup: () => fs.rmSync(userData, { recursive: true, force: true }) };
};
const installed = async (made) => {
  await made.store.setFolder({ dir: path.join(made.userData, 'models') });
  assert.equal((await made.whisper.startInstall()).ok, true);
};

test('the model pack names only the int8 files and unpacks only those', async () => {
  assert.deepEqual(core.WHISPER.files, ['base-encoder.int8.onnx', 'base-decoder.int8.onnx', 'base-tokens.txt']);
  assert.equal(core.WHISPER.items[0].members.length, 3);
  assert.ok(core.WHISPER.items[0].members.every((member) => member.startsWith('sherpa-onnx-whisper-base/')));
  assert.match(core.WHISPER.items[0].sha256, /^[0-9a-f]{64}$/);
  assert.equal(core.WHISPER.items[0].bytes, 207557382);
  const made = await make();
  try {
    tarCalls.length = 0;
    await installed(made);
    assert.deepEqual(tarCalls[0], PACK.items[0].members, 'the member list reached the unpacking');
    const state = await made.store.packState(PACK);
    assert.equal(state.installed, true, `missing: ${state.missing}`);
    assert.deepEqual(fs.readdirSync(path.join(made.userData, 'models', PACK.id)).sort(), ['.installed.json', 'base-decoder.int8.onnx', 'base-encoder.int8.onnx', 'base-tokens.txt']);
  } finally { made.cleanup(); }
});

test('a stretch of speech is checked before the worker is asked', () => {
  const { checkTranscribeRequest, LIMITS } = _test;
  assert.equal(checkTranscribeRequest(null).ok, false);
  assert.match(checkTranscribeRequest({ samples: [1, 2], rate: 16000 }).error, /no sound/);
  assert.match(checkTranscribeRequest({ samples: floats(100), rate: 100 }).error, /sample rate/);
  assert.match(checkTranscribeRequest({ samples: floats(16000 * 31), rate: 16000 }).error, /at most 30 seconds/);
  assert.match(checkTranscribeRequest({ samples: floats(16000), rate: 16000, language: 'english!' }).error, /not a language code/);
  const good = checkTranscribeRequest({ samples: floats(16000 * LIMITS.chunkSeconds), rate: 16000, language: 'HI' });
  assert.deepEqual([good.ok, good.language, good.seconds], [true, 'hi', 30]);
  assert.equal(checkTranscribeRequest({ samples: floats(16000), rate: 16000 }).language, '', 'no language: the model decides');
});

test('status says whether the model is installed, and transcribing before the install asks for it', async () => {
  const made = await make();
  try {
    const status = await made.whisper.status();
    assert.equal(status.installed, false);
    assert.equal(status.pack.bytes, PACK.bytes);
    assert.equal(status.limits.chunkSeconds, 30);
    const refused = await made.whisper.transcribe({ samples: floats(16000), rate: 16000 });
    assert.equal(refused.needsInstall, true);
    assert.equal(made.log.requests.length, 0, 'the worker was not started');
  } finally { made.cleanup(); }
});

test('what Whisper heard in a stretch comes back with its language, and the request carries the model folder and language', async () => {
  const made = await make((message) => ({ ok: true, text: message.language === 'hi' ? 'namaste' : 'hello there', lang: message.language || 'en' }));
  try {
    await installed(made);
    const result = await made.whisper.transcribe({ samples: floats(16000 * 5), rate: 16000 });
    assert.deepEqual([result.ok, result.text, result.lang, result.seconds], [true, 'hello there', 'en', 5]);
    assert.equal(made.log.requests[0].type, 'transcribe');
    assert.ok(made.log.requests[0].modelDir.endsWith(PACK.id));
    assert.equal(made.log.requests[0].language, '');
    const hindi = await made.whisper.transcribe({ samples: floats(16000 * 5), rate: 16000, language: 'hi' });
    assert.equal(hindi.text, 'namaste');
    assert.equal(made.log.requests[1].language, 'hi');
    made.whisper.stopWorker();
    assert.equal(made.log.killed, 1);
  } finally { made.cleanup(); }
});

test('a worker failure reaches the caller as a sentence', async () => {
  const made = await make(() => ({ ok: false, error: "Cannot find module 'sherpa-onnx-node'" }));
  try {
    await installed(made);
    const result = await made.whisper.transcribe({ samples: floats(16000), rate: 16000 });
    assert.equal(result.ok, false);
    assert.match(result.error, /library is missing/);
  } finally { made.cleanup(); }
});

test('transcribing while a model is being installed is refused', async () => {
  const made = await make();
  try {
    await made.store.setFolder({ dir: path.join(made.userData, 'models') });
    const running = made.whisper.startInstall();
    await new Promise((resolve) => setImmediate(resolve));
    assert.match((await made.whisper.transcribe({ samples: floats(16000), rate: 16000 })).error, /still being installed/);
    await running;
  } finally { made.cleanup(); }
});

test('what Whisper wrote is cleaned without touching its letters', () => {
  const { cleanTranscript } = require('./local-voice-worker');
  assert.equal(cleanTranscript('  The morning train leaves the station at 6, and I would like a small biscuit.  '), 'The morning train leaves the station at 6, and I would like a small biscuit.');
  assert.equal(cleanTranscript('[BLANK_AUDIO]'), '');
  assert.equal(cleanTranscript('Hello [BLANK_AUDIO]   there\n again'), 'Hello there again');
  assert.equal(cleanTranscript('Please BLANK AUDIO: and UNDO it'), 'Please BLANK AUDIO: and UNDO it', 'only the marker in brackets goes, not the letters');
  assert.equal(cleanTranscript('नमस्ते दुनिया'), 'नमस्ते दुनिया');
  assert.equal(cleanTranscript(undefined), '');
});
