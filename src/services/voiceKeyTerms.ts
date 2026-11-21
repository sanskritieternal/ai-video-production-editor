// Key terms for transcription: the names and words of a project (the characters, and the words of the pronunciation list as written)
// handed to the transcription so it spells them the way the user does (the "hotwords" of voxwell). ElevenLabs Scribe takes them as
// `keyterms` and charges 20% more for a request that uses them, and bills at least 20 seconds when there are more than 100, so they
// are off until the user turns them on and the page stops at 100. Gemini gets them as a sentence in its instruction.
import { loadPronunciations, type PronunciationEntry } from './voicePronunciation.ts';

/** What ElevenLabs says a key term may be: at most 50 characters and 5 words, and none of these characters. */
export const KEY_TERM_MAX_CHARS = 50;
export const KEY_TERM_MAX_WORDS = 5;
const UNSUPPORTED = /[<>{}[\]\\]/;
/** ElevenLabs bills at least 20 seconds for a request with more than 100 key terms, so the page sends 100 at most. */
export const KEY_TERM_LIMIT = 100;
/** The most ElevenLabs takes in one request. */
export const KEY_TERM_HARD_LIMIT = 1000;

/** The term as it is sent, or null when ElevenLabs would refuse it (or it has no letters). Words are counted as separate where a hyphen or dot is. */
export const cleanKeyTerm = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const term = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!term || !/[\p{L}\p{N}]/u.test(term) || UNSUPPORTED.test(term)) return null;
  if (term.length > KEY_TERM_MAX_CHARS) return null;
  if (term.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).length > KEY_TERM_MAX_WORDS) return null;
  return term;
};

/** A list cleaned for sending: each term valid, no term twice (any case), at most `limit`. */
export const limitKeyTerms = (terms: unknown, limit = KEY_TERM_HARD_LIMIT): string[] => {
  if (!Array.isArray(terms)) return [];
  const max = Math.max(0, Math.min(KEY_TERM_HARD_LIMIT, Math.floor(Number.isFinite(limit) ? limit : KEY_TERM_HARD_LIMIT)));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of terms) {
    const term = cleanKeyTerm(raw);
    if (!term || seen.has(term.toLowerCase())) continue;
    seen.add(term.toLowerCase());
    if (out.length < max) out.push(term);
  }
  return out;
};

export type KeyTermSources = {
  /** Character names, first: they are what a story's speakers call each other. */
  names?: string[];
  /** The pronunciation list: each word as written, in every scope. */
  pronunciations?: PronunciationEntry[];
  extra?: string[];
};
export type KeyTermResult = {
  terms: string[];
  /** Words that cannot be a key term (too long, too many words, a character ElevenLabs does not take). */
  skipped: string[];
  /** Good terms left out because of the limit. */
  cut: number;
};

export const buildKeyTerms = (sources: KeyTermSources, limit = KEY_TERM_LIMIT): KeyTermResult => {
  const max = Math.max(0, Math.min(KEY_TERM_HARD_LIMIT, Math.floor(Number.isFinite(limit) ? limit : KEY_TERM_LIMIT)));
  const terms: string[] = [];
  const skipped: string[] = [];
  const seen = new Set<string>();
  let cut = 0;
  const ordered: unknown[] = [...(sources.names || []), ...(sources.pronunciations || []).map((entry) => entry?.write), ...(sources.extra || [])];
  for (const raw of ordered) {
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (!text) continue;
    const term = cleanKeyTerm(text);
    if (!term) { if (!skipped.includes(text)) skipped.push(text); continue; }
    if (seen.has(term.toLowerCase())) continue;
    seen.add(term.toLowerCase());
    if (terms.length >= max) cut += 1; else terms.push(term);
  }
  return { terms, skipped, cut };
};

export const KEY_TERMS_KEY = 'transcription_key_terms_v1';
const storage = (): Storage | null => {
  try { return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null; } catch { return null; }
};

/** Whether the user has turned key terms on (off until they do: Scribe charges more for them). */
export const keyTermsEnabled = (): boolean => {
  try { return storage()?.getItem(KEY_TERMS_KEY) === '1'; } catch { return false; }
};
export const setKeyTermsEnabled = (on: boolean): void => {
  try { storage()?.setItem(KEY_TERMS_KEY, on ? '1' : '0'); } catch { /* storage full or blocked */ }
};

/** The terms to send with a transcription now: none unless the user turned them on, else the characters and the pronunciation list. */
export const keyTermsForTranscription = (names: string[] = [], pronunciations: PronunciationEntry[] = loadPronunciations()): string[] =>
  keyTermsEnabled() ? buildKeyTerms({ names, pronunciations }).terms : [];

/** The sentence Gemini gets with the audio, or '' when there are no terms. */
export const keyTermsInstruction = (terms: unknown): string => {
  const list = limitKeyTerms(terms, KEY_TERM_LIMIT);
  return list.length ? `These names and terms may be spoken. Spell them exactly like this wherever they are heard: ${list.join('; ')}.` : '';
};

/** A sentence for the "this sends the sound once" question: what the terms are and what they cost. */
export const keyTermsNote = (provider: string, count: number): string => {
  if (!(count > 0)) return '';
  const words = `${count} key term${count === 1 ? '' : 's'}`;
  return provider === 'elevenlabs-scribe-v3'
    ? ` ${words} go with it, which makes ElevenLabs charge 20% more for this transcription.`
    : ` ${words} go with it in the instruction.`;
};
