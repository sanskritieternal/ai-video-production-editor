// The local voice engine as the app sees it (research A3 and A5): the status of the model, installing it on the user's word (the install
// itself is in local-models.js: one download from the official release, checked against its pinned SHA-256 before anything is unpacked),
// and speaking text through the worker process that holds the model. Free, offline and with no key; the price is speed on a weak PC.
//
// Everything that touches Electron or the network comes in through `deps`, so the tests run it with fakes.
const core = require('./local-voice-core');
const { createModelStore, checkFolderInput, suggestFolder, ALLOWED_DOWNLOAD_HOSTS } = require('./local-models');
const { createWorkerHost, friendlyWorkerError } = require('./local-worker-host');

const { KOKORO } = core;
const IDLE_STOP_MS = 2 * 60 * 1000;
const PIECE_TIMEOUT_MS = 4 * 60 * 1000;

const errorText = (error) => (error instanceof Error ? error.message : String(error));

const createLocalVoice = (deps) => {
  const {
    forkWorker, workerFile, model = KOKORO, idleMs = IDLE_STOP_MS, pieceTimeoutMs = PIECE_TIMEOUT_MS, setTimer = setTimeout, clearTimer = clearTimeout, now = Date.now,
  } = deps;
  // The speaker tools install into the same folder; the page passes one store to both so only one install runs at a time.
  const store = deps.store || createModelStore(deps);
  let host = null;

  const status = async () => {
    const { dir, chosen } = await store.currentFolder();
    const state = core.readPackState(dir, model);
    return {
      ok: true,
      supported: true,
      modelsDir: dir,
      folderChosen: chosen,
      installed: state.installed,
      missing: state.installed ? [] : state.missing,
      installing: store.installing() === model.id,
      workerRunning: Boolean(host && host.running()),
      freeBytes: await store.freeBytesAt(dir),
      model: { id: model.id, label: model.label, bytes: model.bytes, sha256: model.sha256, url: model.url, licence: model.licence, needBytes: model.needBytes },
      voices: core.VOICES.map(({ id, label, language, locale, gender }) => ({ id, label, language, locale, gender })),
      defaultVoice: core.DEFAULT_VOICE,
      defaultHindiVoice: core.DEFAULT_HINDI_VOICE,
    };
  };

  const setFolder = async (payload) => {
    const result = await store.setFolder(payload);
    if (!result.ok) return result;
    if (host) host.stop();
    return status();
  };

  const startInstall = async () => {
    const result = await store.installPack(model);
    return result.ok ? { ...result, status: await status() } : result;
  };

  const ensureHost = () => {
    if (host) return host;
    host = createWorkerHost({ forkWorker, workerFile, idleMs, requestTimeoutMs: pieceTimeoutMs, setTimer, clearTimer, onGone: () => { host = null; } });
    return host;
  };

  const synthesize = async (payload) => {
    const request = core.checkSpeakRequest(payload);
    if (!request.ok) return request;
    if (store.installing()) return { ok: false, error: 'A voice model is still being installed.' };
    const { dir } = await store.currentFolder();
    const state = core.readPackState(dir, model);
    if (!state.installed) return { ok: false, error: 'The local voice model is not installed yet. Install it from the Voice page.', needsInstall: true };
    const pieces = core.splitForSpeech(request.text);
    if (!pieces.length) return { ok: false, error: 'There is no text to speak.' };
    const wavs = [];
    let sampleRate = 24000;
    let seconds = 0;
    const started = now();
    try {
      for (const piece of pieces) {
        const reply = await ensureHost().request({ type: 'speak', modelDir: state.dir, voice: { sid: request.voice.sid, language: request.voice.language }, text: piece, speed: request.speed, threads: 2 });
        if (!reply.ok) return { ok: false, error: friendlyWorkerError(reply.error) };
        wavs.push(reply.bytes);
        sampleRate = reply.sampleRate || sampleRate;
        seconds += reply.seconds || 0;
      }
    } catch (error) {
      return { ok: false, error: friendlyWorkerError(errorText(error)) };
    }
    const bytes = wavs.length === 1 ? wavs[0] : core.joinWav16(wavs, sampleRate);
    return { ok: true, bytes: toUint8(bytes), mimeType: 'audio/wav', seconds, sampleRate, workMs: now() - started, voice: request.voice.id };
  };

  const stopWorker = () => { if (host) host.stop(); return { ok: true }; };

  return { status, setFolder, startInstall, cancelInstall: () => store.cancelInstall(), synthesize, stopWorker, store, _state: () => ({ install: Boolean(store.installing()), host: Boolean(host) }) };
};

const toUint8 = (value) => (value instanceof Uint8Array ? value : new Uint8Array(value.buffer, value.byteOffset, value.byteLength));

const registerLocalVoiceIpc = (ipcMain, deps) => {
  const store = deps.store || createModelStore({ userDataPath: deps.getUserDataPath(), ...deps });
  const engine = createLocalVoice({ userDataPath: deps.getUserDataPath(), ...deps, store });
  const { dialog, getWindow } = deps;
  ipcMain.handle('localVoice:status', () => engine.status());
  ipcMain.handle('localVoice:setFolder', (_event, payload) => engine.setFolder(payload || {}));
  ipcMain.handle('localVoice:chooseFolder', async () => {
    if (!dialog) return { ok: false, error: 'Folder choice is not available.' };
    const current = (await engine.status()).modelsDir;
    const win = getWindow ? getWindow() : undefined;
    const options = { title: 'Where should the voice models be stored?', defaultPath: current, properties: ['openDirectory', 'createDirectory'] };
    const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
    if (result.canceled || !result.filePaths.length) return { ok: true, canceled: true };
    return engine.setFolder({ dir: result.filePaths[0] });
  });
  ipcMain.handle('localVoice:install', () => engine.startInstall());
  ipcMain.handle('localVoice:cancelInstall', () => engine.cancelInstall());
  ipcMain.handle('localVoice:synthesize', (_event, payload) => engine.synthesize(payload || {}));
  ipcMain.handle('localVoice:stop', () => engine.stopWorker());
  return engine;
};

module.exports = {
  registerLocalVoiceIpc, createLocalVoice, createModelStore,
  _test: { checkFolderInput, suggestFolder, createWorkerHost, friendlyWorkerError, ALLOWED_DOWNLOAD_HOSTS },
};
