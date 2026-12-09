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
const { createLocalVoice, registerLocalVoiceIpc, _test } = require('./local-voice');

const ARCHIVE = Buffer.from('this stands in for the model archive');
const MODEL = { ...core.KOKORO, url: 'https://github.com/k2-fsa/test/releases/download/x/model.tar.bz2', bytes: ARCHIVE.length, sha256: crypto.createHash('sha256').update(ARCHIVE).digest('hex'), needBytes: 1000 };

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'lv-test-'));

/** A fake https.get: routes maps a URL to { status, headers, chunks } or { hang: true } (never ends until aborted). */
const fakeGet = (routes, seen = []) => (url, options, callback) => {
  const request = new EventEmitter();
  seen.push(String(url));
  setImmediate(() => {
    const route = routes[String(url)];
    if (!route) { request.emit('error', new Error(`no route for ${url}`)); return; }
    if (route.hang) {
      options.signal?.addEventListener('abort', () => request.emit('error', new Error('aborted')));
      return;
    }
    const response = Readable.from(route.chunks || [], { objectMode: false });
    response.statusCode = route.status || 200;
    response.headers = route.headers || {};
    callback(response);
  });
  return request;
};

/** A tar that makes the layout of the real archive instead of unpacking one. */
const fakeTar = async (_archive, dest) => {
  const dir = path.join(dest, MODEL.id);
  await fsp.mkdir(path.join(dir, 'dict'), { recursive: true });
  await fsp.mkdir(path.join(dir, 'espeak-ng-data'), { recursive: true });
  for (const file of MODEL.files) await fsp.writeFile(path.join(dir, file), 'x');
};

const make = (overrides = {}) => {
  const userData = tempDir();
  const events = [];
  const engine = createLocalVoice({
    userDataPath: userData, model: MODEL, platform: 'linux', existsSync: () => false, freeBytes: async () => 10 * 1024 * 1024 * 1024,
    forkWorker: () => { throw new Error('no worker in this test'); }, workerFile: 'worker.js', sendProgress: (event) => events.push(event),
    get: fakeGet({ [MODEL.url]: { chunks: [ARCHIVE.subarray(0, 10), ARCHIVE.subarray(10)], headers: { 'content-length': String(ARCHIVE.length) } } }),
    runTar: fakeTar, ...overrides,
  });
  const cleanup = () => fs.rmSync(userData, { recursive: true, force: true });
  return { engine, userData, events, cleanup };
};

test('a folder is a full path of plain text', () => {
  assert.equal(_test.checkFolderInput('D:\\models').ok, process.platform === 'win32');
  assert.equal(_test.checkFolderInput(path.resolve('models')).ok, true);
  assert.equal(_test.checkFolderInput('models').ok, false);
  assert.equal(_test.checkFolderInput('').ok, false);
  assert.equal(_test.checkFolderInput(42).ok, false);
  assert.equal(_test.checkFolderInput(`${path.resolve('a')}\u0000b`).ok, false);
  assert.equal(_test.checkFolderInput(path.resolve('x'.repeat(500))).ok, false);
});

test('the suggested folder is a second drive on Windows when there is one, else the app folder', () => {
  assert.equal(_test.suggestFolder({ userDataPath: '/data', platform: 'win32', existsSync: () => true }), 'D:\\ai-video-voice-models');
  assert.equal(_test.suggestFolder({ userDataPath: path.join('C:', 'data'), platform: 'win32', existsSync: () => false }), path.join('C:', 'data', 'voice-models'));
  assert.equal(_test.suggestFolder({ userDataPath: '/data', platform: 'linux', existsSync: () => true }), path.join('/data', 'voice-models'));
  // APP-482: a test editor never picks the owner's second drive.
  assert.equal(_test.suggestFolder({ userDataPath: path.join('C:', 'p'), platform: 'win32', existsSync: () => true, env: { STUDIO_USER_DATA_DIR: 'C:\\p' } }), path.join('C:', 'p', 'voice-models'));
  assert.equal(_test.suggestFolder({ userDataPath: path.join('C:', 'p'), platform: 'win32', existsSync: () => true, env: { STUDIO_PACKAGED_TEST: '1' } }), path.join('C:', 'p', 'voice-models'));
  assert.equal(_test.suggestFolder({ userDataPath: '/data', platform: 'win32', existsSync: () => true, env: {} }), 'D:\\ai-video-voice-models');
});

