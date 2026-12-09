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
const { createLocalSpeaker, _test } = require('./local-speaker');

const sha = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');
const TAR = Buffer.from('pretend this is a tar.bz2 of the segmentation model');
const ONNX = Buffer.from('pretend this is the embedding model, a single onnx file');
const PACK = {
  ...core.SPEAKER,
  needBytes: 1000,
  bytes: TAR.length + ONNX.length,
  items: [
    { ...core.SPEAKER.items[0], url: 'https://github.com/k2-fsa/test/releases/download/a/seg.tar.bz2', bytes: TAR.length, sha256: sha(TAR) },
    { ...core.SPEAKER.items[1], url: 'https://github.com/k2-fsa/test/releases/download/b/emb%2B.onnx', bytes: ONNX.length, sha256: sha(ONNX) },
  ],
};

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'lm-test-'));
const fakeGet = (routes) => (url, _options, callback) => {
  const request = new EventEmitter();
  setImmediate(() => {
    const route = routes[String(url)];
    if (!route) { request.emit('error', new Error(`no route for ${url}`)); return; }
    const response = Readable.from(route.chunks, { objectMode: false });
    response.statusCode = route.status || 200;
    response.headers = route.headers || {};
    callback(response);
  });
  return request;
};
/** Unpacks "the segmentation tar" as the real one lays it out: a folder with model.onnx in it. */
const fakeTar = async (_archive, dest) => {
  const dir = path.join(dest, 'sherpa-onnx-pyannote-segmentation-3-0');
  await fsp.mkdir(dir, { recursive: true });
  await fsp.writeFile(path.join(dir, 'model.onnx'), 'x');
  await fsp.writeFile(path.join(dir, 'model.int8.onnx'), 'x');
};
const routes = () => ({ [PACK.items[0].url]: { chunks: [TAR] }, [PACK.items[1].url]: { chunks: [ONNX.subarray(0, 7), ONNX.subarray(7)] } });

const make = (over = {}) => {
  const userData = tempDir();
  const events = [];
  const store = createModelStore({ userDataPath: userData, sendProgress: (e) => events.push(e), get: fakeGet(routes()), runTar: fakeTar, freeBytes: async () => 10 ** 12, platform: 'linux', existsSync: () => false, ...over });
  return { store, userData, events, cleanup: () => fs.rmSync(userData, { recursive: true, force: true }) };
};

test('a pack of two files installs into its own folder, each file checked, the marker written last', async () => {
  const { store, userData, events, cleanup } = make();
  try {
    const modelsDir = path.join(userData, 'models');
    assert.equal((await store.setFolder({ dir: modelsDir })).ok, true);
    assert.equal((await store.packState(PACK)).installed, false);
    const result = await store.installPack(PACK);
    assert.equal(result.ok, true);
    const state = await store.packState(PACK);
    assert.equal(state.installed, true, `missing: ${state.missing}`);
    const dir = path.join(modelsDir, PACK.id);
    assert.ok(fs.existsSync(path.join(dir, 'sherpa-onnx-pyannote-segmentation-3-0', 'model.onnx')));
    assert.deepEqual(fs.readFileSync(path.join(dir, 'wespeaker_en_voxceleb_CAM++.onnx')), ONNX);
    const marker = JSON.parse(fs.readFileSync(path.join(dir, core.MARKER), 'utf8'));
    assert.deepEqual(marker.files.map((file) => file.sha256), [sha(TAR), sha(ONNX)]);
    assert.deepEqual(fs.readdirSync(modelsDir), [PACK.id], 'no work folder is left behind');
    assert.deepEqual([...new Set(events.map((e) => e.phase))], ['download', 'verify', 'unpack', 'done']);
    assert.ok(events.every((e) => e.modelId === PACK.id));
    assert.equal(events.find((e) => e.phase === 'download').total, TAR.length + ONNX.length);
    assert.equal(store.installing(), null);
  } finally { cleanup(); }
});

test('the second file failing its checksum leaves nothing installed', async () => {
  const wrong = Buffer.alloc(ONNX.length, 'q');
  const { store, userData, cleanup } = make({ get: fakeGet({ ...routes(), [PACK.items[1].url]: { chunks: [wrong] } }) });
  try {
    const modelsDir = path.join(userData, 'models');
    await store.setFolder({ dir: modelsDir });
    const result = await store.installPack(PACK);
    assert.equal(result.ok, false);
    assert.match(result.error, /pinned checksum/);
    assert.deepEqual(fs.readdirSync(modelsDir), []);
    assert.equal((await store.packState(PACK)).installed, false);
  } finally { cleanup(); }
});

