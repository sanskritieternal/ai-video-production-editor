// The offline transcription as the app sees it (research E2): Whisper base through sherpa-onnx, in a worker process of its own. The model is
// installed by local-models.js (the same folder and the same checked install as the other offline models). Whisper reads up to 30 seconds at a
// time and gives the words of that stretch without a time for each; the page cuts a recording into stretches of speech, asks for each one and
// places the words (see src/services/whisperChunks.ts).
//
// Everything that touches Electron comes in through `deps`, so the tests run it with fakes.
const core = require('./local-voice-core');
const { createWorkerHost, friendlyWorkerError } = require('./local-worker-host');

const { WHISPER } = core;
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
  const { store, forkWorker, workerFile, pack = WHISPER, idleMs = IDLE_STOP_MS, setTimer = setTimeout, clearTimer = clearTimeout, now = Date.now } = deps;
  let host = null;

  const ensureHost = () => {
    if (host) return host;
    host = createWorkerHost({ forkWorker, workerFile, idleMs, requestTimeoutMs: LIMITS.requestMs, setTimer, clearTimer, onGone: () => { host = null; } });
    return host;
  };

  const status = async () => {
    const { dir, chosen } = await store.currentFolder();
    const state = core.readPackState(dir, pack);
    return {
      ok: true,
      supported: true,
      modelsDir: dir,
      folderChosen: chosen,
      installed: state.installed,
      missing: state.installed ? [] : state.missing,
      installing: store.installing() === pack.id,
      workerRunning: Boolean(host && host.running()),
      freeBytes: await store.freeBytesAt(dir),
      pack: { id: pack.id, label: pack.label, bytes: pack.bytes, licence: pack.licence, needBytes: pack.needBytes, items: core.packItems(pack).map((item) => ({ name: item.name, bytes: item.bytes, url: item.url })) },
      limits: { chunkSeconds: LIMITS.chunkSeconds },
    };
  };

  const startInstall = async () => {
    const result = await store.installPack(pack);
    return result.ok ? { ...result, status: await status() } : result;
  };

  /** What Whisper hears in one stretch of speech (up to 30 s). `language` is a two-letter code, or left out to let the model decide. */
  const transcribe = async (payload) => {
    const request = checkTranscribeRequest(payload);
    if (!request.ok) return request;
    if (store.installing()) return { ok: false, error: 'A model is still being installed.' };
    const { dir } = await store.currentFolder();
    const state = core.readPackState(dir, pack);
    if (!state.installed) return { ok: false, error: 'The offline transcription model is not installed yet. Install it from the Voice page.', needsInstall: true };
    const started = now();
    try {
      const reply = await ensureHost().request({ type: 'transcribe', modelDir: state.dir, samples: request.samples, rate: request.rate, language: request.language, threads: 2 });
      if (!reply.ok) return { ok: false, error: friendlyWorkerError(reply.error) };
      return { ok: true, text: reply.text, lang: reply.lang, seconds: request.seconds, workMs: now() - started };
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
  ipcMain.handle('localWhisper:install', () => engine.startInstall());
  ipcMain.handle('localWhisper:cancelInstall', () => engine.cancelInstall());
  ipcMain.handle('localWhisper:transcribe', (_event, payload) => engine.transcribe(payload || {}));
  ipcMain.handle('localWhisper:stop', () => engine.stopWorker());
  return engine;
};

module.exports = { registerLocalWhisperIpc, createLocalWhisper, _test: { checkTranscribeRequest, LIMITS } };
