// A sentence said twice (APP-139): Whisper can write it only once when both are in the stretch it reads, and then every word after it is placed
// too early. Where two neighbouring phrases of a stretch last about as long, they are read on their own; when they say the same words but the
// stretch has them only once, the stretch is read again as two, cut between them. Pure code (the reading is handed in), so it runs under node's
// test runner.
import type { SpeechRun } from './voiceSpeechMap.ts';
import { normalizeWord } from './voiceTiming.ts';
import { WHISPER_CHUNK, looksLikeNoise, type ChunkReading, type WhisperChunk } from './whisperChunks.ts';

export const REPEAT_CHECK = {
  /** A pause this long ends a phrase; the shorter ones inside a sentence do not. */
  phrasePause: 0.45,
  /** A shorter phrase is not checked: a word or two comes again too often to mean anything. */
  minSeconds: 0.8,
  /** Two phrases may be the same words when the shorter lasts at least this share of the longer. */
  likeness: 0.75,
  /** The most pairs of one stretch that are read on their own, the most alike first. */
  maxPairs: 2,
  /** A phrase of fewer words is not trusted as a sign. */
  minWords: 3,
  /** How often a stretch may be cut again (a sentence said three or four times). */
  maxDepth: 3,
  /**
   * Two readings of one sentence (said twice) have at least this share of their letters alike. Measured on real Hindi (Whisper small, the same sentence by
   * two speakers): 0.73 to 0.80 for the same sentence, 0.03 to 0.21 for different sentences; at most one word in five alike did not hold (APP-553).
   */
  sentenceLikeness: 0.55,
  /** A whole reading shorter than this many times one phrase's reading cannot hold the phrase twice. */
  oneCopyLength: 1.6,
  /** A word said this many times in a row is a loop of the model, not speech. */
  loopRun: 4,
} as const;

/**
 * Whisper small and turbo can fall into a loop on real speech: one word, or one letter, written over and over until the limit (APP-543: about one
 * Hindi sentence in four). A word said `loopRun` times in a row is kept once, and a letter said many times in a row is kept once. `looped` says
 * something was cut. When a loop swallowed nearly everything, nothing is kept: one word out of forty is not a reading.
 */
export const trimLoops = (raw: string): { text: string; looped: boolean } => {
  const original = String(raw || '').trim();
  const tokens = original.split(/\s+/).filter(Boolean).map((token) => token.replace(/(.)\1{7,}/gu, '$1'));
  const kept: string[] = [];
  let at = 0;
  while (at < tokens.length) {
    let end = at + 1;
    while (end < tokens.length && normalizeWord(tokens[end]) === normalizeWord(tokens[at])) end += 1;
    kept.push(...tokens.slice(at, end - at >= REPEAT_CHECK.loopRun ? at + 1 : end));
    at = end;
  }
  const text = kept.join(' ');
  const looped = text !== original.split(/\s+/).join(' ');
  if (looped && kept.length < 3) return { text: '', looped: true };
  return { text, looped };
};

/**
 * Whisper small and turbo fail on different stretches (8 real Hindi sentences: small looped on 2, turbo on 2 of 3, and never on the same one), so a
 * stretch whose reading looped is read again with the other model when one is installed, and that reading is used when it did not loop (APP-543).
 * `read(chunk, model)` is the plain reading; `model` is the one chosen and `others` the models to try after it, in order.
 */
export const withModelFallback = (read: (chunk: WhisperChunk, model: string) => Promise<{ text: string; lang?: string }>, model: string, others: string[]): StretchReader => async (chunk) => {
  const first = await read(chunk, model);
  if (!trimLoops(first.text || '').looped) return first;
  for (const other of others) {
    const again = await read(chunk, other);
    const trimmed = trimLoops(again.text || '');
    if (!trimmed.looped && trimmed.text && !looksLikeNoise(trimmed.text)) return again;
  }
  return first;
};

export type StretchReader = (chunk: WhisperChunk) => Promise<{ text: string; lang?: string }>;

type Phrase = { start: number; end: number; runs: SpeechRun[] };

const phrasesOf = (runs: SpeechRun[]): Phrase[] => {
  const phrases: Phrase[] = [];
  for (const run of runs) {
    const last = phrases[phrases.length - 1];
    if (last && run.start - last.end < REPEAT_CHECK.phrasePause) { last.end = run.end; last.runs.push(run); }
    else phrases.push({ start: run.start, end: run.end, runs: [run] });
  }
  return phrases;
};

const wordsOf = (text: string): string[] => String(text || '').split(/\s+/).map(normalizeWord).filter(Boolean);

/** Two readings of the same words: Whisper may spell one of five differently. */
const sameWords = (a: string[], b: string[]): boolean => a.length === b.length && a.filter((word, i) => word !== b[i]).length <= Math.floor(a.length / 5);

/** How alike two readings are by their letters, 0 to 1 (a reading that is poor word for word is still alike letter for letter, APP-553). */
export const letterLikeness = (a: string[], b: string[]): number => {
  const x = a.join('');
  const y = b.join('');
  const longest = Math.max(x.length, y.length);
  if (!longest) return 0;
  let previous = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= y.length; j += 1) current.push(Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)));
    previous = current;
  }
  return 1 - previous[y.length] / longest;
};

