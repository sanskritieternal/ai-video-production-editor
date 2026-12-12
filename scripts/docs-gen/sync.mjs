// Guide sync: builds the generated documents in memory (generator.mjs), compares them with the files on disk,
// archives the previous version, writes the new one and records the attempt in docs/history/index.json.
// Used by scripts/build-docs.mjs (command line, release build) and by the Run button (Vite dev server).
// See docs/GUIDE_SYNC.md.

import fs from 'node:fs';
import path from 'node:path';
import { generate, gitInfo, REPORT_FILE, SNAPSHOT_FILE } from './generator.mjs';

export const HISTORY_DIR = 'docs/history';
export const HISTORY_INDEX = HISTORY_DIR + '/index.json';
/** A sync fails when it finds fewer than this share of the items the last sync found: the parser has most likely broken. */
export const MIN_ITEM_RATIO = 0.5;
/** Files that follow a sync but never count as a change on their own, and are not archived. */
const NOT_ARCHIVED = new Set([SNAPSHOT_FILE]);
const FOLLOWS_OTHERS = new Set([REPORT_FILE]);

const pad = (n) => String(n).padStart(2, '0');

/** 2026-12-12_153045 (local time): the name of a history folder. */
export function stampId(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

const readIfExists = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);

export function readHistory(repo) {
  const text = readIfExists(path.join(repo, HISTORY_INDEX));
  if (!text) return { version: 1, entries: [] };
  try {
    const parsed = JSON.parse(text);
    return { version: 1, entries: Array.isArray(parsed.entries) ? parsed.entries : [] };
  } catch {
    throw new Error(HISTORY_INDEX + ' is not valid JSON; fix or delete it before syncing');
  }
}

function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, file);
}

function appendHistory(repo, entry) {
  const history = readHistory(repo);
  history.entries.push(entry);
  writeAtomic(path.join(repo, HISTORY_INDEX), JSON.stringify(history, null, 1) + '\n');
}

/** Which generated files differ from the ones on disk. The report and snapshot follow the others and are not counted alone. */
export function changedFiles(repo, files) {
  const changed = [];
  for (const [rel, text] of files) {
    if (FOLLOWS_OTHERS.has(rel) || rel === SNAPSHOT_FILE) continue;
    const onDisk = readIfExists(path.join(repo, rel));
    // Line endings are ignored: a Windows checkout may turn every file into CRLF.
    if (onDisk === null || onDisk.split('\r\n').join('\n') !== text.split('\r\n').join('\n')) changed.push(rel);
  }
  return changed.sort();
}

/**
 * @param opts.repo     absolute path of the repository
 * @param opts.mode     'write' (default), 'check' (write nothing, say whether the files are stale) or 'dry' (also return the report)
 * @param opts.trigger  who asked: 'cli', 'build', 'dev-button', 'source-tree'
 * @param opts.version  the app version, recorded in the history
 * @returns {status: 'ok'|'unchanged'|'stale'|'failed', counts, files, entry, error, report}
 */
export function runSync({ repo, mode = 'write', trigger = 'cli', version = '', now = new Date() }) {
  const base = { status: 'failed', counts: null, files: [], entry: null, error: null, report: '' };
  const id = stampId(now);
  let gen;
  try {
    const prevText = readIfExists(path.join(repo, SNAPSHOT_FILE));
    const previous = prevText ? JSON.parse(prevText) : null;
    gen = generate(repo, previous ? previous.items ?? {} : null);
    if (previous) {
      const before = Object.keys(previous.items ?? {}).length;
      const after = Object.keys(gen.snapshot).length;
      if (before > 20 && after < before * MIN_ITEM_RATIO) {
        throw new Error(`the sync found ${after} items but the last one found ${before}; the source layout probably changed and the parser needs a look. Nothing was written.`);
      }
    }
  } catch (err) {
    return failure(repo, mode, base, { id, now, version, trigger }, err);
  }

  const counts = gen.diff ? { new: gen.diff.new.length, removed: gen.diff.removed.length, changed: gen.diff.changed.length } : { new: 0, removed: 0, changed: 0, firstRun: true };
  const changed = changedFiles(repo, gen.files);
  const report = gen.files.get(REPORT_FILE) ?? '';
  if (mode === 'dry') return { ...base, status: changed.length ? 'stale' : 'unchanged', counts, files: changed, report };
  if (changed.length === 0) return { ...base, status: 'unchanged', counts: { new: 0, removed: 0, changed: 0 }, files: [] };
  if (mode === 'check') return { ...base, status: 'stale', counts, files: changed };

  // Archive the previous version of every file that will change, then write.
  const dir = path.join(repo, HISTORY_DIR, id);
  const toWrite = [...changed, ...[REPORT_FILE, SNAPSHOT_FILE]];
  const undo = [];
  try {
    for (const rel of changed) {
      if (NOT_ARCHIVED.has(rel)) continue;
      const old = readIfExists(path.join(repo, rel));
      if (old !== null) writeAtomic(path.join(dir, 'before', rel), old);
      writeAtomic(path.join(dir, 'after', rel), gen.files.get(rel));
    }
    writeAtomic(path.join(dir, 'report.md'), report);
    for (const rel of toWrite) {
      const file = path.join(repo, rel);
      undo.push([file, readIfExists(file)]);
      writeAtomic(file, gen.files.get(rel));
    }
  } catch (err) {
    for (const [file, old] of undo.reverse()) {
      if (old === null) fs.rmSync(file, { force: true }); else fs.writeFileSync(file, old, 'utf8');
    }
    fs.rmSync(dir, { recursive: true, force: true });
    return failure(repo, mode, base, { id, now, version, trigger }, err);
  }
  const [commit] = gitInfo(repo);
  const entry = {
    id, time: now.toISOString(), version, trigger, status: 'ok', commit: commit || '',
    counts, files: changed, warnings: gen.warnings.length,
  };
  appendHistory(repo, entry);
  return { ...base, status: 'ok', counts, files: changed, entry, report };
}

function failure(repo, mode, base, who, err) {
  const message = err instanceof Error ? err.message : String(err);
  const result = { ...base, status: 'failed', error: message };
  if (mode !== 'write') return result;
  const entry = { id: who.id, time: who.now.toISOString(), version: who.version, trigger: who.trigger, status: 'failed', error: message, counts: null, files: [], warnings: 0 };
  try { appendHistory(repo, entry); result.entry = entry; } catch { /* the failure itself is still reported to the caller */ }
  return result;
}
