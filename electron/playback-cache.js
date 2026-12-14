/**
 * Render cache files (plan 89, stage 3): one finished H.264 file per section of the timeline, named by the section's content key
 * (src/playback/renderSegments.ts). The page asks for a path to write to, renders into it, then commits it; the monitor later plays the file.
 * Export never reads this folder.
 *
 *   playbackCache:list   ()        -> { ok, dir, files: [{ key, bytes, mtimeMs }], totalBytes, limitBytes }
 *   playbackCache:reserve ({ key }) -> { ok, path }   a ".part" path to write to
 *   playbackCache:commit ({ key })  -> { ok, bytes, removed: [key] }   renames the part file, then removes the oldest over the limit
 *   playbackCache:remove ({ keys }) -> { ok, removed: n }
 *   playbackCache:clear  ()        -> { ok, removed: n }
 *   playbackCache:setLimit ({ bytes }) -> { ok, limitBytes }
 *
 * Upstream's cache has no size limit; this one removes the oldest files first once the folder is over the limit (default 10 GB). Only names that
 * match a content key are ever read or deleted, so a path sent by the page can not leave the folder. Pure of Electron apart from the registration,
 * so it runs under node's test runner.
 */

const fs = require('fs');
const path = require('path');

const DEFAULT_LIMIT_BYTES = 10 * 1024 * 1024 * 1024;
const MIN_LIMIT_BYTES = 256 * 1024 * 1024;
const KEY_PATTERN = /^[0-9a-f]{14}-[0-9a-f]{6}$/;
const FILE_SUFFIX = '.mp4';
const PART_SUFFIX = '.part';

const isKey = (key) => typeof key === 'string' && KEY_PATTERN.test(key);

const filePath = (dir, key) => {
  if (!isKey(key)) throw new Error('Not a render cache key.');
  return path.join(dir, `${key}${FILE_SUFFIX}`);
};

const partPath = (dir, key) => `${filePath(dir, key)}${PART_SUFFIX}`;

const ensureDir = (dir) => {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};

/** Finished files of the folder, oldest first. Leftover part files and foreign names are not listed. */
const listFiles = (dir) => {
  let names;
  try { names = fs.readdirSync(dir); } catch { return []; }
  const files = [];
  for (const name of names) {
    if (!name.endsWith(FILE_SUFFIX)) continue;
    const key = name.slice(0, -FILE_SUFFIX.length);
    if (!isKey(key)) continue;
    try {
      const stat = fs.statSync(path.join(dir, name));
      if (stat.isFile()) files.push({ key, bytes: stat.size, mtimeMs: stat.mtimeMs });
    } catch { /* gone meanwhile */ }
  }
  return files.sort((a, b) => a.mtimeMs - b.mtimeMs || a.key.localeCompare(b.key));
};

const totalBytes = (files) => files.reduce((sum, file) => sum + file.bytes, 0);

const clampLimit = (bytes) => {
  const value = Number(bytes);
  if (!Number.isFinite(value)) return DEFAULT_LIMIT_BYTES;
  return Math.max(MIN_LIMIT_BYTES, Math.floor(value));
};

/**
 * Removes the oldest files until the folder is within the limit. `keep` names keys that must stay (the file just written).
 * Returns the removed keys, oldest first.
 */
const enforceLimit = (dir, limitBytes, { keep = [] } = {}) => {
  const limit = Math.max(0, Number(limitBytes) || 0);
  const files = listFiles(dir);
  let total = totalBytes(files);
  const removed = [];
  for (const file of files) {
    if (total <= limit) break;
    if (keep.includes(file.key)) continue;
    try {
      fs.unlinkSync(path.join(dir, `${file.key}${FILE_SUFFIX}`));
      total -= file.bytes;
      removed.push(file.key);
    } catch { /* in use: leave it */ }
  }
  return removed;
};

/** Deletes every cache file and every leftover part file. Returns how many finished files went. */
const clearAll = (dir) => {
  let names;
  try { names = fs.readdirSync(dir); } catch { return 0; }
  let removed = 0;
  for (const name of names) {
    const base = name.endsWith(PART_SUFFIX) ? name.slice(0, -PART_SUFFIX.length) : name;
    if (!base.endsWith(FILE_SUFFIX) || !isKey(base.slice(0, -FILE_SUFFIX.length))) continue;
    try {
      fs.unlinkSync(path.join(dir, name));
      if (base === name) removed += 1;
    } catch { /* in use */ }
  }
  return removed;
};

const removeKeys = (dir, keys) => {
  let removed = 0;
  for (const key of Array.isArray(keys) ? keys : []) {
    if (!isKey(key)) continue;
    try { fs.unlinkSync(filePath(dir, key)); removed += 1; } catch { /* not there */ }
  }
  return removed;
};

/** Renames the finished part file into place, then trims the folder. A zero-byte file is refused. */
const commitFile = (dir, key, limitBytes) => {
  const part = partPath(dir, key);
  const stat = fs.statSync(part);
  if (!stat.isFile() || stat.size === 0) {
    try { fs.unlinkSync(part); } catch { /* ignore */ }
    throw new Error('The rendered file is empty.');
  }
  fs.renameSync(part, filePath(dir, key));
  const removed = enforceLimit(dir, limitBytes, { keep: [key] });
  return { bytes: stat.size, removed };
};

/**
 * `render` (optional) also registers the render handlers of electron/playback-render.js (stage 4): { batchGuard, ffmpegPath }.
 */
const registerPlaybackCacheIpc = ({ ipcMain, getDir, initialLimitBytes = DEFAULT_LIMIT_BYTES, render = null }) => {
  let limitBytes = clampLimit(initialLimitBytes);
  const wrap = (fn) => async (_event, args) => {
    try { return { ok: true, ...(await fn(args || {})) }; } catch (error) { return { ok: false, error: error instanceof Error ? error.message : String(error) }; }
  };
  const dir = () => ensureDir(getDir());
  ipcMain.handle('playbackCache:list', wrap(() => {
    const files = listFiles(dir());
    return { dir: getDir(), files, totalBytes: totalBytes(files), limitBytes };
  }));
  ipcMain.handle('playbackCache:reserve', wrap(({ key }) => ({ path: partPath(dir(), key) })));
  ipcMain.handle('playbackCache:commit', wrap(({ key }) => commitFile(dir(), key, limitBytes)));
  ipcMain.handle('playbackCache:remove', wrap(({ keys }) => ({ removed: removeKeys(dir(), keys) })));
  ipcMain.handle('playbackCache:clear', wrap(() => ({ removed: clearAll(dir()) })));
  ipcMain.handle('playbackCache:setLimit', wrap(({ bytes }) => {
    limitBytes = clampLimit(bytes);
    return { limitBytes, removed: enforceLimit(dir(), limitBytes) };
  }));
  if (render) return require('./playback-render').registerPlaybackRender({ ipcMain, getDir, getLimitBytes: () => limitBytes, ...render });
  return null;
};

module.exports = {
  DEFAULT_LIMIT_BYTES,
  MIN_LIMIT_BYTES,
  isKey,
  filePath,
  partPath,
  ensureDir,
  listFiles,
  totalBytes,
  clampLimit,
  enforceLimit,
  clearAll,
  removeKeys,
  commitFile,
  registerPlaybackCacheIpc,
};
