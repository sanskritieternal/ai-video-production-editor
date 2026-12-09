// The offline speaker tools as the app sees them (research D8 and B4): who speaks when in a recording (diarization), and a fingerprint of a
// voice (speaker embedding) to tell whether two stretches of speech are the same voice. The models are installed by local-models.js (the
// same folder and the same checked install as the voices); the work runs in a worker process of its own, so a long recording does not
// hold up the voices and a crash of the native library takes down only that worker.
//
// Everything that touches Electron comes in through `deps`, so the tests run it with fakes.
const core = require('./local-voice-core');
const { createWorkerHost, friendlyWorkerError } = require('./local-worker-host');

const { SPEAKER } = core;
const IDLE_STOP_MS = 2 * 60 * 1000;
const LIMITS = {
  /** Fingerprints per call, and the most speech one of them may hold (a few seconds are enough; more only costs time). */
  embedClips: 24, embedSeconds: 30, embedTotalSamples: 6_000_000,
  /** The longest recording diarized in one call. Longer ones are cut by the caller. */
  diarizeSeconds: 20 * 60,
  minRate: 8000, maxRate: 96000, maxSpeakers: 20,
};

const asFloats = (value) => (value instanceof Float32Array ? value : null);

/** The clips of an embed request as the worker needs them, or the sentence that says what is wrong. */
const checkEmbedRequest = (request) => {
  const clips = request && Array.isArray(request.clips) ? request.clips : null;
  if (!clips || !clips.length) return { ok: false, error: 'There are no clips to fingerprint.' };
  if (clips.length > LIMITS.embedClips) return { ok: false, error: `At most ${LIMITS.embedClips} clips at a time.` };
  let total = 0;
  const checked = [];
  for (const [index, clip] of clips.entries()) {
    const samples = asFloats(clip && clip.samples);
    const rate = clip && clip.rate;
    if (!samples || !samples.length) return { ok: false, error: `Clip ${index + 1} has no sound.` };
    if (!Number.isInteger(rate) || rate < LIMITS.minRate || rate > LIMITS.maxRate) return { ok: false, error: `Clip ${index + 1} has a sample rate this cannot use.` };
    if (samples.length / rate > LIMITS.embedSeconds) return { ok: false, error: `Clip ${index + 1} is longer than ${LIMITS.embedSeconds} seconds; send only a stretch of speech.` };
    total += samples.length;
    checked.push({ samples, rate });
  }
  if (total > LIMITS.embedTotalSamples) return { ok: false, error: 'Too much sound in one call.' };
  return { ok: true, clips: checked };
};

/** A diarize request as the worker needs it, or the sentence that says what is wrong. */
const checkDiarizeRequest = (request) => {
  const input = request && typeof request === 'object' ? request : {};
  const samples = asFloats(input.samples);
  const rate = input.rate;
  if (!samples || !samples.length) return { ok: false, error: 'There is no sound to analyse.' };
  if (!Number.isInteger(rate) || rate < LIMITS.minRate || rate > LIMITS.maxRate) return { ok: false, error: 'The sample rate of the recording cannot be used.' };
  const seconds = samples.length / rate;
  if (seconds > LIMITS.diarizeSeconds) return { ok: false, error: `The recording is ${Math.round(seconds / 60)} minutes; at most ${LIMITS.diarizeSeconds / 60} minutes are analysed at once. Cut it first.` };
  if (seconds < 1) return { ok: false, error: 'The recording is shorter than a second.' };
  const numSpeakers = input.numSpeakers === undefined || input.numSpeakers === null ? 0 : input.numSpeakers;
  if (!Number.isInteger(numSpeakers) || numSpeakers < 0 || numSpeakers > LIMITS.maxSpeakers) return { ok: false, error: `The number of speakers is 1 to ${LIMITS.maxSpeakers}, or left out to find it.` };
  const threshold = input.threshold === undefined || input.threshold === null ? 0.5 : Number(input.threshold);
  if (!Number.isFinite(threshold) || threshold < 0.1 || threshold > 0.9) return { ok: false, error: 'The threshold is between 0.1 and 0.9.' };
  return { ok: true, samples, rate, seconds, numSpeakers, threshold };
};

