// The local voice engine as the app sees it (research A3 and A5): where the models live, installing the model on the user's word
// (one download from the official release, checked against its published SHA-256 before anything is unpacked), and speaking text through
// the worker process that holds the model. Free, offline and with no key; the price is speed on a weak PC (see the Voice page's note).
//
// Everything that touches Electron or the network comes in through `deps`, so the tests run it with fakes.
const fsp = require('node:fs/promises');
const fs = require('node:fs');
const https = require('node:https');
const crypto = require('node:crypto');
const path = require('node:path');
const { execFile } = require('node:child_process');
const core = require('./local-voice-core');

const { KOKORO } = core;
const SETTINGS_FILE = 'local-voice.json';
const IDLE_STOP_MS = 2 * 60 * 1000;
const PIECE_TIMEOUT_MS = 4 * 60 * 1000;
const ALLOWED_DOWNLOAD_HOSTS = [/^github\.com$/, /(^|\.)githubusercontent\.com$/];

const errorText = (error) => (error instanceof Error ? error.message : String(error));

/** A folder the user may pick: absolute, plain text, not a file. */
const checkFolderInput = (value) => {
  if (typeof value !== 'string') return { ok: false, error: 'Choose a folder for the voice models.' };
  const dir = value.trim();
  if (!dir || dir.length > 400 || /[\u0000-\u001F]/.test(dir)) return { ok: false, error: 'That folder name is not usable.' };
  if (!path.isAbsolute(dir)) return { ok: false, error: 'Use a full folder path, such as D:\\ai-video-voice-models.' };
  return { ok: true, dir: path.resolve(dir) };
};

/** Where the models go when the user has not chosen: a second drive if there is one (the system drive is often short of room), else the app's data folder. */
const suggestFolder = ({ userDataPath, platform = process.platform, existsSync = fs.existsSync }) => {
  if (platform === 'win32' && existsSync('D:\\')) return 'D:\\ai-video-voice-models';
  return path.join(userDataPath, 'voice-models');
};

