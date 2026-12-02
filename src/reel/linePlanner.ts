import { estimateWordTimings, type TimedWord } from '../services/voiceTiming.ts';
import { getReelLanguage, type ReelScriptLine, type ReelTimedLine } from './reelTypes.ts';

/**
 * Script to timed lines. Pure code: no browser, no app state.
 * - targetWordCount: how many words a reel of a given length and language needs.
 * - splitScriptIntoLines: cuts the user's own script into lines without changing a single character of the words.
 * - planLines: gives each line a start and end, from word times when the voice supplied them, else from an estimate.
 */

/**
 * Words for a reel: the speaking pace, less a share for the pauses between lines, the lead-in and the tail.
 * 0.8 comes from a real run (2026-11-29, Edge en-US-AriaNeural): 92 words in 17 lines took 47.7 s, 1.97 words a second against the nominal 2.5.
 */
export const targetWordCount = (lengthSec: number, languageId: string): number => {
  const pace = getReelLanguage(languageId).wordsPerSecond;
  return Math.max(8, Math.round(Math.max(1, lengthSec) * pace * 0.8));
};

const SENTENCE_END = /([.!?؟۔।।…]+["')\]]*)(\s+|$)/;

const wordsOf = (text: string): string[] => text.split(/\s+/).filter(Boolean);

/**
 * Cuts a script into lines of at most `maxWords` words. Sentences end a line; a long sentence is cut at a comma when one is
 * near the middle, else at the word limit. The words and their order are never changed, so "word for word" holds.
 */
export const splitScriptIntoLines = (script: string, maxWords = 9): string[] => {
  const limit = Math.max(3, Math.round(maxWords));
  const sentences: string[] = [];
  for (const paragraph of String(script).split(/\r?\n+/)) {
    let rest = paragraph.trim();
    while (rest) {
      const match = SENTENCE_END.exec(rest);
      if (!match) { sentences.push(rest); break; }
      const end = match.index + match[1].length;
      sentences.push(rest.slice(0, end).trim());
      rest = rest.slice(end).trim();
    }
  }
  const lines: string[] = [];
  for (const sentence of sentences) {
    let words = wordsOf(sentence);
    while (words.length > limit) {
      const commaAt = words.findIndex((word, i) => i >= Math.floor(limit / 2) - 1 && i < limit && /[,;:،]$/.test(word));
      const cut = commaAt >= 0 ? commaAt + 1 : limit;
      lines.push(words.slice(0, cut).join(' '));
      words = words.slice(cut);
    }
    if (words.length) lines.push(words.join(' '));
  }
  return lines;
};

/** Marks up to two key words of a line when the model gave none: the longest words that are not tiny. */
export const pickKeyWords = (text: string, max = 2): string[] => {
  const seen = new Set<string>();
  return wordsOf(text)
    .map((word) => word.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ''))
    .filter((word) => [...word].length >= 5 && !seen.has(word.toLowerCase()) && seen.add(word.toLowerCase()))
    .sort((a, b) => [...b].length - [...a].length)
    .slice(0, max);
};

/** Own-script mode: the lines are the text, unchanged. First line is the hook, last is the call to action only if the user wrote one. */
export const ownScriptToLines = (script: string, maxWords = 9): ReelScriptLine[] => {
  const texts = splitScriptIntoLines(script, maxWords);
  return texts.map((text, i) => ({ text, role: i === 0 ? 'hook' : 'body', keyWords: pickKeyWords(text) }));
};

/** The line's text with spacing normalised, for comparing a script with the lines made from it. */
export const squash = (text: string): string => text.replace(/\s+/g, ' ').trim();

/**
 * Gives every line a start and end.
 * `words` are the timed words of the whole reel when the voice supplied them: each line takes the next run of its own words.
 * Without them, `totalSeconds` is shared out by word count, with `leadIn` of quiet at the start.
 */
export const planLines = (lines: ReelScriptLine[], options: { totalSeconds?: number; words?: TimedWord[]; leadIn?: number; gap?: number } = {}): ReelTimedLine[] => {
  const gap = options.gap ?? 0;
  const counts = lines.map((line) => wordsOf(line.text).length);
  const total = counts.reduce((sum, n) => sum + n, 0);
  if (!lines.length || !total) return [];

  let timed: TimedWord[] | undefined = options.words && options.words.length >= total ? options.words : undefined;
  if (!timed && options.totalSeconds && options.totalSeconds > 0) {
    timed = estimateWordTimings(lines.map((line) => line.text).join(' '), options.totalSeconds, options.leadIn ?? 0.3);
  }
  if (!timed || timed.length < total) return [];

  let at = 0;
  return lines.map((line, index) => {
    const slice = timed!.slice(at, at + counts[index]);
    at += counts[index];
    const start = slice[0].start;
    const end = Math.max(slice[slice.length - 1].end, start + 0.2);
    return { ...line, index, start, end: end + gap };
  });
};
