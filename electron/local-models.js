// The folder for the offline models and the install of a model pack into it, shared by the voices (Kokoro) and the speaker tools. A pack is
// one or more files from the official sherpa-onnx releases; the user presses Install, each file is checked against its pinned SHA-256
// before anything is unpacked, and a marker is written last so a half-done install is never taken for a finished one. One install runs at a
// time, and the folder cannot change while it does.
//
// Everything that touches Electron or the network comes in through `deps`, so the tests run it with fakes.
const fsp = require('node:fs/promises');
const fs = require('node:fs');
const https = require('node:https');
const crypto = require('node:crypto');
const path = require('node:path');
const { execFile } = require('node:child_process');
const core = require('./local-voice-core');

const SETTINGS_FILE = 'local-voice.json';
const ALLOWED_DOWNLOAD_HOSTS = [/^github\.com$/, /(^|\.)githubusercontent\.com$/];

const errorText = (error) => (error instanceof Error ? error.message : String(error));

/** The waits before a refused rename is tried again. */
const RENAME_WAITS_MS = [50, 150, 400, 1000, 2000];
/**
 * Renames a file or folder, trying again when Windows refuses for the moment: a virus scanner holds a file that was just written, and the
 * install of a model failed on it (APP-572). Other errors, and a refusal that stays, are passed on.
 */
const renameWithRetry = async (from, to, rename = fsp.rename, waits = RENAME_WAITS_MS) => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await rename(from, to);
    } catch (error) {
      if (!['EPERM', 'EACCES', 'EBUSY'].includes(error && error.code) || attempt >= waits.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, waits[attempt]));
    }
  }
};

/** A folder the user may pick: absolute, plain text, not a file. */
const checkFolderInput = (value) => {
  if (typeof value !== 'string') return { ok: false, error: 'Choose a folder for the voice models.' };
  const dir = value.trim();
  if (!dir || dir.length > 400 || /[\u0000-\u001F]/.test(dir)) return { ok: false, error: 'That folder name is not usable.' };
  if (!path.isAbsolute(dir)) return { ok: false, error: 'Use a full folder path, such as D:\\ai-video-voice-models.' };
  return { ok: true, dir: path.resolve(dir) };
};

/** Where the models go when the user has not chosen: a second drive if there is one (the system drive is often short of room), else the app's data folder. */
const suggestFolder = ({ userDataPath, platform = process.platform, existsSync = fs.existsSync, env = process.env }) => {
  // A test editor (own profile or packaged test) keeps its models inside that profile, never on the owner's drive (APP-482).
  if (env.STUDIO_USER_DATA_DIR || env.STUDIO_PACKAGED_TEST === '1') return path.join(userDataPath, 'voice-models');
  if (platform === 'win32' && existsSync('D:\\')) return 'D:\\ai-video-voice-models';
  return path.join(userDataPath, 'voice-models');
};

/** bsdtar unpacks .tar.bz2. On Windows the one that ships with the system is used by its full path: a GNU tar earlier on the PATH reads "D:" as a host name. */
function defaultRunTar(archive, dest, signal, members = []) {
  const exe = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  return new Promise((resolve, reject) => {
    const child = execFile(exe, ['-xjf', archive, '-C', dest, ...members], { windowsHide: true, timeout: 10 * 60 * 1000, maxBuffer: 1024 * 1024, signal }, (error, _stdout, stderr) => {
      if (error) reject(new Error(`Unpacking failed: ${String(stderr || error.message).trim().slice(0, 300)}`));
      else resolve();
    });
    child.on('error', () => undefined);
  });
}

