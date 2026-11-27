// What the voices said, kept on this computer between sessions. voiceLineCache.ts remembers a spoken piece until the editor is
// closed; this keeps the same pieces (the sound and what goes with it) so that Speak after a restart, or after a crash, asks a
// voice only for the lines that are new or changed, and a paid engine is not billed twice for the same line.
//
// Where the pieces are written is passed in (the app uses one browser database, the tests a Map), so all of this runs under
// node's test runner. Nothing here ever throws to its caller: a store that cannot be opened or written to is a store that
// remembers nothing, and the voices are asked as before.
import type { MediaItem } from '../types.ts';

/** What a clip is besides its address and its id (both are made again when the line is brought back). */
export type StoredItem = Omit<MediaItem, 'url' | 'id'>;

export type StoredLine = {
  key: string;
  mime: string;
  bytes: Uint8Array;
  item: StoredItem;
  savedAt: number;
  usedAt: number;
};

/** What is known of a line without reading its sound. */
export type LineInfo = { key: string; size: number; savedAt: number; usedAt: number };

export type LineBackend = {
  list: () => Promise<LineInfo[]>;
  read: (key: string) => Promise<StoredLine | undefined>;
  write: (line: StoredLine) => Promise<void>;
  /** Marks a line as used just now (the oldest used go first when the memory is full). */
  touch: (key: string, usedAt: number) => Promise<void>;
  remove: (keys: string[]) => Promise<void>;
  clear: () => Promise<void>;
};

export type LineLimits = {
  /** The most sound kept, in bytes. The lines used longest ago are dropped first. */
  maxBytes: number;
  /** A line not used for this long is dropped. */
  maxAgeMs: number;
  /** A longer clip than this is not kept (it is a blob address the app cannot read back in any case). */
  maxLineBytes: number;
};

export const DEFAULT_LINE_LIMITS: LineLimits = {
  maxBytes: 300 * 1024 * 1024,
  maxAgeMs: 30 * 24 * 60 * 60 * 1000,
  maxLineBytes: 8 * 1024 * 1024,
};

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** The keys of the lines to drop: those not used for too long, then the longest unused until what is left fits. */
export const planEviction = (infos: LineInfo[], limits: LineLimits, now: number): string[] => {
  const drop = new Set<string>();
  const alive: LineInfo[] = [];
  for (const info of infos) {
    const unreadable = !info || typeof info.key !== 'string' || !finite(info.size) || info.size <= 0 || !finite(info.usedAt);
    if (unreadable) { if (info && typeof info.key === 'string') drop.add(info.key); continue; }
    if (now - info.usedAt > limits.maxAgeMs) { drop.add(info.key); continue; }
    alive.push(info);
  }
  // A clock set back must not make a line immortal: a time in the future counts as now.
  const usedAt = (info: LineInfo) => Math.min(info.usedAt, now);
  alive.sort((a, b) => usedAt(a) - usedAt(b) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  let total = alive.reduce((sum, info) => sum + info.size, 0);
  for (const info of alive) {
    if (total <= limits.maxBytes) break;
    drop.add(info.key);
    total -= info.size;
  }
  return [...drop];
};

const text = (value: unknown, max: number): string | undefined => (typeof value === 'string' ? value.slice(0, max) : undefined);

/**
 * The part of a clip that is worth keeping, taken field by field: what comes back from the store is never trusted to be
 * a clip (a damaged or older record gives nothing), and a field that is wrong is dropped with the rest of its list.
 */
export const cleanStoredItem = (raw: unknown): StoredItem | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const source = raw as Record<string, unknown>;
  const name = text(source.name, 200);
  if (!name) return undefined;
  const item: StoredItem = { name, type: 'audio', source: 'generated' };
  const generatedBy = text(source.generatedBy, 300);
  if (generatedBy) item.generatedBy = generatedBy;
  const prompt = text(source.prompt, 60_000);
  if (prompt !== undefined) item.prompt = prompt;
  if (finite(source.duration) && source.duration >= 0) item.duration = source.duration;
  if (Array.isArray(source.wordTimings) && source.wordTimings.length) {
    const words = source.wordTimings as Array<Record<string, unknown>>;
    const sound = words.every((word) => word && typeof word.text === 'string' && finite(word.start) && finite(word.end) && word.end >= word.start);
    if (sound) {
      item.wordTimings = words.map((word) => ({ text: String(word.text), start: Number(word.start), end: Number(word.end) }));
      if (source.wordTimingSource === 'edge' || source.wordTimingSource === 'transcript' || source.wordTimingSource === 'sound') item.wordTimingSource = source.wordTimingSource;
    }
  }
  if (Array.isArray(source.speechRuns) && source.speechRuns.length) {
    const runs = source.speechRuns as Array<Record<string, unknown>>;
    if (runs.every((run) => run && finite(run.start) && finite(run.end) && run.end >= run.start)) item.speechRuns = runs.map((run) => ({ start: Number(run.start), end: Number(run.end) }));
  }
  return item;
};

