// Pronunciation list for the Voice page: "Write → Say as" pairs applied to the text just before it is
// spoken (every engine), never to the text shown or stored. Whole words only, with Latin and Devanagari
// (or any other script) word boundaries; the longest entry wins where several start at the same place.

export type PronunciationEntry = {
  /** The word or phrase as written in the script. */
  write: string;
  /** What the voice should read instead. */
  say: string;
  /** Only replace when the letter case matches exactly (default: any case). */
  matchCase?: boolean;
};

// Letters, combining marks (Devanagari vowel signs and virama are marks) and digits count as "inside a word".
const WORD_CHAR = /[\p{L}\p{M}\p{N}_]/u;
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Trims, drops rows without a written form and keeps the last row for the same word (and case rule). */
export const sanitizePronunciations = (list: unknown): PronunciationEntry[] => {
  if (!Array.isArray(list)) return [];
  const byKey = new Map<string, PronunciationEntry>();
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = raw as Record<string, unknown>;
    const write = typeof entry.write === 'string' ? entry.write.trim().normalize('NFC') : '';
    if (!write) continue;
    const say = typeof entry.say === 'string' ? entry.say.trim() : '';
    const matchCase = entry.matchCase === true;
    const key = `${matchCase ? 'c' : 'i'}:${matchCase ? write : write.toLowerCase()}`;
    byKey.delete(key);
    byKey.set(key, matchCase ? { write, say, matchCase } : { write, say });
  }
  return [...byKey.values()];
};

type Compiled = { pattern: RegExp; say: string; length: number };

const compile = (entries: PronunciationEntry[]): Compiled[] =>
  sanitizePronunciations(entries)
    .map((entry) => {
      const chars = [...entry.write];
      // A boundary only makes sense on a side where the entry itself starts or ends inside a word ("C++" has none at the end).
      const lead = WORD_CHAR.test(chars[0]) ? '(?<![\\p{L}\\p{M}\\p{N}_])' : '';
      const trail = WORD_CHAR.test(chars[chars.length - 1]) ? '(?![\\p{L}\\p{M}\\p{N}_])' : '';
      const body = escapeRegExp(entry.write).replace(/\s+/g, '\\s+');
      return { pattern: new RegExp(`${lead}${body}${trail}`, entry.matchCase ? 'uy' : 'iuy'), say: entry.say, length: entry.write.length };
    })
    .sort((a, b) => b.length - a.length);

/** The text the voice reads: every listed word replaced, longest first, in one pass (a replacement is never replaced again). */
export const applyPronunciations = (text: string, entries: PronunciationEntry[]): string => {
  const source = String(text || '');
  const compiled = compile(entries);
  if (!compiled.length || !source) return source;
  const normalized = source.normalize('NFC');
  let out = '';
  let index = 0;
  while (index < normalized.length) {
    let matched = false;
    for (const entry of compiled) {
      entry.pattern.lastIndex = index;
      const found = entry.pattern.exec(normalized);
      if (found) {
        out += entry.say;
        index += found[0].length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      const code = normalized.codePointAt(index)!;
      const char = String.fromCodePoint(code);
      out += char;
      index += char.length;
    }
  }
  return out;
};

/** Reads an imported JSON file: a list of { write, say, matchCase } or an object { "AI": "A I" }. Throws on anything else. */
export const parsePronunciationJson = (raw: string): PronunciationEntry[] => {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error('This file is not valid JSON.'); }
  const list = parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Array.isArray((parsed as { entries?: unknown }).entries)
    ? (parsed as { entries: unknown[] }).entries
    : parsed;
  if (Array.isArray(list)) {
    const entries = sanitizePronunciations(list);
    if (list.length && !entries.length) throw new Error('No entry in this file has a "write" value.');
    return entries;
  }
  if (list && typeof list === 'object') {
    return sanitizePronunciations(Object.entries(list as Record<string, unknown>)
      .filter(([, say]) => typeof say === 'string')
      .map(([write, say]) => ({ write, say })));
  }
  throw new Error('Expected a list of { "write": …, "say": … } entries.');
};

/** The JSON the Export button saves. */
export const pronunciationsToJson = (entries: PronunciationEntry[]) =>
  JSON.stringify({ version: 1, entries: sanitizePronunciations(entries) }, null, 2);

/** Adds or updates entries (same word and case rule), or replaces the whole list. */
export const mergePronunciations = (current: PronunciationEntry[], incoming: PronunciationEntry[], mode: 'add' | 'replace' = 'add') =>
  sanitizePronunciations(mode === 'replace' ? incoming : [...current, ...incoming]);

const STORAGE_KEY = 'voice_studio_pronunciations_v1';
/** Fired on window when the list changes outside the Voice page (agent tools), so the page reloads it. */
export const PRONUNCIATIONS_CHANGED_EVENT = 'voice-pronunciations-changed';

const storage = (): Storage | null => {
  try { return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null; } catch { return null; }
};

export const loadPronunciations = (): PronunciationEntry[] => {
  try { return sanitizePronunciations(JSON.parse(storage()?.getItem(STORAGE_KEY) || '[]')); } catch { return []; }
};

export const savePronunciations = (entries: PronunciationEntry[], options: { announce?: boolean } = {}) => {
  try { storage()?.setItem(STORAGE_KEY, JSON.stringify(sanitizePronunciations(entries))); } catch { /* storage full or blocked */ }
  if (options.announce && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(PRONUNCIATIONS_CHANGED_EVENT));
  }
};
