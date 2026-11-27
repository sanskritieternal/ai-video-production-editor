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
  const top = path.join(dest, members.length ? path.dirname(members[0]) : 'sherpa-onnx-whisper-base');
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
  assert.equal(core.WHISPER.items[0].sha256, '911b2083efd7c0dca2ac3b358b75222660dc09fb716d64fbfc417ba6c99ff3de');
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

// ---- three model sizes (base, small, turbo) -------------------------------------------------------------------------------------------------

const SMALL = {
  ...core.WHISPER_MODELS.small,
  needBytes: 1000,
  bytes: ARCHIVE.length,
  items: [{ ...core.WHISPER_MODELS.small.items[0], url: 'https://github.com/k2-fsa/test/releases/download/asr/s.tar.bz2', bytes: ARCHIVE.length, sha256: crypto.createHash('sha256').update(ARCHIVE).digest('hex') }],
};

test('the three models are named by size, each with its own int8 files, pinned checksum and download size', () => {
  assert.deepEqual(Object.keys(core.WHISPER_MODELS), ['base', 'small', 'turbo']);
  assert.equal(core.WHISPER, core.WHISPER_MODELS.base, 'the first model keeps its old name');
  const ids = new Set();
  for (const [key, model] of Object.entries(core.WHISPER_MODELS)) {
    ids.add(model.id);
    assert.equal(model.key, key);
    assert.deepEqual(model.files, [`${key}-encoder.int8.onnx`, `${key}-decoder.int8.onnx`, `${key}-tokens.txt`]);
    assert.deepEqual(model.whisper, { encoder: `${key}-encoder.int8.onnx`, decoder: `${key}-decoder.int8.onnx`, tokens: `${key}-tokens.txt` });
    assert.ok(model.items[0].members.every((member) => member.startsWith(`sherpa-onnx-whisper-${key}/`)), `${key}: only its own files are unpacked`);
    assert.match(model.items[0].url, new RegExp(`^https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-${key}\\.tar\\.bz2$`));
    assert.match(model.items[0].sha256, /^[0-9a-f]{64}$/, `${key}: the checksum is a measured one, not a placeholder`);
    assert.ok(model.bytes > 100 * 1024 * 1024 && model.needBytes > model.bytes, `${key}: room is asked for beyond the download`);
  }
  assert.equal(ids.size, 3, 'each model has its own folder id');
});

test('status lists every model, and installing one leaves the others alone', async () => {
  const made = await make(undefined, { pack: undefined, packs: { base: PACK, small: SMALL } });
  try {
    await made.store.setFolder({ dir: path.join(made.userData, 'models') });
    const before = await made.whisper.status();
    assert.deepEqual(before.models.map((model) => [model.key, model.installed]), [['base', false], ['small', false]]);
    assert.equal(before.installed, false, 'the old field is about base');
    tarCalls.length = 0;
    const result = await made.whisper.startInstall({ model: 'small' });
    assert.equal(result.ok, true);
    assert.deepEqual(tarCalls[0], SMALL.items[0].members);
    assert.deepEqual(result.status.models.map((model) => [model.key, model.installed]), [['base', false], ['small', true]]);
    assert.equal(result.status.installed, false, 'base is still not installed');
    assert.equal(fs.existsSync(path.join(made.userData, 'models', PACK.id)), false);
  } finally { made.cleanup(); }
});

test('installing without a name installs base, and an unknown name is refused before anything is downloaded', async () => {
  const made = await make(undefined, { pack: undefined, packs: { base: PACK, small: SMALL } });
  try {
    await made.store.setFolder({ dir: path.join(made.userData, 'models') });
    tarCalls.length = 0;
    const refused = await made.whisper.startInstall({ model: 'huge' });
    assert.equal(refused.ok, false);
    assert.match(refused.error, /no model called "huge"/);
    assert.equal((await made.whisper.startInstall({ model: '__proto__' })).ok, false);
    assert.equal((await made.whisper.startInstall({ model: 'constructor' })).ok, false);
    assert.equal(tarCalls.length, 0);
    assert.equal((await made.whisper.startInstall()).ok, true);
    assert.equal((await made.whisper.status()).models.find((model) => model.key === 'base').installed, true);
  } finally { made.cleanup(); }
});