test('a fresh install reports the suggested folder and that nothing is installed', async () => {
  const { engine, userData, cleanup } = make();
  try {
    const status = await engine.status();
    assert.equal(status.ok, true);
    assert.equal(status.installed, false);
    assert.equal(status.folderChosen, false);
    assert.equal(status.modelsDir, path.join(userData, 'voice-models'));
    assert.equal(status.voices.length, core.VOICES.length);
    assert.equal(status.defaultHindiVoice, 'hf_alpha');
    assert.equal(status.model.bytes, MODEL.bytes);
    assert.ok(status.missing.length > 0);
  } finally { cleanup(); }
});

test('choosing a folder checks it can be written and keeps it', async () => {
  const { engine, userData, cleanup } = make();
  try {
    assert.equal((await engine.setFolder({ dir: 'relative/path' })).ok, false);
    const target = path.join(userData, 'chosen', 'models');
    const status = await engine.setFolder({ dir: target });
    assert.equal(status.modelsDir, target);
    assert.equal(status.folderChosen, true);
    assert.ok(fs.statSync(target).isDirectory());
    assert.deepEqual(fs.readdirSync(target), [], 'the write test leaves nothing behind');
    const file = path.join(userData, 'a-file');
    fs.writeFileSync(file, 'x');
    const refused = await engine.setFolder({ dir: path.join(file, 'inside') });
    assert.equal(refused.ok, false);
    assert.match(refused.error, /cannot write/);
    assert.equal((await engine.status()).modelsDir, target, 'a refused folder changes nothing');
  } finally { cleanup(); }
});

test('the install downloads, checks, unpacks and marks the model, telling the page each step', async () => {
  const { engine, userData, events, cleanup } = make();
  try {
    const modelsDir = path.join(userData, 'models');
    await engine.setFolder({ dir: modelsDir });
    const result = await engine.startInstall();
    assert.equal(result.ok, true);
    assert.equal(result.status.installed, true);
    assert.ok(fs.existsSync(path.join(modelsDir, MODEL.id, core.MARKER)));
    const marker = JSON.parse(fs.readFileSync(path.join(modelsDir, MODEL.id, core.MARKER), 'utf8'));
    assert.equal(marker.id, MODEL.id);
    assert.equal(marker.files[0].sha256, MODEL.sha256);
    assert.deepEqual(fs.readdirSync(modelsDir), [MODEL.id], 'the work folder and the archive are gone');
    const phases = events.map((event) => event.phase);
    assert.deepEqual([...new Set(phases)], ['download', 'verify', 'unpack', 'done']);
    assert.equal(events[0].total, MODEL.bytes);
    assert.equal((await engine.status()).installed, true);
  } finally { cleanup(); }
});

test('a download that does not match its checksum is not unpacked', async () => {
  const bad = Buffer.alloc(ARCHIVE.length, 'z');
  assert.equal(bad.length, ARCHIVE.length);
  let unpacked = false;
  const { engine, userData, events, cleanup } = make({ get: fakeGet({ [MODEL.url]: { chunks: [bad] } }), runTar: async () => { unpacked = true; } });
  try {
    const modelsDir = path.join(userData, 'models');
    await engine.setFolder({ dir: modelsDir });
    const result = await engine.startInstall();
    assert.equal(result.ok, false);
    assert.match(result.error, /checksum/);
    assert.equal(unpacked, false);
    assert.deepEqual(fs.readdirSync(modelsDir), []);
    assert.equal(events.at(-1).phase, 'error');
    assert.equal((await engine.status()).installed, false);
  } finally { cleanup(); }
});

test('a download of the wrong size is refused', async () => {
  const { engine, userData, cleanup } = make({ get: fakeGet({ [MODEL.url]: { chunks: [ARCHIVE.subarray(0, 5)] } }) });
  try {
    await engine.setFolder({ dir: path.join(userData, 'models') });
    const result = await engine.startInstall();
    assert.equal(result.ok, false);
    assert.match(result.error, /bytes/);
  } finally { cleanup(); }
});