export type Sound = { bytes: Uint8Array; mime: string };

export type LineStoreDeps = {
  backend: LineBackend;
  /** The sound inside a clip's address (a data: address, or a blob: address the page made), or nothing when it cannot be read here. */
  toBytes: (url: string) => Sound | undefined | Promise<Sound | undefined>;
  /** An address the app can play for a line that comes back. */
  toUrl: (bytes: Uint8Array, mime: string) => string;
  newId: () => string;
  now?: () => number;
  limits?: Partial<LineLimits>;
};

export type LineStoreStats = {
  lines: number;
  bytes: number;
  /** false until the earlier lines have been looked up, and for good when the store cannot be opened. */
  ready: boolean;
  enabled: boolean;
  /** The reason the last attempt to keep or read lines failed, in words; empty when all is well. */
  error: string;
};

const reason = (error: unknown): string => {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  return (message || 'The browser would not keep the lines.').slice(0, 200);
};

export const createLineStore = (deps: LineStoreDeps) => {
  const now = deps.now ?? Date.now;
  const limits: LineLimits = { ...DEFAULT_LINE_LIMITS, ...deps.limits };
  const index = new Map<string, LineInfo>();
  const listeners = new Set<() => void>();
  let enabled = true;
  let ready = false;
  let error = '';
  // Writes and removals run one after the other, so the index and the backend never disagree about what is kept.
  let chain: Promise<unknown> = Promise.resolve();
  const queue = <T>(job: () => Promise<T>): Promise<T> => {
    const run = chain.then(job, job);
    chain = run.catch(() => undefined);
    return run;
  };
  const changed = () => { for (const listener of [...listeners]) { try { listener(); } catch { /* a listener's fault is its own */ } } };

  const prune = async () => {
    const drop = planEviction([...index.values()], limits, now());
    if (!drop.length) return;
    await deps.backend.remove(drop);
    for (const key of drop) index.delete(key);
  };

  const loading: Promise<void> = (async () => {
    try {
      const infos = await deps.backend.list();
      for (const info of Array.isArray(infos) ? infos : []) {
        if (info && typeof info.key === 'string' && finite(info.size) && finite(info.savedAt) && finite(info.usedAt)) index.set(info.key, { key: info.key, size: info.size, savedAt: info.savedAt, usedAt: info.usedAt });
      }
      ready = true;
      // Not queued: a write waits for this to finish, so queueing it behind a write would wait for itself.
      await prune();
    } catch (failure) {
      error = reason(failure);
    }
    changed();
  })();

  const forgetKeys = (keys: string[]) => {
    for (const key of keys) index.delete(key);
    return queue(() => deps.backend.remove(keys)).catch((failure) => { error = reason(failure); });
  };

  /** Whether this line is kept. Known without reading its sound, so planning and cost sums stay instant. */
  const has = (key: string): boolean => enabled && ready && index.has(key);

  /** The clip for a kept line, with a new id and an address the app can play; nothing when it is not kept or cannot be read. */
  const restore = async (key: string): Promise<MediaItem | undefined> => {
    if (!has(key)) return undefined;
    try {
      const line = await deps.backend.read(key);
      const item = line && line.key === key ? cleanStoredItem(line.item) : undefined;
      const sound = line && ArrayBuffer.isView(line.bytes) && line.bytes.byteLength > 0 && typeof line.mime === 'string' && line.mime.startsWith('audio/');
      if (!line || !item || !sound) {
        // Gone or damaged: forget it, so the voice is asked again and the new answer is kept in its place.
        await forgetKeys([key]);
        changed();
        return undefined;
      }
      const usedAt = now();
      const known = index.get(key);
      if (known) known.usedAt = usedAt;
      void queue(() => deps.backend.touch(key, usedAt)).catch(() => undefined);
      return { ...item, id: deps.newId(), url: deps.toUrl(line.bytes, line.mime) };
    } catch (failure) {
      error = reason(failure);
      return undefined;
    }
  };

  /** Keeps a clip the voice just made. Never throws; the answer says whether it was kept. */
  const save = (key: string, item: MediaItem): Promise<boolean> => {
    if (!enabled || typeof key !== 'string' || !key) return Promise.resolve(false);
    const clean = cleanStoredItem(item);
    // The sound is read now, not when this line's turn comes: a blob: address can be given up by then. An address that cannot be read
    // is a line that is not kept, not a fault.
    const reading: Promise<Sound | undefined> = clean && typeof item.url === 'string'
      ? Promise.resolve().then(() => deps.toBytes(item.url)).catch(() => undefined)
      : Promise.resolve(undefined);
    return queue(async () => {
      await loading;
      if (!enabled || !ready) return false;
      const sound = await reading;
      if (!clean || !sound || !ArrayBuffer.isView(sound.bytes) || typeof sound.mime !== 'string' || sound.bytes.byteLength === 0 || sound.bytes.byteLength > limits.maxLineBytes || !sound.mime.startsWith('audio/')) return false;
      const stamp = now();
      const line: StoredLine = { key, mime: sound.mime, bytes: sound.bytes, item: clean, savedAt: stamp, usedAt: stamp };
      try {
        await deps.backend.write(line);
      } catch (first) {
        // Full, most likely: make room by dropping the lines unused longest (a quarter of them), then try once more.
        const oldest = [...index.values()].sort((a, b) => a.usedAt - b.usedAt).slice(0, Math.max(1, Math.ceil(index.size / 4))).map((info) => info.key);
        try {
          if (oldest.length) { await deps.backend.remove(oldest); for (const old of oldest) index.delete(old); }
          await deps.backend.write(line);
        } catch {
          error = reason(first);
          changed();
          return false;
        }
      }
      index.set(key, { key, size: sound.bytes.byteLength, savedAt: stamp, usedAt: stamp });
      error = '';
      try { await prune(); } catch (failure) { error = reason(failure); }
      changed();
      return true;
    }).catch((failure) => { error = reason(failure); changed(); return false; });
  };

  /** Forgets every kept line. */
  const forget = async (): Promise<void> => {
    index.clear();
    // After the first look at what was kept, or that look would put back lines this has just forgotten.
    await queue(async () => { await loading; index.clear(); await deps.backend.clear(); }).catch((failure) => { error = reason(failure); });
    changed();
  };

  /** Off: nothing is kept or reused, and what was kept is forgotten (a line that is not wanted is not left lying around). */
  const setEnabled = (on: boolean) => {
    if (enabled === on) return;
    enabled = on;
    if (!on) void forget(); else changed();
  };

  const stats = (): LineStoreStats => {
    let bytes = 0;
    for (const info of index.values()) bytes += info.size;
    return { lines: index.size, bytes, ready, enabled, error };
  };

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };

  /** Answers when every keeping and forgetting asked for so far is done (the speaker never waits for it; the tests do). */
  const whenIdle = (): Promise<void> => chain.then(() => undefined, () => undefined);

  return { has, restore, save, forget, setEnabled, stats, subscribe, ready: () => loading, whenIdle };
};

export type LineStore = ReturnType<typeof createLineStore>;
