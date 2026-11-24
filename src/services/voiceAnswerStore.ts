// What a paid service answered, kept on this computer between sessions: the words a speech-to-text service heard in a clip, and what a text
// model translated. voiceLineStore.ts keeps the sound the voices made; this keeps the answers of the steps before the voice, so a dub that is run
// again after a restart asks for nothing it already has (and, because the same words come back, the voice lines kept for them are found too).
//
// Where the answers are written is passed in (the app uses one browser database, the tests a Map), so all of this runs under node's test runner.
// Nothing here throws to its caller: a store that cannot be opened or written to remembers nothing and the services are asked as before.
import { planEviction, type LineInfo, type LineLimits } from './voiceLineStore.ts';

export type StoredAnswer = { key: string; kind: string; value: string; savedAt: number; usedAt: number };

/** What is known of an answer without reading it (the same facts as for a line, so the same eviction applies). */
export type AnswerInfo = LineInfo;

export type AnswerBackend = {
  list: () => Promise<AnswerInfo[]>;
  read: (key: string) => Promise<StoredAnswer | undefined>;
  write: (answer: StoredAnswer) => Promise<void>;
  touch: (key: string, usedAt: number) => Promise<void>;
  remove: (keys: string[]) => Promise<void>;
  clear: () => Promise<void>;
};

export type AnswerLimits = {
  /** The most text kept, in characters. The answers used longest ago are dropped first. */
  maxBytes: number;
  /** An answer not used for this long is dropped. */
  maxAgeMs: number;
  /** A longer answer than this is not kept. */
  maxValueBytes: number;
};

export const DEFAULT_ANSWER_LIMITS: AnswerLimits = {
  maxBytes: 50 * 1024 * 1024,
  maxAgeMs: 30 * 24 * 60 * 60 * 1000,
  maxValueBytes: 4 * 1024 * 1024,
};

export type AnswerStoreDeps = {
  backend: AnswerBackend;
  now?: () => number;
  limits?: Partial<AnswerLimits>;
};

export type AnswerStoreStats = {
  answers: number;
  bytes: number;
  ready: boolean;
  enabled: boolean;
  /** The reason the last attempt to keep or read an answer failed, in words; empty when all is well. */
  error: string;
};

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const reason = (error: unknown): string => {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  return (message || 'The browser would not keep the answers.').slice(0, 200);
};

export const createAnswerStore = (deps: AnswerStoreDeps) => {
  const now = deps.now ?? Date.now;
  const limits: AnswerLimits = { ...DEFAULT_ANSWER_LIMITS, ...deps.limits };
  // The eviction of voiceLineStore.ts is by size and age, which is all that is needed here too.
  const evictionLimits: LineLimits = { maxBytes: limits.maxBytes, maxAgeMs: limits.maxAgeMs, maxLineBytes: limits.maxValueBytes };
  const index = new Map<string, AnswerInfo>();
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
    const drop = planEviction([...index.values()], evictionLimits, now());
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

  const has = (key: string): boolean => enabled && ready && index.has(key);

  /** The kept answer, or nothing when there is none, it is damaged, or the store is off or cannot be read. */
  const get = async (key: string): Promise<string | undefined> => {
    await loading;
    if (!has(key)) return undefined;
    try {
      const answer = await deps.backend.read(key);
      if (!answer || answer.key !== key || typeof answer.value !== 'string' || !answer.value || typeof answer.kind !== 'string') {
        // Gone or damaged: forget it, so the service is asked again and the new answer is kept in its place.
        await forgetKeys([key]);
        changed();
        return undefined;
      }
      const usedAt = now();
      const known = index.get(key);
      if (known) known.usedAt = usedAt;
      void queue(() => deps.backend.touch(key, usedAt)).catch(() => undefined);
      return answer.value;
    } catch (failure) {
      error = reason(failure);
      return undefined;
    }
  };

  /** Keeps an answer. Never throws; the answer says whether it was kept. */
  const set = (key: string, kind: string, value: string): Promise<boolean> => {
    if (!enabled || typeof key !== 'string' || !key || typeof kind !== 'string' || typeof value !== 'string' || !value || value.length > limits.maxValueBytes) return Promise.resolve(false);
    return queue(async () => {
      await loading;
      if (!enabled || !ready) return false;
      const stamp = now();
      const answer: StoredAnswer = { key, kind: kind.slice(0, 40), value, savedAt: stamp, usedAt: stamp };
      try {
        await deps.backend.write(answer);
      } catch (first) {
        // Full, most likely: make room by dropping the answers unused longest (a quarter of them), then try once more.
        const oldest = [...index.values()].sort((a, b) => a.usedAt - b.usedAt).slice(0, Math.max(1, Math.ceil(index.size / 4))).map((info) => info.key);
        try {
          if (oldest.length) { await deps.backend.remove(oldest); for (const old of oldest) index.delete(old); }
          await deps.backend.write(answer);
        } catch {
          error = reason(first);
          changed();
          return false;
        }
      }
      index.set(key, { key, size: value.length, savedAt: stamp, usedAt: stamp });
      error = '';
      try { await prune(); } catch (failure) { error = reason(failure); }
      changed();
      return true;
    }).catch((failure) => { error = reason(failure); changed(); return false; });
  };

  /** Forgets every kept answer. */
  const forget = async (): Promise<void> => {
    index.clear();
    // After the first look at what was kept, or that look would put back answers this has just forgotten.
    await queue(async () => { await loading; index.clear(); await deps.backend.clear(); }).catch((failure) => { error = reason(failure); });
    changed();
  };

  /** Off: nothing is kept or reused, and what was kept is forgotten. */
  const setEnabled = (on: boolean) => {
    if (enabled === on) return;
    enabled = on;
    if (!on) void forget(); else changed();
  };

  const stats = (): AnswerStoreStats => {
    let bytes = 0;
    for (const info of index.values()) bytes += info.size;
    return { answers: index.size, bytes, ready, enabled, error };
  };

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };

  const whenIdle = (): Promise<void> => chain.then(() => undefined, () => undefined);

  return { has, get, set, forget, setEnabled, stats, subscribe, ready: () => loading, whenIdle };
};

export type AnswerStore = ReturnType<typeof createAnswerStore>;