test('redirects are followed inside GitHub and refused anywhere else', async () => {
  const seen = [];
  const hop = 'https://release-assets.githubusercontent.com/abc';
  const ok = make({ get: fakeGet({ [MODEL.url]: { status: 302, headers: { location: hop } }, [hop]: { chunks: [ARCHIVE] } }, seen) });
  try {
    await ok.engine.setFolder({ dir: path.join(ok.userData, 'models') });
    assert.equal((await ok.engine.startInstall()).ok, true);
    assert.deepEqual(seen, [MODEL.url, hop]);
  } finally { ok.cleanup(); }
  const evil = make({ get: fakeGet({ [MODEL.url]: { status: 302, headers: { location: 'https://evil.example.com/model.tar.bz2' } } }) });
  try {
    await evil.engine.setFolder({ dir: path.join(evil.userData, 'models') });
    const result = await evil.engine.startInstall();
    assert.equal(result.ok, false);
    assert.match(result.error, /evil\.example\.com.*does not accept/);
  } finally { evil.cleanup(); }
  const plain = make({ get: fakeGet({ [MODEL.url]: { status: 302, headers: { location: 'http://github.com/model.tar.bz2' } } }) });
  try {
    await plain.engine.setFolder({ dir: path.join(plain.userData, 'models') });
    assert.equal((await plain.engine.startInstall()).ok, false, 'plain http is refused');
  } finally { plain.cleanup(); }
  const missing = make({ get: fakeGet({ [MODEL.url]: { status: 404 } }) });
  try {
    await missing.engine.setFolder({ dir: path.join(missing.userData, 'models') });
    assert.match((await missing.engine.startInstall()).error, /HTTP 404/);
  } finally { missing.cleanup(); }
});

test('the install can be canceled, and a second one cannot start at the same time', async () => {
  const { engine, userData, cleanup } = make({ get: fakeGet({ [MODEL.url]: { hang: true } }) });
  try {
    const modelsDir = path.join(userData, 'models');
    await engine.setFolder({ dir: modelsDir });
    const running = engine.startInstall();
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal((await engine.startInstall()).ok, false);
    assert.equal((await engine.setFolder({ dir: path.join(userData, 'other') })).ok, false, 'the folder cannot change mid-install');
    assert.equal(engine.cancelInstall().ok, true);
    const result = await running;
    assert.equal(result.ok, false);
    assert.equal(result.canceled, true);
    assert.deepEqual(fs.readdirSync(modelsDir), []);
    assert.equal(engine.cancelInstall().ok, false, 'nothing is running any more');
  } finally { cleanup(); }
});

test('the install stops first when the drive has too little room', async () => {
  let asked = false;
  const { engine, userData, cleanup } = make({ freeBytes: async () => 10, get: () => { asked = true; throw new Error('should not download'); } });
  try {
    await engine.setFolder({ dir: path.join(userData, 'models') });
    const result = await engine.startInstall();
    assert.equal(result.ok, false);
    assert.match(result.error, /not enough room/);
    assert.equal(asked, false);
  } finally { cleanup(); }
});

// ---- the worker --------------------------------------------------------------------------------------------------------------

/** A fake worker process: answers 'speak' with a WAV of one second per piece, and records what it was asked. */
const fakeWorker = (log, behaviour = {}) => () => {
  const child = new EventEmitter();
  child.kill = () => { log.killed = (log.killed || 0) + 1; setImmediate(() => child.emit('exit', 0)); };
  child.postMessage = (message) => {
    log.requests.push(message);
    if (behaviour.silent) return;
    setImmediate(() => {
      if (behaviour.error) { child.emit('message', { id: message.id, ok: false, error: behaviour.error }); return; }
      const wav = core.encodeWav16(new Float32Array(24000).fill(0.25), 24000);
      child.emit('message', { id: message.id, ok: true, bytes: new Uint8Array(wav.buffer, wav.byteOffset, wav.byteLength), seconds: 1, sampleRate: 24000 });
    });
  };
  log.children = (log.children || 0) + 1;
  return child;
};

