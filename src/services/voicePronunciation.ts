// Pronunciation list for the Voice page: "Write → Say as" pairs applied to the text just before it is
// spoken (every engine), never to the text shown or stored. Whole words only, with Latin and Devanagari
// (or any other script) word boundaries; the longest entry wins where several start at the same place.
// An entry can be limited to a language ("gu"), to one voice, or to one voice in one language. For the same word the narrowest
// entry wins (voice and language, then voice, then language, then every voice), the idea of VoiceStudio's and voxwell's scopes.
import { sampleLanguage } from './voiceHear.ts';
import { LANGUAGES, findLanguage } from './voiceTranslate.ts';

export type PronunciationEntry = {
  /** The word or phrase as written in the script. */
  write: string;
  /** What the voice should read instead. */
  say: string;
  /** Only replace when the letter case matches exactly (default: any case). */
  matchCase?: boolean;
  /** Only for voices that speak this language (a code such as "gu"). With `voice`: that voice, when it speaks this language. */
  language?: string;
  /** Only for this voice (its id). */
  voice?: string;
};

/** What entries are matched against: the voice about to speak and the language it speaks. Without it only entries for every voice apply. */
export type PronunciationContext = { voice?: string; language?: string };
export type PronunciationScope = 'all' | 'language' | 'voice' | 'voice+language';

const SCOPE_RANK: Record<PronunciationScope, number> = { all: 0, language: 1, voice: 2, 'voice+language': 3 };

// Letters, combining marks (Devanagari vowel signs and virama are marks) and digits count as "inside a word".
const WORD_CHAR = /[\p{L}\p{M}\p{N}_]/u;
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "gu", "gu-IN" and "Gujarati" all mean Gujarati; anything else is not a language the list can use. */
const normalizeLanguage = (value: unknown): string | undefined => {
  const text = String(value ?? '').trim();
  if (!text) return undefined;
  const byName = LANGUAGES.find((language) => language.name.toLowerCase() === text.toLowerCase());
  if (byName) return byName.code;
  const base = text.toLowerCase().split(/[-_]/)[0];
  return /^[a-z]{2,3}$/.test(base) ? base : undefined;
};

const sameVoice = (left: string, right: string) => left.trim().toLowerCase() === right.trim().toLowerCase();
const isBlank = (value: unknown) => value === undefined || value === null || value === '' || (typeof value === 'string' && !value.trim());

/**
 * Trims, drops rows without a written form and keeps the last row for the same word, case rule and scope. A row whose language or voice
 * cannot be read is dropped, never turned into a row for every voice.
 */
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
    const language = normalizeLanguage(entry.language);
    if (!isBlank(entry.language) && !language) continue;
    if (!isBlank(entry.voice) && typeof entry.voice !== 'string') continue;
    const voice = typeof entry.voice === 'string' ? entry.voice.trim() : '';
    const key = `${language || ''}|${voice.toLowerCase()}|${matchCase ? 'c' : 'i'}:${matchCase ? write : write.toLowerCase()}`;
    byKey.delete(key);
    byKey.set(key, { write, say, ...(matchCase ? { matchCase } : {}), ...(language ? { language } : {}), ...(voice ? { voice } : {}) });
  }
  return [...byKey.values()];
};

export const pronunciationScope = (entry: PronunciationEntry): PronunciationScope =>
  entry.voice && entry.language ? 'voice+language' : entry.voice ? 'voice' : entry.language ? 'language' : 'all';

/** True when the entry may be used for this voice and language (an entry for every voice always may). */
export const entryApplies = (entry: PronunciationEntry, context?: PronunciationContext): boolean => {
  if (entry.voice && !(context?.voice && sameVoice(entry.voice, context.voice))) return false;
  if (entry.language && !(context?.language && normalizeLanguage(context.language) === entry.language)) return false;
  return true;
};