test('a pack whose unpacked files lack one is refused', async () => {
  const { store, userData, cleanup } = make({ runTar: async (_a, dest) => { await fsp.mkdir(path.join(dest, 'sherpa-onnx-pyannote-segmentation-3-0'), { recursive: true }); } });
  try {
    await store.setFolder({ dir: path.join(userData, 'models') });
    const result = await store.installPack(PACK);
    assert.equal(result.ok, false);
    assert.match(result.error, /missing sherpa-onnx-pyannote-segmentation-3-0\/model\.onnx/);
  } finally { cleanup(); }
});

test('one install runs at a time across packs, and the folder is kept once an install worked', async () => {
  const { store, userData, cleanup } = make();
  try {
    await store.setFolder({ dir: path.join(userData, 'models') });
    const first = store.installPack(PACK);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(store.installing(), PACK.id);
    assert.match((await store.installPack(core.KOKORO)).error, /already running/);
    assert.match((await store.setFolder({ dir: path.join(userData, 'other') })).error, /Wait for the install/);
    assert.equal((await first).ok, true);
    const { dir, chosen } = await store.currentFolder();
    assert.equal(dir, path.join(userData, 'models'));
    assert.equal(chosen, true);
  } finally { cleanup(); }
});

// ---- the speaker tools on top ---------------------------------------------------------------------------------------------

const floats = (n, value = 0.1) => new Float32Array(n).fill(value);

test('the speaker requests are checked before the worker is asked', () => {
  const { checkEmbedRequest, checkDiarizeRequest, LIMITS } = _test;
  assert.equal(checkEmbedRequest(null).ok, false);
  assert.equal(checkEmbedRequest({ clips: [] }).ok, false);
  assert.match(checkEmbedRequest({ clips: [{ samples: [1, 2], rate: 16000 }] }).error, /no sound/, 'plain arrays are not accepted');
  assert.match(checkEmbedRequest({ clips: [{ samples: floats(100), rate: 100 }] }).error, /sample rate/);
  assert.match(checkEmbedRequest({ clips: [{ samples: floats(16000 * 31), rate: 16000 }] }).error, /longer than 30 seconds/);
  assert.match(checkEmbedRequest({ clips: Array.from({ length: LIMITS.embedClips + 1 }, () => ({ samples: floats(10), rate: 16000 })) }).error, /At most/);
  assert.equal(checkEmbedRequest({ clips: [{ samples: floats(16000), rate: 16000 }] }).ok, true);

  assert.equal(checkDiarizeRequest({}).ok, false);
  assert.match(checkDiarizeRequest({ samples: floats(100), rate: 16000 }).error, /shorter than a second/);
  assert.match(checkDiarizeRequest({ samples: floats(16000 * 5), rate: 16000, numSpeakers: 99 }).error, /1 to 20/);
  assert.match(checkDiarizeRequest({ samples: floats(16000 * 5), rate: 16000, numSpeakers: 2.5 }).error, /1 to 20/);
  assert.match(checkDiarizeRequest({ samples: floats(16000 * 5), rate: 16000, threshold: 3 }).error, /between 0.1 and 0.9/);
  assert.match(checkDiarizeRequest({ samples: floats(8000 * 61 * 20), rate: 8000 }).error, /minutes/);
  const good = checkDiarizeRequest({ samples: floats(16000 * 5), rate: 16000 });
  assert.deepEqual([good.ok, good.numSpeakers, good.threshold, good.seconds], [true, 0, 0.5, 5]);
  assert.equal(checkDiarizeRequest({ samples: floats(16000 * 5), rate: 16000, numSpeakers: 3, threshold: 0.4 }).numSpeakers, 3);
});

const fakeWorker = (log, reply) => () => {
  const child = new EventEmitter();
  child.kill = () => { log.killed = (log.killed || 0) + 1; setImmediate(() => child.emit('exit', 0)); };
  child.postMessage = (message) => { log.requests.push(message); setImmediate(() => child.emit('message', { id: message.id, ...reply(message) })); };
  return child;
};

const installedSpeaker = async (reply, over = {}) => {
  const made = make();
  const log = { requests: [] };
  const speaker = createLocalSpeaker({ store: made.store, forkWorker: fakeWorker(log, reply), workerFile: 'w.js', pack: PACK, ...over });
  await made.store.setFolder({ dir: path.join(made.userData, 'models') });
  assert.equal((await speaker.startInstall()).ok, true);
  return { ...made, speaker, log };
};