const installed = async (engine, userData) => {
  await engine.setFolder({ dir: path.join(userData, 'models') });
  assert.equal((await engine.startInstall()).ok, true);
};

test('speaking before the install says so and does not start the worker', async () => {
  const log = { requests: [] };
  const { engine, cleanup } = make({ forkWorker: fakeWorker(log) });
  try {
    const result = await engine.synthesize({ text: 'Hello', voice: 'af_heart' });
    assert.equal(result.ok, false);
    assert.equal(result.needsInstall, true);
    assert.equal(log.children, undefined);
    assert.equal((await engine.synthesize({ text: '' })).ok, false);
  } finally { cleanup(); }
});

test('a short text is one request to the worker, with the voice id and the speed', async () => {
  const log = { requests: [] };
  const { engine, userData, cleanup } = make({ forkWorker: fakeWorker(log) });
  try {
    await installed(engine, userData);
    const result = await engine.synthesize({ text: 'नमस्ते दुनिया।', voice: 'hm_omega', rate: 20 });
    assert.equal(result.ok, true);
    assert.equal(result.mimeType, 'audio/wav');
    assert.equal(result.seconds, 1);
    assert.equal(log.requests.length, 1);
    assert.deepEqual(log.requests[0].voice, { sid: 33, language: 'hi' });
    assert.equal(log.requests[0].speed, 1.2);
    assert.equal(log.requests[0].modelDir, core.modelDirOf(path.join(userData, 'models')));
    assert.equal(Buffer.from(result.bytes).toString('ascii', 0, 4), 'RIFF');
    await engine.stopWorker();
  } finally { cleanup(); }
});

test('a long text is spoken in pieces, one at a time, and joined into one file', async () => {
  const log = { requests: [] };
  const { engine, userData, cleanup } = make({ forkWorker: fakeWorker(log) });
  try {
    await installed(engine, userData);
    const text = Array.from({ length: 5 }, (_value, index) => `Sentence number ${index} ${'word '.repeat(70)}.`).join(' ');
    const result = await engine.synthesize({ text, voice: 'af_heart' });
    assert.equal(result.ok, true);
    assert.ok(log.requests.length >= 5);
    assert.ok(log.requests.every((request) => [...request.text].length <= core.PIECE_CHARS));
    assert.equal(log.children, 1, 'one worker serves all the pieces');
    const wav = Buffer.from(result.bytes);
    const gap = Math.round(24000 * 0.12);
    assert.equal(wav.readUInt32LE(40), (log.requests.length * 24000 + (log.requests.length - 1) * gap) * 2);
    assert.equal(result.seconds, log.requests.length);
    await engine.stopWorker();
  } finally { cleanup(); }
});

test('what the worker says went wrong reaches the page as a sentence', async () => {
  const log = { requests: [] };
  const { engine, userData, cleanup } = make({ forkWorker: fakeWorker(log, { error: "Cannot find module 'sherpa-onnx-node'" }) });
  try {
    await installed(engine, userData);
    const result = await engine.synthesize({ text: 'Hello' });
    assert.equal(result.ok, false);
    assert.match(result.error, /library is missing/);
  } finally { cleanup(); }
  assert.match(_test.friendlyWorkerError('boom'), /^Local model failed: boom/);
});

test('a worker that does not answer is stopped and the next request starts a new one', async () => {
  const log = { requests: [] };
  const { engine, userData, cleanup } = make({ forkWorker: fakeWorker(log, { silent: true }), pieceTimeoutMs: 40 });
  try {
    await installed(engine, userData);
    const result = await engine.synthesize({ text: 'Hello' });
    assert.equal(result.ok, false);
    assert.match(result.error, /did not answer in time/);
    assert.equal(log.killed, 1);
    assert.equal(engine._state().host, false);
    await engine.synthesize({ text: 'Again' });
    assert.equal(log.children, 2);
  } finally { cleanup(); }
});