/** The entries that count for this voice and language: those that apply, and for the same word only the narrowest. */
export const entriesFor = (entries: PronunciationEntry[], context?: PronunciationContext): PronunciationEntry[] => {
  const best = new Map<string, { entry: PronunciationEntry; rank: number }>();
  for (const entry of sanitizePronunciations(entries)) {
    if (!entryApplies(entry, context)) continue;
    const key = `${entry.matchCase ? 'c' : 'i'}:${entry.matchCase ? entry.write : entry.write.toLowerCase()}`;
    const rank = SCOPE_RANK[pronunciationScope(entry)];
    const held = best.get(key);
    if (!held || rank >= held.rank) best.set(key, { entry, rank });
  }
  return [...best.values()].map((held) => held.entry);
};

/** True when some entry is limited to a language or a voice, so the voice that speaks a line matters. */
export const hasScopedEntries = (entries: PronunciationEntry[] | undefined): boolean => Boolean(entries?.some((entry) => entry && (entry.language || entry.voice)));

/** The context a piece of text is spoken in: the voice, and the language it speaks (from its name, or else from the letters of the text). */
export const pronunciationContext = (voice: string | undefined, text: string): PronunciationContext => ({ voice: voice || undefined, language: sampleLanguage({ voice, text }) });

const languageName = (code?: string) => (code ? findLanguage(code)?.name || code : '');

export type ScopeChoice = { scope: PronunciationScope; label: string; disabled: boolean };

/**
 * The choices of a row's "Used for" list, written with the voice the page has chosen now: every voice, voices of its language, only
 * that voice, that voice in that language. A row that already has a language or voice keeps it in the choices.
 */
export const scopeChoices = (entry: PronunciationEntry, current: PronunciationContext, nameOf: (voice: string) => string = (voice) => voice): ScopeChoice[] => {
  const language = entry.language || current.language;
  const voice = entry.voice || current.voice;
  const name = voice ? nameOf(voice) : '';
  const lang = languageName(language);
  return [
    { scope: 'all', label: 'Every voice', disabled: false },
    { scope: 'language', label: lang ? `${lang} voices` : 'Voices of one language', disabled: !language },
    { scope: 'voice', label: name ? `Only ${name}` : 'One voice', disabled: !voice },
    { scope: 'voice+language', label: name && lang ? `${name}, in ${lang}` : 'One voice, one language', disabled: !voice || !language },
  ];
};

/** The row limited to the chosen scope: the voice and language it already has, else the ones of the voice the page has chosen now. */
export const withScope = (entry: PronunciationEntry, scope: PronunciationScope, current: PronunciationContext): PronunciationEntry => {
  const { language: ownLanguage, voice: ownVoice, ...rest } = entry;
  const language = ownLanguage || current.language;
  const voice = ownVoice || current.voice;
  return { ...rest, ...(scope.includes('language') && language ? { language } : {}), ...(scope.startsWith('voice') && voice ? { voice } : {}) };
};

type Compiled = { pattern: RegExp; say: string; length: number };

const compile = (entries: PronunciationEntry[]): Compiled[] =>
  entries
    .map((entry) => {
      const chars = [...entry.write];
      // A boundary only makes sense on a side where the entry itself starts or ends inside a word ("C++" has none at the end).
      const lead = WORD_CHAR.test(chars[0]) ? '(?<![\\p{L}\\p{M}\\p{N}_])' : '';
      const trail = WORD_CHAR.test(chars[chars.length - 1]) ? '(?![\\p{L}\\p{M}\\p{N}_])' : '';
      const body = escapeRegExp(entry.write).replace(/\s+/g, '\\s+');
      return { pattern: new RegExp(`${lead}${body}${trail}`, entry.matchCase ? 'uy' : 'iuy'), say: entry.say, length: entry.write.length };
    })
    .sort((a, b) => b.length - a.length);

/**
 * The text the voice reads: every listed word replaced, longest first, in one pass (a replacement is never replaced again). The context
 * is the voice that will read it and its language; entries for another voice or language are left out, and without a context only
 * the entries for every voice are used.
 */
export const applyPronunciations = (text: string, entries: PronunciationEntry[], context?: PronunciationContext): string => {
  const source = String(text || '');
  const compiled = compile(entriesFor(entries, context));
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
    if (list.length && !entries.length) throw new Error('No entry in this file can be used: each needs a "write" value, and a "language" must be a language such as "gu" or "Gujarati".');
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