const createLocalVoice = (deps) => {
  const {
    userDataPath, forkWorker, workerFile, sendProgress = () => undefined, get = https.get, runTar = defaultRunTar,
    model = KOKORO, platform, existsSync, freeBytes, now = Date.now, idleMs = IDLE_STOP_MS, pieceTimeoutMs = PIECE_TIMEOUT_MS, setTimer = setTimeout, clearTimer = clearTimeout,
  } = deps;
  const settingsPath = path.join(userDataPath, SETTINGS_FILE);
  let install = null; // { controller, promise } while an install runs
  let host = null;

  // ---- settings -----------------------------------------------------------------------------------------------------------------
  const readSettings = async () => {
    try {
      const parsed = JSON.parse(await fsp.readFile(settingsPath, 'utf8'));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch { return {}; }
  };
  const writeSettings = async (settings) => {
    await fsp.mkdir(path.dirname(settingsPath), { recursive: true });
    await fsp.writeFile(settingsPath, JSON.stringify(settings, null, 2), 'utf8');
  };
  const currentFolder = async () => {
    const saved = (await readSettings()).modelsDir;
    const checked = checkFolderInput(saved);
    return checked.ok ? { dir: checked.dir, chosen: true } : { dir: suggestFolder({ userDataPath, platform, existsSync }), chosen: false };
  };

  const freeBytesAt = freeBytes || (async (dir) => {
    let probe = dir;
    for (let i = 0; i < 12; i += 1) {
      try { const stats = await fsp.statfs(probe); return Number(stats.bavail) * Number(stats.bsize); } catch { /* try the parent */ }
      const parent = path.dirname(probe);
      if (parent === probe) break;
      probe = parent;
    }
    return null;
  });

  const status = async () => {
    const { dir, chosen } = await currentFolder();
    const state = core.readModelState(dir);
    return {
      ok: true,
      supported: true,
      modelsDir: dir,
      folderChosen: chosen,
      installed: state.installed,
      missing: state.installed ? [] : state.missing,
      installing: Boolean(install),
      workerRunning: Boolean(host && host.running()),
      freeBytes: await freeBytesAt(dir),
      model: { id: model.id, label: model.label, bytes: model.bytes, sha256: model.sha256, url: model.url, licence: model.licence, needBytes: model.needBytes },
      voices: core.VOICES.map(({ id, label, language, locale, gender }) => ({ id, label, language, locale, gender })),
      defaultVoice: core.DEFAULT_VOICE,
      defaultHindiVoice: core.DEFAULT_HINDI_VOICE,
    };
  };

  const setFolder = async (payload) => {
    const checked = checkFolderInput(payload && payload.dir);
    if (!checked.ok) return checked;
    if (install) return { ok: false, error: 'Wait for the install to finish before changing the folder.' };
    try {
      await fsp.mkdir(checked.dir, { recursive: true });
      const probe = path.join(checked.dir, `.write-test-${crypto.randomUUID()}`);
      await fsp.writeFile(probe, 'x');
      await fsp.rm(probe, { force: true });
    } catch (error) {
      return { ok: false, error: `The app cannot write to that folder: ${errorText(error)}` };
    }
    await writeSettings({ ...(await readSettings()), modelsDir: checked.dir });
    if (host) host.stop();
    return status();
  };

  // ---- install ------------------------------------------------------------------------------------------------------------------
  const download = (url, dest, { signal, onProgress }) => new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const follow = (target, redirects) => {
      let parsed;
      try { parsed = new URL(target); } catch { reject(new Error('The download address is not valid.')); return; }
      if (parsed.protocol !== 'https:' || !ALLOWED_DOWNLOAD_HOSTS.some((rule) => rule.test(parsed.hostname))) {
        reject(new Error(`The download was sent to ${parsed.hostname || 'an unknown host'}, which this app does not accept.`));
        return;
      }
      const request = get(parsed, { headers: { 'User-Agent': 'ai-video-production-editor' }, signal }, (response) => {
        const code = response.statusCode || 0;
        if ([301, 302, 303, 307, 308].includes(code) && response.headers.location) {
          response.resume();
          if (redirects >= 5) { reject(new Error('The download was redirected too many times.')); return; }
          follow(new URL(response.headers.location, parsed).toString(), redirects + 1);
          return;
        }
        if (code !== 200) { response.resume(); reject(new Error(`The download failed (HTTP ${code}).`)); return; }
        const total = Number(response.headers['content-length']) || model.bytes;
        let received = 0;
        let lastSent = 0;
        const out = fs.createWriteStream(dest);
        response.on('data', (chunk) => {
          received += chunk.length;
          hash.update(chunk);
          const time = now();
          if (time - lastSent > 250) { lastSent = time; onProgress({ phase: 'download', received, total }); }
        });
        response.on('error', (error) => { out.destroy(); reject(error); });
        out.on('error', reject);
        out.on('finish', () => resolve({ received, sha256: hash.digest('hex') }));
        response.pipe(out);
      });
      request.on('error', reject);
    };
    follow(url, 0);
  });

  const runInstall = async (modelsDir, controller) => {
    const emit = (payload) => sendProgress({ ...payload, modelId: model.id });
    const work = path.join(modelsDir, '.install-work');
    try {
      await fsp.mkdir(modelsDir, { recursive: true });
      const free = await freeBytesAt(modelsDir);
      if (free !== null && free < model.needBytes) {
        throw new Error(`There is not enough room on that drive: the model needs about ${Math.round(model.needBytes / 1048576)} MB free and ${Math.round(free / 1048576)} MB is left. Pick another folder.`);
      }
      await fsp.rm(work, { recursive: true, force: true });
      await fsp.mkdir(work, { recursive: true });
      const archive = path.join(work, model.archive);
      emit({ phase: 'download', received: 0, total: model.bytes });
      const { received, sha256 } = await download(model.url, archive, { signal: controller.signal, onProgress: emit });
      emit({ phase: 'verify', received, total: model.bytes });
      if (received !== model.bytes) throw new Error(`The download is ${received} bytes, not the ${model.bytes} that were published. Nothing was unpacked; try again.`);
      if (sha256 !== model.sha256) throw new Error('The downloaded file does not match its published checksum, so it was not unpacked. Try again, and tell us if it keeps happening.');
      emit({ phase: 'unpack', received, total: model.bytes });
      const extracted = path.join(work, 'unpacked');
      await fsp.mkdir(extracted, { recursive: true });
      await runTar(archive, extracted, controller.signal);
      const source = core.modelDirOf(extracted);
      // The archive holds the model's own folder; the marker is not in it, it is written after the move.
      const lacking = core.readModelState(extracted).missing.filter((name) => name !== core.MARKER);
      if (lacking.length) throw new Error(`The unpacked model is missing ${lacking.join(', ')}.`);
      const target = core.modelDirOf(modelsDir);
      await fsp.rm(target, { recursive: true, force: true });
      await fsp.rename(source, target);
      await fsp.writeFile(path.join(target, core.MARKER), JSON.stringify({ id: model.id, sha256: model.sha256, bytes: model.bytes, installedAt: new Date().toISOString(), source: model.url }, null, 2), 'utf8');
      emit({ phase: 'done', received, total: model.bytes });
      return { ok: true };
    } catch (error) {
      const canceled = controller.signal.aborted;
      const message = canceled ? 'The install was canceled.' : errorText(error);
      emit({ phase: 'error', error: message, canceled });
      return { ok: false, error: message, canceled };
    } finally {
      await fsp.rm(work, { recursive: true, force: true }).catch(() => undefined);
    }
  };

  const startInstall = async () => {
    if (install) return { ok: false, error: 'The install is already running.' };
    const { dir } = await currentFolder();
    const checked = checkFolderInput(dir);
    if (!checked.ok) return checked;
    const controller = new AbortController();
    const promise = runInstall(checked.dir, controller);
    install = { controller, promise };
    try {
      const result = await promise;
      if (result.ok) await writeSettings({ ...(await readSettings()), modelsDir: checked.dir });
      return result.ok ? { ...result, status: await status() } : result;
    } finally {
      install = null;
    }
  };

  const cancelInstall = () => {
    if (!install) return { ok: false, error: 'No install is running.' };
    install.controller.abort();
    return { ok: true };
  };

  // ---- the worker ---------------------------------------------------------------------------------------------------------------
  const ensureHost = () => {
    if (host) return host;
    host = createWorkerHost({ forkWorker, workerFile, idleMs, requestTimeoutMs: pieceTimeoutMs, setTimer, clearTimer, onGone: () => { host = null; } });
    return host;
  };

  const synthesize = async (payload) => {
    const request = core.checkSpeakRequest(payload);
    if (!request.ok) return request;
    if (install) return { ok: false, error: 'The voice model is still being installed.' };
    const { dir } = await currentFolder();
    const state = core.readModelState(dir);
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
    const bytes = wavs.length === 1 ? wavs[0] : joinWav(wavs, sampleRate);
    return { ok: true, bytes: toUint8(bytes), mimeType: 'audio/wav', seconds, sampleRate, workMs: now() - started, voice: request.voice.id };
  };

  const stopWorker = () => { if (host) host.stop(); return { ok: true }; };

  return { status, setFolder, startInstall, cancelInstall, synthesize, stopWorker, _state: () => ({ install: Boolean(install), host: Boolean(host) }) };
};