const createLocalSpeaker = (deps) => {
  const { store, forkWorker, workerFile, pack = SPEAKER, idleMs = IDLE_STOP_MS, setTimer = setTimeout, clearTimer = clearTimeout, now = Date.now } = deps;
  let host = null;

  const ensureHost = () => {
    if (host) return host;
    host = createWorkerHost({ forkWorker, workerFile, idleMs, requestTimeoutMs: 3 * 60 * 1000, setTimer, clearTimer, onGone: () => { host = null; } });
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
      limits: { embedSeconds: LIMITS.embedSeconds, diarizeSeconds: LIMITS.diarizeSeconds, maxSpeakers: LIMITS.maxSpeakers },
    };
  };

  const startInstall = async () => {
    const result = await store.installPack(pack);
    return result.ok ? { ...result, status: await status() } : result;
  };

  const withModels = async (task) => {
    if (store.installing()) return { ok: false, error: 'A model is still being installed.' };
    const { dir } = await store.currentFolder();
    const state = core.readPackState(dir, pack);
    if (!state.installed) return { ok: false, error: 'The speaker tools are not installed yet. Install them from the Voice page.', needsInstall: true };
    try {
      return await task(state.dir);
    } catch (error) {
      return { ok: false, error: friendlyWorkerError(error instanceof Error ? error.message : String(error)) };
    }
  };

  /** A fingerprint (512 numbers) of each clip, or null for a clip too short to have one. */
  const embed = async (payload) => {
    const request = checkEmbedRequest(payload);
    if (!request.ok) return request;
    return withModels(async (modelDir) => {
      const started = now();
      const reply = await ensureHost().request({ type: 'embed', modelDir, clips: request.clips, threads: 2 });
      if (!reply.ok) return { ok: false, error: friendlyWorkerError(reply.error) };
      return { ok: true, embeddings: reply.embeddings, dim: (reply.embeddings.find(Boolean) || []).length, workMs: now() - started };
    });
  };

  /** Who speaks when: [{ start, end, speaker }] with speaker numbered from 0 in the order the clustering found them. */
  const diarize = async (payload) => {
    const request = checkDiarizeRequest(payload);
    if (!request.ok) return request;
    return withModels(async (modelDir) => {
      const started = now();
      // One pass takes about half the recording's length on a laptop (a fifth on a fast one); the allowance is generous, and a stuck worker is stopped when it runs out.
      // A count asked for may need extra passes at lower thresholds (APP-542): the allowance grows by three more passes, and the worker stops trying new
      // ones when the next would not fit in the time (`budgetMs`, a little under the allowance), returning what it has.
      const passMs = Math.round(request.seconds * 600);
      const timeoutMs = Math.max(2 * 60 * 1000, passMs * (request.numSpeakers > 0 ? 4 : 1) + 60 * 1000);
      const budgetMs = request.numSpeakers > 0 ? timeoutMs - 20 * 1000 : undefined;
      const reply = await ensureHost().request({ type: 'diarize', modelDir, samples: request.samples, rate: request.rate, numSpeakers: request.numSpeakers, threshold: request.threshold, threads: 2, ...(budgetMs ? { budgetMs } : {}) }, timeoutMs);
      if (!reply.ok) return { ok: false, error: friendlyWorkerError(reply.error) };
      const segments = reply.segments.filter((segment) => Number.isFinite(segment.start) && Number.isFinite(segment.end) && segment.end > segment.start);
      return { ok: true, segments, speakers: new Set(segments.map((segment) => segment.speaker)).size, asked: request.numSpeakers, seconds: request.seconds, workMs: now() - started, ...(reply.stoppedEarly ? { stoppedEarly: true } : {}) };
    });
  };

  const stopWorker = () => { if (host) host.stop(); return { ok: true }; };

  return { status, startInstall, cancelInstall: () => store.cancelInstall(), embed, diarize, stopWorker, _state: () => ({ host: Boolean(host) }) };
};

const registerLocalSpeakerIpc = (ipcMain, deps) => {
  const engine = createLocalSpeaker(deps);
  ipcMain.handle('localSpeaker:status', () => engine.status());
  ipcMain.handle('localSpeaker:install', () => engine.startInstall());
  ipcMain.handle('localSpeaker:cancelInstall', () => engine.cancelInstall());
  ipcMain.handle('localSpeaker:embed', (_event, payload) => engine.embed(payload || {}));
  ipcMain.handle('localSpeaker:diarize', (_event, payload) => engine.diarize(payload || {}));
  ipcMain.handle('localSpeaker:stop', () => engine.stopWorker());
  return engine;
};

module.exports = { registerLocalSpeakerIpc, createLocalSpeaker, _test: { checkEmbedRequest, checkDiarizeRequest, LIMITS } };