const createModelStore = (deps) => {
  const { userDataPath, sendProgress = () => undefined, get = https.get, runTar = defaultRunTar, platform, existsSync, freeBytes, now = Date.now } = deps;
  const settingsPath = path.join(userDataPath, SETTINGS_FILE);
  let install = null; // { controller, promise, packId } while an install runs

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
    return checked.ok ? { dir: checked.dir, chosen: true } : { dir: suggestFolder({ userDataPath, platform, existsSync, env: deps.env }), chosen: false };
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

  /** Checks the folder can be written and keeps it. Returns { ok: true, dir } or { ok: false, error }. */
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
    return { ok: true, dir: checked.dir };
  };

  const download = (item, dest, { signal, onBytes }) => new Promise((resolve, reject) => {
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
        let received = 0;
        const out = fs.createWriteStream(dest);
        response.on('data', (chunk) => { received += chunk.length; hash.update(chunk); onBytes(chunk.length); });
        response.on('error', (error) => { out.destroy(); reject(error); });
        out.on('error', reject);
        out.on('finish', () => resolve({ received, sha256: hash.digest('hex') }));
        response.pipe(out);
      });
      request.on('error', reject);
    };
    follow(item.url, 0);
  });

  const singleChildDir = async (dir) => {
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    return entries.length === 1 && entries[0].isDirectory() ? path.join(dir, entries[0].name) : null;
  };

  const runInstall = async (pack, modelsDir, controller) => {
    const emit = (payload) => sendProgress({ ...payload, modelId: pack.id });
    const work = path.join(modelsDir, '.install-work');
    const items = core.packItems(pack);
    const total = items.reduce((sum, item) => sum + item.bytes, 0);
    try {
      await fsp.mkdir(modelsDir, { recursive: true });
      const free = await freeBytesAt(modelsDir);
      if (free !== null && free < pack.needBytes) {
        throw new Error(`There is not enough room on that drive: the model needs about ${Math.round(pack.needBytes / 1048576)} MB free and ${Math.round(free / 1048576)} MB is left. Pick another folder.`);
      }
      await fsp.rm(work, { recursive: true, force: true });
      await fsp.mkdir(work, { recursive: true });
      emit({ phase: 'download', received: 0, total });
      let done = 0;
      let lastSent = 0;
      const downloaded = [];
      for (const [index, item] of items.entries()) {
        const file = path.join(work, `item-${index}-${path.basename(item.name)}`);
        const { received, sha256 } = await download(item, file, {
          signal: controller.signal,
          onBytes: (n) => { done += n; const time = now(); if (time - lastSent > 250) { lastSent = time; emit({ phase: 'download', received: done, total }); } },
        });
        emit({ phase: 'verify', received: done, total });
        if (received !== item.bytes) throw new Error(`The download is ${received} bytes, not the ${item.bytes} that were published. Nothing was unpacked; try again.`);
        if (sha256 !== item.sha256) throw new Error('The downloaded file does not match its pinned checksum, so it was not unpacked. Try again, and tell us if it keeps happening.');
        downloaded.push({ item, file });
      }
      emit({ phase: 'unpack', received: total, total });
      // The pack is put together in the work folder under its final name, checked, and only then moved into place.
      const assembled = path.join(work, 'assembled', pack.id);
      await fsp.mkdir(assembled, { recursive: true });
      for (const [index, { item, file }] of downloaded.entries()) {
        if (item.kind === 'tar') {
          const unpacked = path.join(work, `unpacked-${index}`);
          await fsp.mkdir(unpacked, { recursive: true });
          await runTar(file, unpacked, controller.signal, item.members || []);
          const top = item.strip ? await singleChildDir(unpacked) : null;
          const from = top || unpacked;
          for (const name of await fsp.readdir(from)) await renameWithRetry(path.join(from, name), path.join(assembled, name));
        } else {
          await renameWithRetry(file, path.join(assembled, item.name));
        }
      }
      const lacking = core.readPackState(path.join(work, 'assembled'), pack).missing.filter((name) => name !== core.MARKER);
      if (lacking.length) throw new Error(`The unpacked model is missing ${lacking.join(', ')}.`);
      const target = core.packDirOf(modelsDir, pack);
      await fsp.rm(target, { recursive: true, force: true });
      await renameWithRetry(assembled, target);
      await fsp.writeFile(path.join(target, core.MARKER), JSON.stringify({ id: pack.id, files: items.map((item) => ({ name: item.name, sha256: item.sha256, bytes: item.bytes, source: item.url })), installedAt: new Date().toISOString() }, null, 2), 'utf8');
      emit({ phase: 'done', received: total, total });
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

  /** Installs a pack into the chosen (or suggested) folder; the folder is kept once the install worked. */
  const installPack = async (pack) => {
    if (install) return { ok: false, error: 'An install is already running.' };
    // The lock is taken before anything is awaited, so two quick presses cannot start two installs.
    const controller = new AbortController();
    install = { controller, promise: null, packId: pack.id };
    try {
      const { dir } = await currentFolder();
      const checked = checkFolderInput(dir);
      if (!checked.ok) return checked;
      const promise = runInstall(pack, checked.dir, controller);
      install.promise = promise;
      const result = await promise;
      if (result.ok) await writeSettings({ ...(await readSettings()), modelsDir: checked.dir });
      return result;
    } finally {
      install = null;
    }
  };

  const cancelInstall = () => {
    if (!install) return { ok: false, error: 'No install is running.' };
    install.controller.abort();
    return { ok: true };
  };

  return {
    currentFolder, setFolder, freeBytesAt, installPack, cancelInstall,
    installing: () => (install ? install.packId : null),
    packState: async (pack) => core.readPackState((await currentFolder()).dir, pack),
  };
};

module.exports = { createModelStore, checkFolderInput, suggestFolder, ALLOWED_DOWNLOAD_HOSTS, SETTINGS_FILE, renameWithRetry };