test('the worker is stopped when it has been idle, and by hand', async () => {
  const timers = [];
  const log = { requests: [] };
  const { engine, userData, cleanup } = make({
    forkWorker: fakeWorker(log),
    setTimer: (fn, ms) => { const timer = { fn, ms, cleared: false, unref() {} }; timers.push(timer); return timer; },
    clearTimer: (timer) => { if (timer) timer.cleared = true; },
    idleMs: 12345,
  });
  try {
    await installed(engine, userData);
    assert.equal((await engine.synthesize({ text: 'Hello' })).ok, true);
    const idle = timers.filter((timer) => timer.ms === 12345 && !timer.cleared).at(-1);
    assert.ok(idle, 'an idle timer is waiting');
    assert.equal(log.killed, undefined);
    idle.fn();
    assert.equal(log.killed, 1);
    assert.equal((await engine.synthesize({ text: 'Hello' })).ok, true);
    assert.equal(log.children, 2);
    engine.stopWorker();
    assert.equal(log.killed, 2);
  } finally { cleanup(); }
});

test('a worker that exits takes its waiting requests with it', async () => {
  const log = { requests: [] };
  const worker = fakeWorker(log, { silent: true });
  let child;
  const { engine, userData, cleanup } = make({ forkWorker: (file) => { child = worker(file); return child; } });
  try {
    await installed(engine, userData);
    const speaking = engine.synthesize({ text: 'Hello' });
    await new Promise((resolve) => setTimeout(resolve, 20));
    child.emit('exit', 3);
    const result = await speaking;
    assert.equal(result.ok, false);
    assert.match(result.error, /stopped \(exit code 3\)/);
  } finally { cleanup(); }
});

test('speaking while the model is being installed is refused', async () => {
  const { engine, userData, cleanup } = make({ get: fakeGet({ [MODEL.url]: { hang: true } }) });
  try {
    await engine.setFolder({ dir: path.join(userData, 'models') });
    const running = engine.startInstall();
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.match((await engine.synthesize({ text: 'Hello' })).error, /still being installed/);
    engine.cancelInstall();
    await running;
  } finally { cleanup(); }
});

// ---- the IPC ---------------------------------------------------------------------------------------------------------------

test('the IPC channels are registered and answer', async () => {
  const handlers = {};
  const ipcMain = { handle: (channel, handler) => { handlers[channel] = handler; } };
  const userData = tempDir();
  try {
    registerLocalVoiceIpc(ipcMain, { getUserDataPath: () => userData, forkWorker: () => { throw new Error('unused'); }, workerFile: 'w.js', freeBytes: async () => null, platform: 'linux', existsSync: () => false });
    assert.deepEqual(Object.keys(handlers).sort(), ['localVoice:cancelInstall', 'localVoice:chooseFolder', 'localVoice:install', 'localVoice:setFolder', 'localVoice:status', 'localVoice:stop', 'localVoice:synthesize']);
    const status = await handlers['localVoice:status']({});
    assert.equal(status.installed, false);
    assert.equal((await handlers['localVoice:chooseFolder']({})).ok, false, 'no dialog was given');
    assert.equal((await handlers['localVoice:setFolder']({}, undefined)).ok, false);
    assert.equal((await handlers['localVoice:synthesize']({}, { text: 'hi' })).needsInstall, true);
  } finally { fs.rmSync(userData, { recursive: true, force: true }); }
});

test('the chosen folder comes from the dialog and a cancel changes nothing', async () => {
  const handlers = {};
  const ipcMain = { handle: (channel, handler) => { handlers[channel] = handler; } };
  const userData = tempDir();
  const picked = path.join(userData, 'picked');
  let answer = { canceled: true, filePaths: [] };
  try {
    registerLocalVoiceIpc(ipcMain, {
      getUserDataPath: () => userData, forkWorker: () => null, workerFile: 'w.js', freeBytes: async () => null, platform: 'linux', existsSync: () => false,
      dialog: { showOpenDialog: async () => answer }, getWindow: () => undefined,
    });
    assert.equal((await handlers['localVoice:chooseFolder']({})).canceled, true);
    assert.equal((await handlers['localVoice:status']({})).folderChosen, false);
    answer = { canceled: false, filePaths: [picked] };
    const status = await handlers['localVoice:chooseFolder']({});
    assert.equal(status.modelsDir, picked);
    assert.equal(status.folderChosen, true);
  } finally { fs.rmSync(userData, { recursive: true, force: true }); }
});