test('a clip is transcribed with the model that was asked for, using that model\'s own files', async () => {
  const made = await make((message) => ({ ok: true, text: `heard with ${message.files.encoder}`, lang: 'hi' }), { pack: undefined, packs: { base: PACK, small: SMALL } });
  try {
    await made.store.setFolder({ dir: path.join(made.userData, 'models') });
    assert.equal((await made.whisper.startInstall({ model: 'small' })).ok, true);
    const withBase = await made.whisper.transcribe({ samples: floats(16000), rate: 16000 });
    assert.equal(withBase.needsInstall, true, 'no model named means base, and base is not installed');
    assert.match(withBase.error, /Whisper base/);
    assert.equal(made.log.requests.length, 0);
    const result = await made.whisper.transcribe({ samples: floats(16000), rate: 16000, model: 'small', language: 'hi' });
    assert.deepEqual([result.ok, result.text, result.model, result.lang], [true, 'heard with small-encoder.int8.onnx', 'small', 'hi']);
    assert.ok(made.log.requests[0].modelDir.endsWith(SMALL.id));
    assert.deepEqual(made.log.requests[0].files, { encoder: 'small-encoder.int8.onnx', decoder: 'small-decoder.int8.onnx', tokens: 'small-tokens.txt' });
    assert.match((await made.whisper.transcribe({ samples: floats(16000), rate: 16000, model: 'turbo' })).error, /no model called "turbo"/);
  } finally { made.cleanup(); }
});

// ---- the transcription reads on the newer library ---------------------------------------------------------------------------------------------

test('Whisper reads on the newer library with a token limit that does not cut Hindi short; the main build is never loaded beside it', () => {
  const worker = require('./local-voice-worker');
  const log = [];
  const stream = { acceptWaveform() {}, setOption: (key, value) => log.push([key, value]) };
  const recognizer = { createStream: () => stream, decode() {}, getResult: () => ({ text: ' [BLANK_AUDIO] नमस्ते   दुनिया ', lang: 'hi' }) };
  worker._test.setRequire((name) => {
    log.push(['library', name]);
    return { OfflineRecognizer: function Recognizer(config) { log.push(['language', config.modelConfig.whisper.language]); return recognizer; } };
  });
  try {
    const files = { encoder: 'small-encoder.int8.onnx', decoder: 'small-decoder.int8.onnx', tokens: 'small-tokens.txt' };
    const reply = worker.handle({ id: 1, type: 'transcribe', modelDir: 'D:/models/whisper-small', files, samples: new Float32Array(16000), rate: 16000, language: 'hi', threads: 2 });
    assert.deepEqual(reply, { id: 1, ok: true, text: 'नमस्ते दुनिया', lang: 'hi' });
    assert.deepEqual(log.filter(([key]) => key === 'library'), [['library', '@whisper/sherpa-onnx-node']], 'only the newer build was loaded for transcribing');
    assert.deepEqual(log.find(([key]) => key === 'language'), ['language', 'hi']);
    assert.deepEqual(log.find(([key]) => key === 'max_tokens_per_second'), ['max_tokens_per_second', String(worker.WHISPER_TOKENS_PER_SECOND)]);
    assert.ok(worker.WHISPER_TOKENS_PER_SECOND >= 20, 'more than the library default of 6, which cuts a Hindi sentence after its first words');
    assert.equal(worker.handle({ id: 2, type: 'ping' }).ok, false, 'a worker that reads with the newer build does not also load the main one');
    assert.deepEqual(log.filter(([key]) => key === 'library').map(([, name]) => name), ['@whisper/sherpa-onnx-node'], 'only the newer build was ever loaded in it');
  } finally {
    worker._test.setRequire((name) => require(name)); // eslint-disable-line global-require, import/no-dynamic-require
  }
});

test('a worker holds one build of the library only: the two share DLL names and cannot live in one process', () => {
  const worker = require('./local-voice-worker');
  const stand = { OfflineRecognizer: function Recognizer() { return { createStream: () => ({ acceptWaveform() {}, setOption() {} }), decode() {}, getResult: () => ({ text: 'x', lang: 'en' }) }; } };
  worker._test.setRequire(() => stand);
  try {
    assert.equal(worker.handle({ id: 1, type: 'ping' }).ok, true, 'the voices and speaker models load the main build');
    const refused = worker.handle({ id: 2, type: 'transcribe', modelDir: 'D:/m', files: { encoder: 'e', decoder: 'd', tokens: 't' }, samples: new Float32Array(160), rate: 16000, language: '', threads: 2 });
    assert.equal(refused.ok, false, 'the same worker is not asked for the transcription build as well');
    assert.match(refused.error, /already holds the other build/);
    worker._test.setRequire(() => stand);
    assert.equal(worker.handle({ id: 3, type: 'transcribe', modelDir: 'D:/m', files: { encoder: 'e', decoder: 'd', tokens: 't' }, samples: new Float32Array(160), rate: 16000, language: '', threads: 2 }).ok, true);
    const other = worker.handle({ id: 4, type: 'ping' });
    assert.equal(other.ok, false, 'and a worker that reads with the transcription build does not load the main one');
    assert.match(other.error, /already holds the other build/);
  } finally {
    worker._test.setRequire((name) => require(name)); // eslint-disable-line global-require, import/no-dynamic-require
  }
});

