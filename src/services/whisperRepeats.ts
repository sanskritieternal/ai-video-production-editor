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
  likeness: 0.85,
  /** The most pairs of one stretch that are read on their own, the most alike first. */
  maxPairs: 2,
  /** A phrase of fewer words is not trusted as a sign. */
  minWords: 3,
  /** How often a stretch may be cut again (a sentence said three or four times). */
  maxDepth: 3,
} as const;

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
  const pairs = phrases.slice(1)
    .map((second, index) => ({ first: phrases[index], second, index, likeness: Math.min(length(phrases[index]), length(second)) / Math.max(length(phrases[index]), length(second)) }))
    .filter((pair) => pair.likeness >= REPEAT_CHECK.likeness && Math.min(length(pair.first), length(pair.second)) >= REPEAT_CHECK.minSeconds)
    .sort((a, b) => b.likeness - a.likeness)
    .slice(0, REPEAT_CHECK.maxPairs);
  const heard = wordsOf(text);
  for (const pair of pairs) {
    const pad = Math.min(WHISPER_CHUNK.padSeconds, (pair.second.start - pair.first.end) / 2);
    const alone = (phrase: Phrase) => stretchOf(phrase.runs, Math.max(chunk.start, phrase.start - pad), Math.min(chunk.end, phrase.end + pad));
    const first = wordsOf((await read(alone(pair.first))).text);
    if (first.length < REPEAT_CHECK.minWords || timesIn(heard, first) !== 1) continue;
    if (!sameWords(first, wordsOf((await read(alone(pair.second))).text))) continue;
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
  const text = result.text || '';
  // Whisper invents stock phrases on noise and music; a stretch that reads like that is left out.
  if (looksLikeNoise(text)) return [];
  const whole: ChunkReading[] = [{ chunk, text, lang: result.lang }];
  const cut = depth < REPEAT_CHECK.maxDepth ? await findLostRepeat(chunk, text, read) : null;
  if (!cut) return whole;
  const parts = [...await readStretch(cut[0], read, depth + 1), ...await readStretch(cut[1], read, depth + 1)];
  const count = (readings: ChunkReading[]) => readings.reduce((sum, reading) => sum + wordsOf(reading.text).length, 0);
  return count(parts) > count(whole) ? parts : whole;
};
