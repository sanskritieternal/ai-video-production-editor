const fs = require('fs/promises');
const path = require('path');
const zlib = require('zlib');
const { promisify } = require('util');

const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);

const HISTORY_DIR_NAME = '.history';
const DEFAULT_KEEP = 10;
// A save every few seconds must not write a compressed copy each time.
const DEFAULT_MIN_INTERVAL_MS = 10 * 60 * 1000;

const SAFE_REASON = /[^a-z0-9-]/g;
const FILE_PATTERN = /^project-(\d{8}T\d{9}Z)-([a-z0-9-]{1,24})\.json\.gz$/;

const historyDir = (rootPath) => path.join(rootPath, HISTORY_DIR_NAME);

const stamp = (date) => date.toISOString().replace(/[-:.]/g, '');

const fileNameFor = (date, reason) => `project-${stamp(date)}-${String(reason || 'auto').toLowerCase().replace(SAFE_REASON, '-').slice(0, 24) || 'auto'}.json.gz`;

const parseName = (name) => {
  const match = FILE_PATTERN.exec(name);
  if (!match) return null;
  const raw = match[1];
  const iso = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}T${raw.slice(9, 11)}:${raw.slice(11, 13)}:${raw.slice(13, 15)}.${raw.slice(15, 18)}Z`;
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return null;
  return { file: name, savedAt: new Date(time).toISOString(), time, reason: match[2] };
};

/** Newest first. Files that do not match the naming pattern are ignored (and never deleted). */
const listProjectSnapshots = async (rootPath) => {
  let names;
  try {
    names = await fs.readdir(historyDir(rootPath));
  } catch (error) {
    if (error && error.code === 'ENOENT') return [];
    throw error;
  }
  const entries = [];
  for (const name of names) {
    const parsed = parseName(name);
    if (!parsed) continue;
    let size = 0;
    try {
      size = (await fs.stat(path.join(historyDir(rootPath), name))).size;
    } catch {
      continue;
    }
    entries.push({ ...parsed, size });
  }
  return entries.sort((a, b) => b.time - a.time || (a.file < b.file ? 1 : -1));
};

// A copy the owner chose to keep (reason "keep-...") is not thrown away with the automatic ones; at most this many are kept.
const KEPT_PREFIX = 'keep-';
const MAX_KEPT = 50;

const pruneProjectSnapshots = async (rootPath, keep = DEFAULT_KEEP) => {
  const all = await listProjectSnapshots(rootPath);
  const kept = all.filter((entry) => entry.reason.startsWith(KEPT_PREFIX));
  const automatic = all.filter((entry) => !entry.reason.startsWith(KEPT_PREFIX));
  const stale = [...automatic.slice(Math.max(1, keep)), ...kept.slice(MAX_KEPT)];
  for (const entry of stale) {
    await fs.rm(path.join(historyDir(rootPath), entry.file), { force: true });
  }
  return stale.length;
};

/**
 * Stores a compressed copy of `raw` (a project.json text that already parsed as valid).
 * With `minIntervalMs` > 0 the copy is skipped when the newest snapshot of the same reason is younger than that, so a recent autosave
 * copy does not stop the copy before an import or an agent's edits.
 * Returns the snapshot entry, or null when skipped.
 */
const snapshotProjectText = async (rootPath, raw, options = {}) => {
  const { reason = 'auto', now = new Date(), keep = DEFAULT_KEEP, minIntervalMs = 0 } = options;
  if (typeof raw !== 'string' || raw.length === 0) return null;
  if (minIntervalMs > 0) {
    const wanted = parseName(fileNameFor(now, reason)).reason;
    const newest = (await listProjectSnapshots(rootPath)).find((entry) => entry.reason === wanted);
    if (newest && now.getTime() - newest.time < minIntervalMs) return null;
  }
  const dir = historyDir(rootPath);
  await fs.mkdir(dir, { recursive: true });
  const name = fileNameFor(now, reason);
  const target = path.join(dir, name);
  const temp = `${target}.tmp`;
  const data = await gzip(Buffer.from(raw, 'utf8'));
  await fs.writeFile(temp, data);
  await fs.rename(temp, target);
  await pruneProjectSnapshots(rootPath, keep);
  return { ...parseName(name), size: data.length };
};

/** Reads one snapshot's text. `file` must be a name from listProjectSnapshots, never a path. */
const readProjectSnapshot = async (rootPath, file) => {
  if (typeof file !== 'string' || !FILE_PATTERN.test(file)) throw new Error('Not a project snapshot name.');
  const data = await fs.readFile(path.join(historyDir(rootPath), file));
  return (await gunzip(data)).toString('utf8');
};

module.exports = {
  HISTORY_DIR_NAME,
  DEFAULT_KEEP,
  DEFAULT_MIN_INTERVAL_MS,
  historyDir,
  fileNameFor,
  parseName,
  listProjectSnapshots,
  pruneProjectSnapshots,
  KEPT_PREFIX,
  MAX_KEPT,
  snapshotProjectText,
  readProjectSnapshot,
};
