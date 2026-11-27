// The offline transcription as the app sees it (research E2): Whisper base through sherpa-onnx, in a worker process of its own. The model is
// installed by local-models.js (the same folder and the same checked install as the other offline models). Whisper reads up to 30 seconds at a
// time and gives the words of that stretch without a time for each; the page cuts a recording into stretches of speech, asks for each one and
// places the words (see src/services/whisperChunks.ts).
//
// Everything that touches Electron comes in through `deps`, so the tests run it with fakes.
const core = require('./local-voice-core');
const { createWorkerHost, friendlyWorkerError } = require('./local-worker-host');

const { WHISPER, WHISPER_MODELS } = core;
const IDLE_STOP_MS = 2 * 60 * 1000;
const LIMITS = {
  /** Whisper takes 30 s; a little less is asked so the end of a stretch is never cut. */
  chunkSeconds: 30,
  minRate: 8000, maxRate: 96000,
  /** The most a stretch of 30 s may take to read, with a generous allowance for a slow computer. */
  requestMs: 3 * 60 * 1000,
};

const asFloats = (value) => (value instanceof Float32Array ? value : null);

/** A stretch of speech as the worker needs it, or the sentence that says what is wrong. */
const checkTranscribeRequest = (request) => {
  const input = request && typeof request === 'object' ? request : {};
  const samples = asFloats(input.samples);
  const rate = input.rate;
  if (!samples || !samples.length) return { ok: false, error: 'There is no sound to transcribe.' };
  if (!Number.isInteger(rate) || rate < LIMITS.minRate || rate > LIMITS.maxRate) return { ok: false, error: 'The sample rate of the sound cannot be used.' };
  if (samples.length / rate > LIMITS.chunkSeconds + 0.5) return { ok: false, error: `Send at most ${LIMITS.chunkSeconds} seconds at a time; cut the recording at its pauses first.` };
  const language = input.language === undefined || input.language === null || input.language === '' ? '' : String(input.language).toLowerCase();
  if (language && !/^[a-z]{2,3}$/.test(language)) return { ok: false, error: `"${language.slice(0, 12)}" is not a language code.` };
  return { ok: true, samples, rate, language, seconds: samples.length / rate };
};

const createLocalWhisper = (deps) => {
  const { store, forkWorker, workerFile, idleMs = IDLE_STOP_MS, setTimer = setTimeout, clearTimer = clearTimeout, now = Date.now } = deps;
  // The models by name (base, small, turbo). A single `pack` stands for the base model (the tests use it).
  const packs = deps.pack ? { base: deps.pack } : (deps.packs || WHISPER_MODELS);
  const pack = packs.base || WHISPER;
  const packOf = (key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(packs, key) ? packs[key] : null);
  let host = null;

  const ensureHost = () => {
    if (host) return host;
    host = createWorkerHost({ forkWorker, workerFile, idleMs, requestTimeoutMs: LIMITS.requestMs, setTimer, clearTimer, onGone: () => { host = null; } });
    return host;
  };

  const describe = (key, dir) => {
    const model = packs[key];
    const state = core.readPackState(dir, model);
    return {
      key, id: model.id, label: model.label, note: model.note || '', bytes: model.bytes, licence: model.licence, needBytes: model.needBytes,
      installed: state.installed, missing: state.installed ? [] : state.missing, installing: store.installing() === model.id,
      items: core.packItems(model).map((item) => ({ name: item.name, bytes: item.bytes, url: item.url })),
    };
  };

  const status = async () => {
    const { dir, chosen } = await store.currentFolder();
    const models = Object.keys(packs).map((key) => describe(key, dir));
    const first = models.find((model) => model.key === 'base') || models[0];
    return {
      ok: true,
      supported: true,
      modelsDir: dir,
      folderChosen: chosen,
      // The first model's state, as before; every model is in `models`.
      installed: first.installed,
      missing: first.missing,
      installing: models.some((model) => model.installing),
      workerRunning: Boolean(host && host.running()),
      freeBytes: await store.freeBytesAt(dir),
      pack: { id: pack.id, label: pack.label, bytes: pack.bytes, licence: pack.licence, needBytes: pack.needBytes, items: first.items },
      models,
      limits: { chunkSeconds: LIMITS.chunkSeconds },
    };
  };

  /** Installs one model by name (the base model when none is named). */
  const startInstall = async (payload) => {
    const key = payload && typeof payload === 'object' && payload.model !== undefined ? payload.model : 'base';
    const chosen = packOf(key);
    if (!chosen) return { ok: false, error: `There is no model called "${String(key).slice(0, 20)}".` };
    const result = await store.installPack(chosen);
    return result.ok ? { ...result, status: await status() } : result;
  };

  /** What Whisper hears in one stretch of speech (up to 30 s). `language` is a two-letter code, or left out to let the model decide. */
  const transcribe = async (payload) => {
    const request = checkTranscribeRequest(payload);
    if (!request.ok) return request;
    const key = payload && typeof payload === 'object' && payload.model !== undefined ? payload.model : 'base';
    const chosen = packOf(key);
    if (!chosen) return { ok: false, error: `There is no model called "${String(key).slice(0, 20)}".` };
    if (store.installing()) return { ok: false, error: 'A model is still being installed.' };
    const { dir } = await store.currentFolder();
    const state = core.readPackState(dir, chosen);
    if (!state.installed) return { ok: false, error: `The offline transcription model (${chosen.label}) is not installed yet. Install it from the Voice page.`, needsInstall: true };
    const started = now();
    try {
      const reply = await ensureHost().request({ type: 'transcribe', modelDir: state.dir, files: chosen.whisper || { encoder: 'base-encoder.int8.onnx', decoder: 'base-decoder.int8.onnx', tokens: 'base-tokens.txt' }, samples: request.samples, rate: request.rate, language: request.language, threads: 2 });
      if (!reply.ok) return { ok: false, error: friendlyWorkerError(reply.error) };
      return { ok: true, text: reply.text, lang: reply.lang, model: chosen.key || 'base', seconds: request.seconds, workMs: now() - started };
    } catch (error) {
      return { ok: false, error: friendlyWorkerError(error instanceof Error ? error.message : String(error)) };
    }
  };

  const stopWorker = () => { if (host) host.stop(); return { ok: true }; };

  return { status, startInstall, cancelInstall: () => store.cancelInstall(), transcribe, stopWorker, _state: () => ({ host: Boolean(host) }) };
};

const registerLocalWhisperIpc = (ipcMain, deps) => {
  const engine = createLocalWhisper(deps);
  ipcMain.handle('localWhisper:status', () => engine.status());
  ipcMain.handle('localWhisper:install', (_event, payload) => engine.startInstall(payload || {}));
  ipcMain.handle('localWhisper:cancelInstall', () => engine.cancelInstall());
  ipcMain.handle('localWhisper:transcribe', (_event, payload) => engine.transcribe(payload || {}));
  ipcMain.handle('localWhisper:stop', () => engine.stopWorker());
  return engine;
};

module.exports = { registerLocalWhisperIpc, createLocalWhisper, _test: { checkTranscribeRequest, LIMITS } };
