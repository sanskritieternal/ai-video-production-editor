// The offline OCR as the app sees it (3.2.123): Tesseract through tesseract.js, in a worker process of its own, to read the pages of a scanned PDF. The three
// language files (English, Hindi, Gujarati, 6.6 MB) are installed by local-models.js (the same folder and the same checked install as the other offline
// models). The page is a picture (PNG) drawn by the renderer; the answer is its lines with where they sit, so that the reflow that reads a PDF with a text
// layer (src/services/scriptImport.ts) can cut them into paragraphs and headings.
//
// Everything that touches Electron comes in through `deps`, so the tests run it with fakes.
const core = require('./local-voice-core');
const { createWorkerHost, friendlyWorkerError } = require('./local-worker-host');

const { OCR, OCR_LANGUAGES } = core;
const IDLE_STOP_MS = 2 * 60 * 1000;
const LIMITS = {
  /** A page picture at 200 dpi is a few hundred KB; a large flat one can be several MB. */
  minBytes: 100, maxBytes: 40 * 1024 * 1024,
  /** The most one page may take to read, with a generous allowance for a slow computer. */
  requestMs: 5 * 60 * 1000,
};
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47];
const LANGUAGE_CODES = ['eng', 'hin', 'guj'];

/** A page picture as the worker needs it, or the sentence that says what is wrong. */
const checkRecognizeRequest = (request) => {
  const input = request && typeof request === 'object' ? request : {};
  const png = input.png instanceof Uint8Array ? input.png : null;
  if (!png || png.length < LIMITS.minBytes) return { ok: false, error: 'There is no page picture to read.' };
  if (png.length > LIMITS.maxBytes) return { ok: false, error: `The page picture is larger than ${Math.round(LIMITS.maxBytes / 1048576)} MB.` };
  if (!PNG_SIGNATURE.every((value, index) => png[index] === value)) return { ok: false, error: 'The page picture is not a PNG file.' };
  const asked = input.languages === undefined || input.languages === null || input.languages === '' ? OCR_LANGUAGES : String(input.languages).toLowerCase();
  const parts = asked.split('+');
  if (!parts.length || parts.length > LANGUAGE_CODES.length || !parts.every((code) => LANGUAGE_CODES.includes(code)) || new Set(parts).size !== parts.length) {
    return { ok: false, error: `Languages are written like "eng+hin+guj"; the offline OCR has ${LANGUAGE_CODES.join(', ')}.` };
  }
  return { ok: true, png, languages: parts.join('+') };
};

const createLocalOcr = (deps) => {
  const { store, forkWorker, workerFile, pack = OCR, idleMs = IDLE_STOP_MS, setTimer = setTimeout, clearTimer = clearTimeout, now = Date.now } = deps;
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
      languages: OCR_LANGUAGES,
      pack: { id: pack.id, label: pack.label, bytes: pack.bytes, licence: pack.licence, needBytes: pack.needBytes, items: core.packItems(pack).map((item) => ({ name: item.name, bytes: item.bytes, url: item.url })) },
    };
  };

  const startInstall = async () => {
    const result = await store.installPack(pack);
    return result.ok ? { ...result, status: await status() } : result;
  };

  /** The lines of one page picture. */
  const recognize = async (payload) => {
    const request = checkRecognizeRequest(payload);
    if (!request.ok) return request;
    if (store.installing()) return { ok: false, error: 'The OCR languages are still being installed.' };
    const { dir } = await store.currentFolder();
    const state = core.readPackState(dir, pack);
    if (!state.installed) return { ok: false, error: 'The offline OCR is not installed yet.', needsInstall: true };
    const started = now();
    try {
      const reply = await ensureHost().request({ type: 'ocr', modelDir: state.dir, languages: request.languages, png: request.png });
      if (!reply.ok) return { ok: false, error: friendlyWorkerError(reply.error) };
      return { ok: true, lines: reply.lines, confidence: reply.confidence, workMs: now() - started };
    } catch (error) {
      return { ok: false, error: friendlyWorkerError(error instanceof Error ? error.message : String(error)) };
    }
  };

  const stopWorker = () => { if (host) host.stop(); return { ok: true }; };

  return { status, startInstall, cancelInstall: () => store.cancelInstall(), recognize, stopWorker, _state: () => ({ host: Boolean(host) }) };
};

const registerLocalOcrIpc = (ipcMain, deps) => {
  const engine = createLocalOcr(deps);
  ipcMain.handle('localOcr:status', () => engine.status());
  ipcMain.handle('localOcr:install', () => engine.startInstall());
  ipcMain.handle('localOcr:cancelInstall', () => engine.cancelInstall());
  ipcMain.handle('localOcr:recognize', (_event, payload) => engine.recognize(payload || {}));
  ipcMain.handle('localOcr:stop', () => engine.stopWorker());
  return engine;
};

module.exports = { registerLocalOcrIpc, createLocalOcr, _test: { checkRecognizeRequest, LIMITS } };
