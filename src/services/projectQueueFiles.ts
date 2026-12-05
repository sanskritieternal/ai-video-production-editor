/**
 * Keeps the Bulk queue and the batch checkpoints WITH THE PROJECT instead of only in this computer's browser storage.
 *
 * Before: one global queue (shared by every project, capped at 1,000 rows by the size of localStorage) and checkpoints that
 * stayed on the machine that made them. Now each project folder holds its own `bulk-queue.json` and `batch-checkpoints.json`,
 * so the queue follows the project, a copied project keeps its pending work, and a restart on another machine can resume.
 */
import type { BatchCheckpoint } from './batchRun.ts';

export const BULK_QUEUE_FILE = 'bulk-queue.json';
export const CHECKPOINT_FILE = 'batch-checkpoints.json';

/** Reads and writes small text files inside one project folder. */
export type ProjectFileIo = {
  read: (relativePath: string) => Promise<string | null>;
  write: (relativePath: string, text: string) => Promise<void>;
};

type CheckpointMap = Record<string, BatchCheckpoint>;
type KeyValueStore = { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void; removeItem: (key: string) => void };

const parseMap = (text: string | null): CheckpointMap => {
  if (!text) return {};
  try {
    const data = JSON.parse(text);
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as CheckpointMap) : {};
  } catch {
    return {};
  }
};

const usable = (value: unknown): value is BatchCheckpoint =>
  Boolean(value) && typeof value === 'object' && Array.isArray((value as BatchCheckpoint).pending) && (value as BatchCheckpoint).pending.length > 0
  && typeof (value as BatchCheckpoint).page === 'string' && typeof (value as BatchCheckpoint).projectKey === 'string';

export type CheckpointMirror = {
  /** Call after a checkpoint is saved (or cleared with null). */
  save: (storageKey: string, checkpoint: BatchCheckpoint | null) => void;
  /** Writes anything still waiting. */
  flush: () => Promise<void>;
};

/**
 * Loads the project's checkpoints into the browser storage (a checkpoint already there wins when it is newer), and returns the
 * mirror that keeps the file up to date from then on.
 */
export const attachCheckpointFile = async (
  io: ProjectFileIo,
  storage: KeyValueStore | null,
  options: { debounceMs?: number; setTimer?: typeof setTimeout; clearTimer?: typeof clearTimeout } = {},
): Promise<CheckpointMirror> => {
  const debounceMs = options.debounceMs ?? 400;
  const setTimer = options.setTimer ?? setTimeout;
  const clearTimer = options.clearTimer ?? clearTimeout;
  const map = parseMap(await io.read(CHECKPOINT_FILE).catch(() => null));
  for (const [key, fromFile] of Object.entries(map)) {
    if (!usable(fromFile)) { delete map[key]; continue; }
    if (!storage) continue;
    let local: BatchCheckpoint | null = null;
    try { local = JSON.parse(storage.getItem(key) || 'null'); } catch { local = null; }
    if (!usable(local) || (local.savedAt ?? 0) < (fromFile.savedAt ?? 0)) {
      try { storage.setItem(key, JSON.stringify(fromFile)); } catch { /* storage full: the file still has it */ }
    } else {
      map[key] = local; // this machine's is newer: the file will catch up on the next save
    }
  }
  let timer: ReturnType<typeof setTimeout> | null = null;
  let dirty = false;
  const write = async () => {
    timer = null;
    if (!dirty) return;
    dirty = false;
    try { await io.write(CHECKPOINT_FILE, JSON.stringify(map)); } catch (error) { console.warn('[batch] could not write the checkpoint file:', error instanceof Error ? error.message : error); }
  };
  return {
    save: (storageKey, checkpoint) => {
      if (checkpoint) map[storageKey] = checkpoint; else delete map[storageKey];
      dirty = true;
      if (timer) clearTimer(timer);
      timer = setTimer(() => { void write(); }, debounceMs);
    },
    flush: async () => { if (timer) { clearTimer(timer); timer = null; } await write(); },
  };
};

/** Fired after a project's checkpoints were loaded, so pages that already looked for one look again. */
export const CHECKPOINTS_LOADED_EVENT = 'studio:checkpoints-loaded';