test('the speaker tools report their status, and speaking of an uninstalled pack says to install it', async () => {
  const made = make();
  const log = { requests: [] };
  const speaker = createLocalSpeaker({ store: made.store, forkWorker: fakeWorker(log, () => ({ ok: true })), workerFile: 'w.js', pack: PACK });
  try {
    const status = await speaker.status();
    assert.equal(status.installed, false);
    assert.equal(status.pack.items.length, 2);
    assert.equal(status.pack.bytes, PACK.bytes);
    const refused = await speaker.embed({ clips: [{ samples: floats(32000), rate: 16000 }] });
    assert.equal(refused.needsInstall, true);
    assert.equal(log.requests.length, 0);
  } finally { made.cleanup(); }
});

test('fingerprints come back one for each clip, null for a clip the model could not use', async () => {
  const { speaker, log, cleanup } = await installedSpeaker(() => ({ ok: true, embeddings: [Float32Array.from([1, 0, 0]), null] }));
  try {
    const result = await speaker.embed({ clips: [{ samples: floats(32000), rate: 16000 }, { samples: floats(100), rate: 16000 }] });
    assert.equal(result.ok, true);
    assert.equal(result.embeddings.length, 2);
    assert.equal(result.embeddings[1], null);
    assert.equal(result.dim, 3);
    assert.equal(log.requests[0].type, 'embed');
    assert.equal(log.requests[0].clips[0].rate, 16000);
    assert.ok(log.requests[0].modelDir.endsWith(PACK.id));
    speaker.stopWorker();
    assert.equal(log.killed, 1);
  } finally { cleanup(); }
});

test('diarization returns the turns with the number of speakers, and passes the count and the threshold on', async () => {
  const { speaker, log, cleanup } = await installedSpeaker(() => ({ ok: true, segments: [{ start: 0, end: 2, speaker: 0 }, { start: 2, end: 5, speaker: 1 }, { start: 5, end: 5, speaker: 1 }, { start: 'x', end: 1, speaker: 2 }] }));
  try {
    const result = await speaker.diarize({ samples: floats(16000 * 10), rate: 16000, numSpeakers: 2, threshold: 0.4 });
    assert.equal(result.ok, true);
    assert.equal(result.segments.length, 2, 'empty and broken segments are dropped');
    assert.equal(result.speakers, 2);
    assert.equal(result.seconds, 10);
    assert.deepEqual([log.requests[0].type, log.requests[0].numSpeakers, log.requests[0].threshold], ['diarize', 2, 0.4]);
    // APP-542: a count was asked for, so the worker is told how long it has for the extra passes (a 10 s clip: two minutes, less 20 s).
    assert.equal(log.requests[0].budgetMs, 100000);
    speaker.stopWorker();
  } finally { cleanup(); }
});

test('what the worker says went wrong reaches the caller as a sentence, and a worker that does not answer is stopped', async () => {
  const failing = await installedSpeaker(() => ({ ok: false, error: "Cannot find module 'sherpa-onnx-node'" }));
  try {
    const result = await failing.speaker.embed({ clips: [{ samples: floats(32000), rate: 16000 }] });
    assert.equal(result.ok, false);
    assert.match(result.error, /library is missing/);
  } finally { failing.cleanup(); }
  const timers = [];
  const silent = await installedSpeaker(() => { throw new Error('unused'); }, {
    forkWorker: () => { const c = new EventEmitter(); c.kill = () => setImmediate(() => c.emit('exit', 0)); c.postMessage = () => undefined; return c; },
    setTimer: (fn, ms) => { const t = { fn, ms, unref() {} }; timers.push(t); return t; }, clearTimer: () => undefined,
  });
  try {
    const pending = silent.speaker.diarize({ samples: floats(16000 * 120), rate: 16000 });
    await new Promise((resolve) => setTimeout(resolve, 20));
    // 120 s of recording: 600 ms of allowance per second plus a minute, never under two minutes.
    const request = timers.find((t) => t.ms === 132000);
    assert.ok(request, 'the allowance grows with the length of the recording');
    request.fn();
    const result = await pending;
    assert.equal(result.ok, false);
    assert.match(result.error, /did not answer in time/);
  } finally { silent.cleanup(); }
});
