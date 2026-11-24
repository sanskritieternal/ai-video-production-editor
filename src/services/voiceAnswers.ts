// The step between a paid service and the kept answers of voiceAnswerStore.ts: "ask the service, unless the same question was answered before".
// The question is turned into a key (a SHA-256 of what was asked, so no text of a script is used as a name), the answer is checked on its way
// back (a damaged or older record is the same as no record), and a service that failed leaves nothing behind. Pure and injectable, so it runs
// under node's test runner; the app's own wiring is in voiceAnswersApp.ts.
import type { SubtitleWordTiming } from '../types.ts';
import type { TimedTranscript } from './transcriptionService.ts';

export type AnswerKeeper = {
  get: (key: string) => Promise<string | undefined>;
  set: (key: string, kind: string, value: string) => unknown;
};

export type AnswerMemoryDeps = {
  store?: AnswerKeeper;
  /** A lower-case hex SHA-256 of the text, or nothing when this window cannot make one (then nothing is kept). */
  hash: (text: string) => Promise<string | undefined>;
};

/** How a value becomes the text that is kept, and back. A value that does not survive the trip is not kept and not believed. */
export type Codec<T> = {
  encode: (value: T) => string | undefined;
  decode: (text: string) => T | undefined;
};

export type RememberOptions = {
  /** Ask the service again even if there is a kept answer, and keep the new answer in its place. */
  fresh?: boolean;
};

export type Remembered<T> = { value: T; kept: boolean };

export const textCodec: Codec<string> = {
  encode: (value) => (typeof value === 'string' && value.trim() ? value : undefined),
  decode: (text) => (typeof text === 'string' && text.trim() ? text : undefined),
};

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** A transcript field by field: what comes back from the store is never trusted to be one. */
export const cleanTranscript = (raw: unknown): TimedTranscript | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const source = raw as Record<string, unknown>;
  if (typeof source.transcript !== 'string' || typeof source.provider !== 'string' || typeof source.modelId !== 'string' || !Array.isArray(source.words)) return undefined;
  const words: SubtitleWordTiming[] = [];
  for (const entry of source.words as Array<Record<string, unknown>>) {
    if (!entry || typeof entry.text !== 'string' || !entry.text || !finite(entry.start) || !finite(entry.end) || entry.end < entry.start || entry.start < 0) return undefined;
    words.push({ text: entry.text, start: entry.start, end: entry.end, ...(typeof entry.speakerId === 'string' && entry.speakerId ? { speakerId: entry.speakerId } : {}) });
  }
  // Nothing heard is not worth keeping: asking again may hear something.
  if (!words.length && !source.transcript.trim()) return undefined;
  return {
    transcript: source.transcript.slice(0, 2_000_000), words, provider: source.provider.slice(0, 60), modelId: source.modelId.slice(0, 80),
    ...(typeof source.languageCode === 'string' && source.languageCode ? { languageCode: source.languageCode.slice(0, 20) } : {}),
  };
};

export const transcriptCodec: Codec<TimedTranscript> = {
  encode: (value) => { const clean = cleanTranscript(value); return clean ? JSON.stringify(clean) : undefined; },
  decode: (text) => { try { return cleanTranscript(JSON.parse(text)); } catch { return undefined; } },
};

export const createAnswerMemory = (deps: AnswerMemoryDeps) => {
  /** The key for a question: the kind and every part of it, hashed. Nothing when there is no store or no way to hash. */
  const keyFor = async (kind: string, parts: string[]): Promise<string | undefined> => {
    if (!deps.store) return undefined;
    try {
      // A part that is not text is written as text, and a separator that cannot be typed keeps "ab"+"c" apart from "a"+"bc".
      const digest = await deps.hash([kind, ...parts.map((part) => String(part))].join('\u0000'));
      return digest ? `${kind}:${digest}` : undefined;
    } catch { return undefined; }
  };

  /** Asks `work` for the answer unless the same question has a kept answer. Never throws on its own account: only `work` can. */
  const remember = async <T>(kind: string, parts: string[], work: () => Promise<T>, codec: Codec<T>, options: RememberOptions = {}): Promise<Remembered<T>> => {
    const key = await keyFor(kind, parts);
    const store = deps.store;
    if (key && store && !options.fresh) {
      const hit = await store.get(key).catch(() => undefined);
      const value = typeof hit === 'string' ? codec.decode(hit) : undefined;
      if (value !== undefined) return { value, kept: true };
    }
    const value = await work();
    const text = key && store ? codec.encode(value) : undefined;
    if (key && store && text) {
      try { void Promise.resolve(store.set(key, kind, text)).catch(() => undefined); } catch { /* the answer is returned either way */ }
    }
    return { value, kept: false };
  };

  /**
   * The kept replies to prompts of one provider and model, in the shape translateScript takes: a prompt asked of another provider or model is
   * another question, and a reply with nothing in it is not kept.
   */
  const promptKeeper = (kind: string, namespace: string) => ({
    get: async (prompt: string): Promise<string | undefined> => {
      const key = await keyFor(kind, [namespace, prompt]);
      return key && deps.store ? deps.store.get(key) : undefined;
    },
    set: async (prompt: string, reply: string): Promise<void> => {
      const key = await keyFor(kind, [namespace, prompt]);
      if (key && deps.store && typeof reply === 'string' && reply.trim()) await deps.store.set(key, kind, reply);
    },
  });

  return { keyFor, remember, promptKeeper };
};

export type AnswerMemory = ReturnType<typeof createAnswerMemory>;
