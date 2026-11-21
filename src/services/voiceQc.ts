// "Check what was said": a voiced line is transcribed once and what was heard is compared with what was meant to be said
// (future-improve/voice-repos-research.md, D4 step 9: VoiceStudio's second speech-to-text pass "compares what was asked with
// what was heard and flags lines without overwriting them"). Words the voice skipped or read as something else show up as
// missing; the line is flagged, never changed.
// The comparison is by words, in order, ignoring case and punctuation, and forgiving small spelling differences (a transcription
// writes "colour" or a Hindi ending its own way). It is a check, not proof: a transcription can get a word wrong that the voice
// said right, so the page shows what was heard next to the verdict.
// Pure code, so it runs under node's test runner.
import { scriptTokens } from './voiceTiming.ts';

export type TokenMark = { text: string; status: 'heard' | 'missing' };

export type SpeechCheck = {
  /** The share of the intended words that were heard, 0 to 1. */
  score: number;
  verdict: 'ok' | 'check' | 'bad';
  total: number;
  heardCount: number;
  /** What the transcription heard, as one line. */
  heard: string;
  /** The intended words in order, each marked as heard or missing. */
  marks: TokenMark[];
  /** The intended words that were not heard, and heard words that were not in the text (each once, in order, at most 12). */
  missing: string[];
  extra: string[];
};

export const CHECK_LEVELS = { ok: 0.9, check: 0.75 } as const;

/** Characters that may differ between two spellings of the same word: a short word may differ by one, a long one by a quarter. */
const allowedEdits = (a: string, b: string) => {
  const longest = Math.max([...a].length, [...b].length);
  return longest < 3 ? 0 : Math.max(1, Math.floor(longest * 0.25));
};

const editDistance = (a: string[], b: string[], limit: number): number => {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let best = row[0];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, row[j]);
    }
    if (best > limit) return limit + 1;
    previous = row;
  }
  return previous[b.length];
};

/** True when two normalised words are the same word, or spelled almost the same. */
export const similarWords = (a: string, b: string): boolean => {
  if (a === b) return true;
  const limit = allowedEdits(a, b);
  return limit > 0 && editDistance([...a], [...b], limit) <= limit;
};

const MAX_CELLS = 4_000_000;

/** Pairs of (intended index, heard index) of the longest run of similar words, in order. */
const alignWords = (intended: string[], heard: string[]): Array<[number, number]> => {
  const n = intended.length;
  const m = heard.length;
  const pairs: Array<[number, number]> = [];
  if (n * m > MAX_CELLS) {
    // Very long text: match in order, looking a little ahead.
    let j = 0;
    for (let i = 0; i < n && j < m; i += 1) {
      for (let k = j; k < Math.min(m, j + 8); k += 1) {
        if (similarWords(intended[i], heard[k])) { pairs.push([i, k]); j = k + 1; break; }
      }
    }
    return pairs;
  }
  const width = m + 1;
  const table = new Uint16Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      table[i * width + j] = similarWords(intended[i], heard[j])
        ? table[(i + 1) * width + j + 1] + 1
        : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  for (let i = 0, j = 0; i < n && j < m;) {
    if (similarWords(intended[i], heard[j])) { pairs.push([i, j]); i += 1; j += 1; }
    else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) i += 1;
    else j += 1;
  }
  return pairs;
};

const distinct = (words: string[], limit = 12) => [...new Set(words)].slice(0, limit);

/** Compares what a line was meant to say with what a transcription heard. */
export const compareSpoken = (intended: string, heard: string): SpeechCheck => {
  const wanted = scriptTokens(intended);
  const got = scriptTokens(heard);
  const pairs = alignWords(wanted.map((token) => token.norm), got.map((token) => token.norm));
  const heardIntended = new Set(pairs.map(([i]) => i));
  const heardHeard = new Set(pairs.map(([, j]) => j));
  const marks: TokenMark[] = wanted.map((token, index) => ({ text: token.text, status: heardIntended.has(index) ? 'heard' : 'missing' }));
  const score = wanted.length ? heardIntended.size / wanted.length : 1;
  return {
    score: Math.round(score * 1000) / 1000,
    verdict: score >= CHECK_LEVELS.ok ? 'ok' : score >= CHECK_LEVELS.check ? 'check' : 'bad',
    total: wanted.length,
    heardCount: heardIntended.size,
    heard: got.map((token) => token.text).join(' '),
    marks,
    missing: distinct(marks.filter((mark) => mark.status === 'missing').map((mark) => mark.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))),
    extra: distinct(got.filter((_, index) => !heardHeard.has(index)).map((token) => token.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))),
  };
};

/** One short phrase for a badge: "Heard 96%", "Check: heard 82%". */
export const checkLabel = (check: Pick<SpeechCheck, 'score' | 'verdict'>): string => {
  const percent = `${Math.round(check.score * 100)}%`;
  return check.verdict === 'ok' ? `Heard ${percent}` : check.verdict === 'check' ? `Check: heard ${percent}` : `Not as written: heard ${percent}`;
};

/** A sentence about a whole batch of checked lines. */
export const describeChecks = (checks: Array<Pick<SpeechCheck, 'verdict'>>): string => {
  const count = (verdict: SpeechCheck['verdict']) => checks.filter((check) => check.verdict === verdict).length;
  const parts = [`${count('ok')} as written`, count('check') ? `${count('check')} to check` : '', count('bad') ? `${count('bad')} not as written` : ''].filter(Boolean);
  return `Checked ${checks.length} clip${checks.length === 1 ? '' : 's'}: ${parts.join(', ')}.`;
};