test('both sherpa-onnx builds are in the manifest and are unpacked from the app archive', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.match(manifest.dependencies['sherpa-onnx-node'], /^1\.12\.\d+$/, 'the voices and speaker models stay on the build they were checked with');
  assert.match(manifest.dependencies['@whisper/sherpa-onnx-node'], /^npm:sherpa-onnx-node@2\.\d+\.\d+$/, 'the transcription reads on the newer build, installed under its own name');
  assert.ok(manifest.build.asarUnpack.includes('node_modules/sherpa-onnx-*/**'), 'the native files of the voices and speaker models are unpacked');
  assert.ok(manifest.build.asarUnpack.includes('node_modules/@whisper/**'), 'and those of the newer build, which sits under its own scope');
  assert.match(require('./local-worker-host').friendlyWorkerError("Cannot find module '@whisper/sherpa-onnx-node'"), /library is missing/);
  assert.match(require('./local-worker-host').friendlyWorkerError("Cannot find module 'sherpa-onnx-node'"), /library is missing/);
});

// ---- the 2.x native files are made part of their package, so the app has one package called sherpa-onnx-win-x64 --------------------------------

test('prepare-whisper-lib moves the native files of the newer build into its package and removes the nested copy, and can be run again', () => {
  const { prepareWhisperLib } = require('../scripts/prepare-whisper-lib.cjs');
  const root = tempDir();
  try {
    const packageDir = path.join(root, '@whisper', 'sherpa-onnx-node');
    const nested = path.join(packageDir, 'node_modules', 'sherpa-onnx-win-x64');
    fs.mkdirSync(nested, { recursive: true });
    fs.writeFileSync(path.join(packageDir, 'addon.js'), '// the package\'s own loader');
    for (const [name, text] of [['sherpa-onnx.node', 'native'], ['sherpa-onnx-c-api.dll', 'api'], ['onnxruntime.dll', 'ort'], ['package.json', '{}'], ['index.js', 'x'], ['README.md', 'r']]) fs.writeFileSync(path.join(nested, name), text);
    // a package that is not a native one is left alone, and so is everything not under node_modules
    fs.mkdirSync(path.join(packageDir, 'node_modules', 'left-pad'), { recursive: true });
    const moved = prepareWhisperLib(packageDir).sort();
    assert.deepEqual(moved, ['onnxruntime.dll', 'sherpa-onnx-c-api.dll', 'sherpa-onnx.node']);
    assert.equal(fs.readFileSync(path.join(packageDir, 'sherpa-onnx.node'), 'utf8'), 'native');
    assert.deepEqual(fs.readdirSync(packageDir).sort(), ['addon.js', 'onnxruntime.dll', 'sherpa-onnx-c-api.dll', 'sherpa-onnx.node'], 'the package.json and index.js of the native package are not copied over the package\'s own files');
    assert.equal(fs.existsSync(path.join(packageDir, 'node_modules')), false, 'no nested package of that name is left for electron-builder to confuse with the other build');
    assert.deepEqual(prepareWhisperLib(packageDir), [], 'run again, it does nothing');
    assert.equal(fs.readFileSync(path.join(packageDir, 'sherpa-onnx.node'), 'utf8'), 'native', 'and keeps what it moved');
    assert.deepEqual(prepareWhisperLib(path.join(root, 'no-such-package')), [], 'a package that is not installed is no error');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('the manifest runs prepare-whisper-lib after an install and before a build', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.match(manifest.scripts.postinstall, /prepare-whisper-lib\.cjs/);
  assert.match(manifest.scripts.build, /^node scripts\/prepare-whisper-lib\.cjs && /);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'scripts', 'prepare-whisper-lib.cjs')));
});