const joinWav = (wavs, sampleRate) => core.joinWav16(wavs, sampleRate);
const toUint8 = (value) => (value instanceof Uint8Array ? value : new Uint8Array(value.buffer, value.byteOffset, value.byteLength));

const friendlyWorkerError = (message) => {
  const text = String(message || 'The local voice failed.');
  if (/Cannot find module 'sherpa-onnx-node'|MODULE_NOT_FOUND/.test(text)) return 'The local voice library is missing from this build of the app.';
  if (/The local voice worker (stopped|did not answer)/.test(text)) return text;
  return `Local voice failed: ${text.slice(0, 300)}`;
};

/** One worker process, started when a clip is wanted and stopped when it has been idle a while; requests go through it one at a time. */
const createWorkerHost = ({ forkWorker, workerFile, idleMs, requestTimeoutMs, setTimer, clearTimer, onGone }) => {
  let child = null;
  let nextId = 1;
  let idleTimer = null;
  const pending = new Map();
  let chain = Promise.resolve();

  const failAll = (message) => {
    for (const { reject, timer } of pending.values()) { clearTimer(timer); reject(new Error(message)); }
    pending.clear();
  };
  const spawn = () => {
    child = forkWorker(workerFile);
    const mine = child;
    mine.on('message', (message) => {
      const entry = message && pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      clearTimer(entry.timer);
      entry.resolve(message);
    });
    mine.on('exit', (code) => {
      if (child === mine) { child = null; onGone(); }
      failAll(`The local voice worker stopped (exit code ${code}).`);
    });
    return mine;
  };
  const armIdle = () => {
    if (idleTimer) clearTimer(idleTimer);
    idleTimer = setTimer(() => { if (!pending.size) stop(); }, idleMs);
    if (idleTimer && typeof idleTimer.unref === 'function') idleTimer.unref();
  };
  const stop = () => {
    if (idleTimer) { clearTimer(idleTimer); idleTimer = null; }
    const mine = child;
    child = null;
    onGone();
    if (mine) { try { mine.kill(); } catch { /* already gone */ } }
    failAll('The local voice worker stopped.');
  };
  const send = (message) => new Promise((resolve, reject) => {
    const id = nextId++;
    const active = child || spawn();
    const timer = setTimer(() => {
      pending.delete(id);
      reject(new Error('The local voice worker did not answer in time and was stopped.'));
      stop();
    }, requestTimeoutMs);
    pending.set(id, { resolve, reject, timer });
    try { active.postMessage({ ...message, id }); } catch (error) { pending.delete(id); clearTimer(timer); reject(error); }
  });
  return {
    running: () => Boolean(child),
    stop,
    request: (message) => {
      const run = chain.then(() => send(message)).finally(armIdle);
      chain = run.catch(() => undefined);
      return run;
    },
  };
};

/** bsdtar unpacks .tar.bz2. On Windows the one that ships with the system is used by its full path: a GNU tar earlier on the PATH reads "D:" as a host name. */
function defaultRunTar(archive, dest, signal) {
  const exe = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  return new Promise((resolve, reject) => {
    const child = execFile(exe, ['-xjf', archive, '-C', dest], { windowsHide: true, timeout: 10 * 60 * 1000, maxBuffer: 1024 * 1024, signal }, (error, _stdout, stderr) => {
      if (error) reject(new Error(`Unpacking failed: ${String(stderr || error.message).trim().slice(0, 300)}`));
      else resolve();
    });
    child.on('error', () => undefined);
  });
}

const registerLocalVoiceIpc = (ipcMain, deps) => {
  const engine = createLocalVoice({ userDataPath: deps.getUserDataPath(), ...deps });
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
  registerLocalVoiceIpc, createLocalVoice,
  _test: { checkFolderInput, suggestFolder, createWorkerHost, friendlyWorkerError, ALLOWED_DOWNLOAD_HOSTS },
};