/** How many times the words come, one after another or apart, in a text. */
const timesIn = (text: string[], words: string[]): number => {
  let found = 0;
  for (let at = 0; at + words.length <= text.length; at += 1) {
    if (sameWords(text.slice(at, at + words.length), words)) { found += 1; at += words.length - 1; }
  }
  return found;
};

const stretchOf = (runs: SpeechRun[], from: number, to: number): WhisperChunk => ({ start: from, end: to, runs });

/** The two stretches to read instead, when a phrase of this stretch was said twice but written once; null otherwise. */
const findLostRepeat = async (chunk: WhisperChunk, text: string, read: StretchReader): Promise<[WhisperChunk, WhisperChunk] | null> => {
  const phrases = phrasesOf(chunk.runs);
  const length = (phrase: Phrase) => phrase.end - phrase.start;
  const candidates = phrases.slice(1)
    .map((second, index) => ({ first: phrases[index], second, index, likeness: Math.min(length(phrases[index]), length(second)) / Math.max(length(phrases[index]), length(second)) }))
    .filter((pair) => pair.likeness >= REPEAT_CHECK.likeness && Math.min(length(pair.first), length(pair.second)) >= REPEAT_CHECK.minSeconds);
  // A sentence with pauses of its own is several phrases, so the two copies are not neighbouring phrases: the cut that leaves the two halves of the stretch
  // equally long is a candidate too (APP-553: real Hindi sentences of 6 to 12 seconds have two to four pauses).
  if (phrases.length > 2) {
    const span = (from: number, to: number) => phrases[to].end - phrases[from].start;
    let best: { index: number; likeness: number } | null = null;
    for (let index = 0; index < phrases.length - 1; index += 1) {
      const left = span(0, index);
      const right = span(index + 1, phrases.length - 1);
      const likeness = Math.min(left, right) / Math.max(left, right);
      if (Math.min(left, right) >= REPEAT_CHECK.minSeconds && (!best || likeness > best.likeness)) best = { index, likeness };
    }
    if (best && best.likeness >= REPEAT_CHECK.likeness && !candidates.some((pair) => pair.index === best!.index)) {
      const side = (from: number, to: number): Phrase => ({ start: phrases[from].start, end: phrases[to].end, runs: phrases.slice(from, to + 1).flatMap((phrase) => phrase.runs) });
      candidates.push({ first: side(0, best.index), second: side(best.index + 1, phrases.length - 1), index: best.index, likeness: best.likeness });
    }
  }
  const pairs = candidates
    .sort((a, b) => b.likeness - a.likeness)
    .slice(0, REPEAT_CHECK.maxPairs);
  const heard = wordsOf(text);
  for (const pair of pairs) {
    const pad = Math.min(WHISPER_CHUNK.padSeconds, (pair.second.start - pair.first.end) / 2);
    const alone = (phrase: Phrase) => stretchOf(phrase.runs, Math.max(chunk.start, phrase.start - pad), Math.min(chunk.end, phrase.end + pad));
    const first = wordsOf((await read(alone(pair.first))).text);
    if (first.length < REPEAT_CHECK.minWords) continue;
    const times = timesIn(heard, first);
    // Written twice: nothing is lost. Written once: the usual case. Not found at all (a language Whisper reads poorly, where the reading of the phrase
    // alone and the same phrase inside the stretch differ in more than a fifth of their words): it may still be one copy, when the whole reading is
    // clearly shorter than two phrases (APP-553).
    if (times >= 2) continue;
    if (times === 0 && heard.join('').length > REPEAT_CHECK.oneCopyLength * first.join('').length) continue;
    const second = wordsOf((await read(alone(pair.second))).text);
    if (!sameWords(first, second) && letterLikeness(first, second) < REPEAT_CHECK.sentenceLikeness) continue;
    const before = phrases.slice(0, pair.index + 1).flatMap((phrase) => phrase.runs);
    const after = phrases.slice(pair.index + 1).flatMap((phrase) => phrase.runs);
    return [stretchOf(before, chunk.start, pair.first.end + pad), stretchOf(after, pair.second.start - pad, chunk.end)];
  }
  return null;
};

/**
 * What Whisper hears in one stretch, as one reading, or as several when a repeated sentence had been left out. A stretch that reads like noise
 * gives nothing. The new readings are used only when they have more words than the first.
 */
export const readStretch = async (chunk: WhisperChunk, read: StretchReader, depth = 0): Promise<ChunkReading[]> => {
  const result = await read(chunk);
  // A loop at the end of a reading is cut off (APP-543); what is left may still be a good start.
  const trimmed = trimLoops(result.text || '');
  const text = trimmed.text;
  const count = (readings: ChunkReading[]) => readings.reduce((sum, reading) => sum + wordsOf(reading.text).length, 0);
  // Whisper invents stock phrases on noise and music; a stretch that reads like that is left out.
  if (looksLikeNoise(text) || !text) return [];
  const whole: ChunkReading[] = [{ chunk, text, lang: result.lang }];
  const cut = depth < REPEAT_CHECK.maxDepth ? await findLostRepeat(chunk, text, read) : null;
  if (!cut) return whole;
  const parts = [...await readStretch(cut[0], read, depth + 1), ...await readStretch(cut[1], read, depth + 1)];
  return count(parts) > count(whole) ? parts : whole;
};
