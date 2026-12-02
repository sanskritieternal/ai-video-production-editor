// Word timings for voice clips: lines a script up with the times a voice (or a transcription) gave for its
// words, builds caption cues from them, and writes SRT, WebVTT and @remotion/captions.
// Pure code on purpose: no browser, no app state, so it runs under node's test runner.
//
// Where the times come from:
//  - Edge voices send the time of every spoken word with the audio (checked 2026-11-21 in English, Hindi,
//    Gujarati and German), so their clips are timed exactly, for free.
//  - Any other clip can be transcribed once (Gemini or ElevenLabs Scribe); the recognised words are lined up with the script.
//  - With neither, times are estimated from the text and the clip length, and the export says so.
import type { SubtitleWordTiming } from '../types.ts';
import { tidyRuns, type SpeechRun } from './voiceSpeechMap.ts';
import { renderStyledAss, rtlMark, type StyledAssOptions } from '../captionStyles/captionStylesAss.ts';
import type { CaptionStyle } from '../captionStyles/captionStyleTypes.ts';

export type TimedWord = SubtitleWordTiming;
/** edge: the voice timed its words; transcript: a transcription did; sound: placed on the stretches where the clip's sound is speech; estimated: spread over the clip. */
export type TimingSource = 'edge' | 'transcript' | 'sound' | 'estimated';
export type Cue = { start: number; end: number; text: string; speaker?: string };

const round = (value: number) => Math.round(value * 1000) / 1000;

/** Sentence ends in the scripts we handle: . ! ? … the Devanagari danda । ॥ and CJK 。 (closing quotes allowed after). */
const SENTENCE_END = /[.!?…।॥。]["'”’)\]]*$/;
const CLAUSE_END = /[,;:،、]["'”’)\]]*$/;

/** Lower case, no punctuation or symbols; letters, digits and vowel signs of every script stay. */
export const normalizeWord = (word: string): string =>
  String(word || '').normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}​-‍﻿]/gu, '');

/** How long a word takes to say, in rough proportion: letters and digits (vowel signs add no time). */
const wordWeight = (word: string): number => Math.max(1, (word.match(/[\p{L}\p{N}]/gu) || []).length);

export type ScriptToken = { text: string; norm: string };

/**
 * The words of a script as written, split on spaces. A "word" with nothing to say in it (a dash, "...")
 * stays with the word before it, so captions keep their punctuation and nothing is timed twice.
 */
export const scriptTokens = (text: string): ScriptToken[] => {
  const tokens: ScriptToken[] = [];
  let carry = '';
  for (const part of String(text || '').split(/\s+/).filter(Boolean)) {
    const norm = normalizeWord(part);
    if (!norm) {
      if (tokens.length) tokens[tokens.length - 1].text += ` ${part}`;
      else carry = carry ? `${carry} ${part}` : part;
      continue;
    }
    tokens.push({ text: carry ? `${carry} ${part}` : part, norm });
    carry = '';
  }
  return tokens;
};

export type AlignResult = {
  words: TimedWord[];
  /** Script words found among the timed words. */
  matched: number;
  total: number;
  /** True when no script word could be matched, so every time is a spread over the clip. */
  estimated: boolean;
};

const MAX_ALIGN_CELLS = 12_000_000;
const MIN_WORD_SECONDS = 0.04;

/**
 * Spreads words over [from, to] in proportion to their weight. Used between two matched words, and
 * across the whole clip when nothing matched.
 */
const spread = (tokens: ScriptToken[], from: number, to: number, pauseWeights = false, trailingPause = true): TimedWord[] => {
  const span = Math.max(to - from, tokens.length * MIN_WORD_SECONDS);
  // trailingPause false: the last word is followed by real silence, so no pause is reserved after it.
  const weights = tokens.map((token, index) => wordWeight(token.text) + (pauseWeights && (trailingPause || index < tokens.length - 1) ? (SENTENCE_END.test(token.text) ? 4 : CLAUSE_END.test(token.text) ? 2 : 0) : 0));
  const total = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  let at = from;
  return tokens.map((token, index) => {
    const length = (span * weights[index]) / total;
    // The pause after a sentence or comma belongs to the gap, not to the word before it.
    const spoken = pauseWeights ? length * (wordWeight(token.text) / weights[index]) : length;
    const entry = { text: token.text, start: round(at), end: round(at + spoken) };
    at += length;
    return entry;
  });
};

/** Times for a script when only the clip's length is known: spread by word length, with a pause at sentence ends. */
export const estimateWordTimings = (text: string, duration: number, leadIn = 0): TimedWord[] => {
  const tokens = scriptTokens(text);
  if (!tokens.length || !(duration > 0)) return [];
  return spread(tokens, Math.min(leadIn, duration / 4), duration, true);
};

/**
 * Which words are spoken in which stretch of speech: returns, for each pause between two stretches, how many words come before it.
 * Every way of cutting the words into one group per stretch costs something: a group whose words are far too many or too few for the
 * time of its stretch (the speaking rate stays about even through a clip), a stretch with no word at all, and a pause that falls inside
 * a phrase instead of after a comma or a sentence end. The cheapest way is found by dynamic programming over the boundaries near where
 * an even speaking rate would put each pause.
 */
const EMPTY_STRETCH_COST = 1.2;
const INSIDE_PHRASE_COST = 0.7;
const AFTER_COMMA_COST = 0.15;

const assignWordsToRuns = (tokens: ScriptToken[], lengths: number[]): number[] => {
  const n = tokens.length;
  const gaps = lengths.length - 1;
  const cumulative = [0];
  for (const token of tokens) cumulative.push(cumulative[cumulative.length - 1] + wordWeight(token.text));
  const totalWeight = cumulative[n] || 1;
  const totalSpeech = lengths.reduce((sum, length) => sum + length, 0) || 1;
  const perSecond = totalWeight / totalSpeech;
  // Where an even speaking rate would put each pause: the word boundary nearest to it.
  const nearest = (weight: number) => {
    let low = 0;
    let high = n;
    while (low < high) { const mid = (low + high) >> 1; if (cumulative[mid] < weight) low = mid + 1; else high = mid; }
    return low > 0 && weight - cumulative[low - 1] < cumulative[low] - weight ? low - 1 : low;
  };
  const centres: number[] = [];
  let heard = 0;
  for (let gap = 0; gap < gaps; gap += 1) { heard += lengths[gap]; centres.push(nearest((heard / totalSpeech) * totalWeight)); }
  const greedy = () => { let floor = 0; return centres.map((centre) => (floor = Math.max(floor, centre))); };

  const boundary = new Float64Array(n + 1);
  for (let k = 1; k < n; k += 1) boundary[k] = SENTENCE_END.test(tokens[k - 1].text) ? 0 : CLAUSE_END.test(tokens[k - 1].text) ? AFTER_COMMA_COST : INSIDE_PHRASE_COST;
  const group = (stretch: number, from: number, to: number) => {
    const weight = cumulative[to] - cumulative[from];
    if (weight <= 0) return EMPTY_STRETCH_COST + lengths[stretch];
    const ratio = Math.log(weight / (lengths[stretch] * perSecond));
    return ratio * ratio;
  };

  const reach = Math.min(150, Math.max(10, Math.ceil(0.15 * n)));
  const options = centres.map((centre) => {
    const list: number[] = [];
    for (let k = Math.max(0, centre - reach); k <= Math.min(n, centre + reach); k += 1) list.push(k);
    return list;
  });
  const cost: Float64Array[] = [];
  const back: Int32Array[] = [];
  for (let gap = 0; gap < gaps; gap += 1) {
    const here = options[gap];
    const costs = new Float64Array(here.length).fill(Number.POSITIVE_INFINITY);
    const from = new Int32Array(here.length).fill(-1);
    here.forEach((k, index) => {
      if (gap === 0) { costs[index] = group(0, 0, k) + boundary[k]; return; }
      const before = options[gap - 1];
      for (let previous = 0; previous < before.length && before[previous] <= k; previous += 1) {
        const value = cost[gap - 1][previous] + group(gap, before[previous], k) + boundary[k];
        if (value < costs[index]) { costs[index] = value; from[index] = previous; }
      }
    });
    cost.push(costs);
    back.push(from);
  }
  let bestIndex = -1;
  let bestCost = Number.POSITIVE_INFINITY;
  options[gaps - 1].forEach((k, index) => {
    const value = cost[gaps - 1][index] + group(gaps, k, n);
    if (value < bestCost) { bestCost = value; bestIndex = index; }
  });
  if (bestIndex < 0 || !Number.isFinite(bestCost)) return greedy();
  const splits: number[] = new Array(gaps);
  for (let gap = gaps - 1, index = bestIndex; gap >= 0; gap -= 1) {
    splits[gap] = options[gap][index];
    index = back[gap][index];
    if (gap > 0 && index < 0) return greedy();
  }
  return splits;
};

/**
 * Times for a script placed on the stretches of a clip where someone speaks (see voiceSpeechMap.ts): the first word starts where the speech
 * starts and the last ends where it stops, and a real pause between two stretches falls between two words (after a comma or a sentence end
 * where that fits the speaking rate) instead of inside one. Inside a stretch the words are spread by length, as for any estimate.
 */
export const estimateFromRuns = (text: string, runs: SpeechRun[] | undefined, duration?: number): TimedWord[] => {
  const tokens = scriptTokens(text);
  const spans = tidyRuns(runs, duration);
  if (!tokens.length || !spans.length) return [];
  if (spans.length === 1) return spread(tokens, spans[0].start, spans[0].end, true, false);
  const splits = assignWordsToRuns(tokens, spans.map((span) => span.end - span.start));
  const out: TimedWord[] = [];
  let start = 0;
  spans.forEach((span, index) => {
    const end = index < spans.length - 1 ? splits[index] : tokens.length;
    if (end > start) out.push(...spread(tokens.slice(start, end), span.start, span.end, true, false));
    start = end;
  });
  return out;
};

/**
 * Lines the written script up with timed words (a voice's boundaries or a transcription): script words that
 * also appear in the timed words (same order, punctuation and case ignored) take their times; words between
 * two matches are spread over the gap. The result keeps the script's own spelling and punctuation, so captions
 * show what was written even where the voice read it differently ("2024", "Dr.", a pronunciation fix).
 */
export const alignTextToTimedWords = (text: string, timed: TimedWord[]): AlignResult => {
  const tokens = scriptTokens(text);
  const heard = timed
    .filter((word) => word && Number.isFinite(word.start) && Number.isFinite(word.end) && String(word.text || '').trim())
    .map((word) => ({ ...word, norm: normalizeWord(word.text) }))
    .filter((word) => word.norm)
    .sort((a, b) => a.start - b.start);
  if (!tokens.length) return { words: [], matched: 0, total: 0, estimated: false };
  if (!heard.length) return { words: [], matched: 0, total: tokens.length, estimated: true };

  const n = tokens.length;
  const m = heard.length;
  const first = heard[0].start;
  const last = Math.max(...heard.map((word) => word.end));

  // Longest common run of words, in order.
  const pairs: Array<[number, number]> = [];
  if (n * m <= MAX_ALIGN_CELLS) {
    const width = m + 1;
    const table = new Uint16Array((n + 1) * width);
    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        table[i * width + j] = tokens[i].norm === heard[j].norm
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
      }
    }
    for (let i = 0, j = 0; i < n && j < m;) {
      if (tokens[i].norm === heard[j].norm) { pairs.push([i, j]); i += 1; j += 1; }
      else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) i += 1;
      else j += 1;
    }
  }

  if (!pairs.length) return { words: spread(tokens, first, last, true), matched: 0, total: n, estimated: true };

  const out: Array<TimedWord | null> = new Array(n).fill(null);
  for (const [i, j] of pairs) {
    out[i] = { text: tokens[i].text, start: round(heard[j].start), end: round(Math.max(heard[j].start, heard[j].end)), ...(heard[j].speakerId ? { speakerId: heard[j].speakerId } : {}) };
  }
  // Words between two matches share the gap between them.
  for (let i = 0; i < n;) {
    if (out[i]) { i += 1; continue; }
    let end = i;
    while (end < n && !out[end]) end += 1;
    const from = i > 0 ? out[i - 1]!.end : first;
    const to = end < n ? out[end]!.start : last;
    const filled = spread(tokens.slice(i, end), from, Math.max(to, from), false);
    for (let k = 0; k < filled.length; k += 1) out[i + k] = filled[k];
    i = end;
  }

  // Times only move forward: a word never starts before the one before it.
  const words = out.map((word) => word as TimedWord);
  for (let i = 1; i < words.length; i += 1) {
    if (words[i].start < words[i - 1].start) words[i] = { ...words[i], start: words[i - 1].start, end: Math.max(words[i - 1].start, words[i].end) };
  }
  return { words, matched: pairs.length, total: n, estimated: false };
};

export type CueOptions = {
  /** Longest cue in characters (default 42). */
  maxChars?: number;
  /** Longest cue in seconds (default 6). */
  maxSeconds?: number;
  /** A silence at least this long starts a new cue (default 0.8 s). */
  breakGap?: number;
};

const charsOf = (words: TimedWord[]) => words.reduce((sum, word, index) => sum + word.text.length + (index ? 1 : 0), 0);

/** Splits one run of words into balanced parts: no tiny last cue, and a comma is a good place to cut. */
const splitBalanced = (run: TimedWord[], maxChars: number, maxSeconds: number): TimedWord[][] => {
  const length = charsOf(run);
  const seconds = run[run.length - 1].end - run[0].start;
  if (length <= maxChars && seconds <= maxSeconds) return [run];
  const n = run.length;
  const parts = Math.max(Math.ceil(length / maxChars), Math.ceil(seconds / maxSeconds), 2);
  const target = length / parts;
  // Cheapest way to cut the run: cues close to the same size, a cut after a comma is a bonus, a lone word is a penalty.
  const best = new Array<number>(n + 1).fill(Infinity);
  const from = new Array<number>(n + 1).fill(0);
  best[0] = 0;
  for (let i = 1; i <= n; i += 1) {
    for (let j = i - 1; j >= 0; j -= 1) {
      const piece = run.slice(j, i);
      const size = charsOf(piece);
      // Longer pieces only get longer as j falls, so stop at the first one that does not fit (a single huge word is allowed).
      if (piece.length > 1 && (size > maxChars || piece[piece.length - 1].end - piece[0].start > maxSeconds)) break;
      let cost = (size - target) ** 2;
      if (i < n && CLAUSE_END.test(run[i - 1].text)) cost -= 150;
      if (piece.length === 1 && n > 1) cost += 400;
      if (best[j] + cost < best[i]) { best[i] = best[j] + cost; from[i] = j; }
    }
  }
  const cues: TimedWord[][] = [];
  for (let i = n; i > 0; i = from[i]) cues.unshift(run.slice(from[i], i));
  return cues;
};

/**
 * Groups timed words into caption cues: a new cue at the end of a sentence, at a long silence and when the
 * speaker changes; long sentences are cut into similar-sized cues, preferably after a comma.
 */
export const buildCueGroups = (words: TimedWord[], options: CueOptions & { speaker?: string } = {}): Array<{ cue: Cue; words: TimedWord[] }> => {
  const maxChars = options.maxChars ?? 42;
  const maxSeconds = options.maxSeconds ?? 6;
  const breakGap = options.breakGap ?? 0.8;
  const clean = words.filter((word) => String(word.text || '').trim());
  const runs: TimedWord[][] = [];
  let run: TimedWord[] = [];
  clean.forEach((word, index) => {
    run.push(word);
    const next = clean[index + 1];
    if (!next || SENTENCE_END.test(word.text) || next.start - word.end >= breakGap || (next.speakerId || '') !== (word.speakerId || '')) {
      runs.push(run);
      run = [];
    }
  });
  const groups: Array<{ cue: Cue; words: TimedWord[] }> = [];
  for (const piece of runs) {
    for (const part of splitBalanced(piece, maxChars, maxSeconds)) {
      const speaker = options.speaker || part[0].speakerId;
      groups.push({ cue: { start: round(part[0].start), end: round(Math.max(part[part.length - 1].end, part[0].start + 0.2)), text: part.map((word) => word.text).join(' '), ...(speaker ? { speaker } : {}) }, words: part });
    }
  }
  // A cue ends where the next one starts when they would overlap.
  for (let i = 0; i < groups.length - 1; i += 1) {
    if (groups[i].cue.end > groups[i + 1].cue.start && groups[i + 1].cue.start > groups[i].cue.start) groups[i] = { ...groups[i], cue: { ...groups[i].cue, end: groups[i + 1].cue.start } };
  }
  return groups;
};

export const buildCues = (words: TimedWord[], options: CueOptions & { speaker?: string } = {}): Cue[] => buildCueGroups(words, options).map((group) => group.cue);

/** Words of several clips one after another (a pause between them), for one set of captions. */
export const joinClipWords = (clips: Array<{ words: TimedWord[]; duration?: number; speaker?: string | null }>, gap = 0.4): TimedWord[] => {
  const out: TimedWord[] = [];
  let offset = 0;
  for (const clip of clips) {
    const last = clip.words.length ? clip.words[clip.words.length - 1].end : 0;
    const length = Number.isFinite(clip.duration) && (clip.duration as number) > 0 ? (clip.duration as number) : (Number.isFinite(last) ? last : 0);
    for (const word of clip.words) {
      out.push({ ...word, start: round(word.start + offset), end: round(word.end + offset), ...(clip.speaker ? { speakerId: clip.speaker } : {}) });
    }
    offset += length + gap;
  }
  return out;
};

const pad = (value: number, width: number) => String(value).padStart(width, '0');
const clock = (seconds: number, separator: ',' | '.') => {
  const ms = Math.round(Math.max(0, seconds) * 1000);
  return `${pad(Math.floor(ms / 3_600_000), 2)}:${pad(Math.floor((ms % 3_600_000) / 60_000), 2)}:${pad(Math.floor((ms % 60_000) / 1000), 2)}${separator}${pad(ms % 1000, 3)}`;
};

/** SRT. With speaker names, the first cue of each turn starts "Name: ". */
export const toSrt = (cues: Cue[], options: { speakerLabels?: boolean } = {}): string => {
  const labels = options.speakerLabels !== false;
  return `${cues.map((cue, index) => {
    const label = labels && cue.speaker && cues[index - 1]?.speaker !== cue.speaker ? `${cue.speaker}: ` : '';
    return `${index + 1}\n${clock(cue.start, ',')} --> ${clock(cue.end, ',')}\n${label}${cue.text}\n`;
  }).join('\n')}`;
};

const escapeVtt = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** WebVTT. With speaker names, every cue carries a voice span (<v Name>). */
export const toVtt = (cues: Cue[], options: { speakerLabels?: boolean } = {}): string => {
  const labels = options.speakerLabels !== false;
  return `WEBVTT\n\n${cues.map((cue, index) => {
    const open = labels && cue.speaker ? `<v ${escapeVtt(cue.speaker).replace(/\n/g, ' ')}>` : '';
    return `${index + 1}\n${clock(cue.start, '.')} --> ${clock(cue.end, '.')}\n${open}${escapeVtt(cue.text)}\n`;
  }).join('\n')}`;
};

// --- ASS karaoke subtitles ---

/** The picture an ASS file is made for: its size is part of the file, and a wrong shape stretches or moves the text. */
export type CaptionShape = '16:9' | '9:16' | '1:1';
export const CAPTION_SHAPES: Record<CaptionShape, { label: string; width: number; height: number }> = {
  '16:9': { label: 'Landscape 16:9', width: 1920, height: 1080 },
  '9:16': { label: 'Vertical 9:16', width: 1080, height: 1920 },
  '1:1': { label: 'Square 1:1', width: 1080, height: 1080 },
};

export type AssLook = {
  /** Picture size the file is made for (default 1920 × 1080). */
  width?: number;
  height?: number;
  /** Highlight each word as it is said (default true); false writes plain subtitles. */
  karaoke?: boolean;
  font?: string;
  title?: string;
  /** A look from the caption style library (src/captionStyles). Absent: the single look below, unchanged. */
  style?: CaptionStyle;
  /** The bundled fonts (Arabic fonts and the Latin stand-ins) are next to the subtitle file (Export page, Reel Maker): see StyledAssOptions.bundledFonts. Only used with a style. */
  bundledFonts?: boolean;
  /** The old name of `bundledFonts`. */
  arabicFonts?: boolean;
  /** Measures a line in the look's font, for rounded boxes: see StyledAssOptions.measureLine. Only used with a style. */
  measureLine?: StyledAssOptions['measureLine'];
};

// ASS colours are &HAABBGGRR. In karaoke the secondary colour is the word not yet said and the primary colour the word said.
const ASS_HIGHLIGHTS = ['&H0000E5FF', '&H00FFDC00', '&H0064E678', '&H00C878FF', '&H003CA0FF', '&H00FF8CAA'];

const assClock = (seconds: number) => {
  const cs = Math.round(Math.max(0, seconds) * 100);
  return `${Math.floor(cs / 360000)}:${pad(Math.floor((cs % 360000) / 6000), 2)}:${pad(Math.floor((cs % 6000) / 100), 2)}.${pad(cs % 100, 2)}`;
};
// Braces start override tags and a backslash starts an escape; a comma would end a field.
const assText = (text: string) => String(text).replace(/\{/g, '(').replace(/\}/g, ')').replace(/\\/g, '/').replace(/\s+/g, ' ').trim();
const assField = (text: string) => String(text).replace(/[,\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * ASS subtitles with every word highlighted as it is said (karaoke, \\kf tags from the word times). With speaker names, each speaker
 * has a style with a colour of their own and the name in the line's Name field; nothing is added to the text. The picture size
 * decides the size of the text and, for a vertical picture, shorter cues placed higher up.
 */
export const toAss = (groups: Array<{ cue: Cue; words: TimedWord[] }>, options: AssLook & { speakerLabels?: boolean } = {}): string => {
  if (options.style && options.style.renderer === 'ass') return renderStyledAss(groups, options, options.style);
  const width = Math.max(240, Math.round(Number.isFinite(options.width) && options.width ? options.width : 1920));
  const height = Math.max(240, Math.round(Number.isFinite(options.height) && options.height ? options.height : 1080));
  const portrait = height > width;
  const fontSize = Math.round(Math.min(width, height) * 0.054);
  const outline = Math.max(2, Math.round(fontSize * 0.055));
  const marginSide = Math.round(width * 0.04);
  const marginBottom = Math.round(height * (portrait ? 0.2 : 0.065));
  const font = assField(options.font || 'Arial') || 'Arial';
  const karaoke = options.karaoke !== false;
  const speakers = options.speakerLabels === false ? [] : [...new Set(groups.map((group) => group.cue.speaker).filter((name): name is string => Boolean(name)))];
  const style = (name: string, highlight: string) => `Style: ${name},${font},${fontSize},${highlight},&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,${outline},1,2,${marginSide},${marginSide},${marginBottom},-1`;
  const dialogue = groups.map(({ cue, words }) => {
    let text = assText(cue.text);
    if (karaoke && words.length) {
      // Each word lasts until the next one starts, so the highlight runs through pauses and the last word to the end of the cue.
      const total = Math.max(1, Math.round((cue.end - cue.start) * 100));
      const starts = words.map((word) => Math.max(0, Math.min(total, Math.round((word.start - cue.start) * 100))));
      for (let i = 1; i < starts.length; i += 1) starts[i] = Math.max(starts[i], starts[i - 1]);
      text = words.map((word, i) => `{\\kf${(i + 1 < starts.length ? starts[i + 1] : total) - starts[i]}}${assText(word.text)}${i + 1 < words.length ? ' ' : ''}`).join('');
    }
    const index = cue.speaker ? speakers.indexOf(cue.speaker) : -1;
    return `Dialogue: 0,${assClock(cue.start)},${assClock(cue.end)},${index >= 0 ? `Speaker ${index + 1}` : 'Default'},${index >= 0 ? assField(cue.speaker!) : ''},0,0,0,,${rtlMark(cue.text)}${text}`;
  });
  return [
    '[Script Info]',
    `Title: ${assField(options.title || 'Voice captions') || 'Voice captions'}`,
    'ScriptType: v4.00+',
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    style('Default', ASS_HIGHLIGHTS[0]),
    ...speakers.map((_, i) => style(`Speaker ${i + 1}`, ASS_HIGHLIGHTS[i % ASS_HIGHLIGHTS.length])),
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ...dialogue,
  ].join('\n') + '\n';
};

export type RemotionCaption = { text: string; startMs: number; endMs: number; timestampMs: number | null; confidence: number | null };

/** Word captions in the shape @remotion/captions reads (the first word has no leading space, the others do). */
export const toRemotionCaptions = (words: TimedWord[]): RemotionCaption[] => words.map((word, index) => {
  const startMs = Math.round(word.start * 1000);
  const endMs = Math.round(Math.max(word.start, word.end) * 1000);
  return { text: index === 0 ? word.text : ` ${word.text}`, startMs, endMs, timestampMs: Math.round((startMs + endMs) / 2), confidence: null };
});

export type CaptionFormat = 'srt' | 'vtt' | 'ass' | 'remotion' | 'words';
export const CAPTION_FORMATS: Array<{ id: CaptionFormat; label: string; extension: string; mimeType: string }> = [
  { id: 'srt', label: 'SRT subtitles', extension: 'srt', mimeType: 'application/x-subrip' },
  { id: 'vtt', label: 'WebVTT subtitles', extension: 'vtt', mimeType: 'text/vtt' },
  { id: 'ass', label: 'ASS karaoke subtitles', extension: 'ass', mimeType: 'text/x-ssa' },
  { id: 'remotion', label: 'Remotion captions (JSON)', extension: 'json', mimeType: 'application/json' },
  { id: 'words', label: 'Word timings (JSON)', extension: 'json', mimeType: 'application/json' },
];

/** One file's text for the chosen format. Remotion and word timings come out as JSON. */
export const formatCaptions = (words: TimedWord[], format: CaptionFormat, options: CueOptions & AssLook & { speakerLabels?: boolean; speaker?: string } = {}): string => {
  if (format === 'remotion') return JSON.stringify(toRemotionCaptions(words), null, 2);
  if (format === 'words') return JSON.stringify(words.map((word) => ({ text: word.text, start: word.start, end: word.end, ...(word.speakerId ? { speaker: word.speakerId } : {}) })), null, 2);
  if (format === 'ass') {
    // A vertical picture is narrow: shorter cues unless the caller says otherwise.
    const portrait = (options.height || 0) > (options.width || 0);
    return toAss(buildCueGroups(words, { ...options, maxChars: options.maxChars ?? (portrait ? 26 : undefined) }), options);
  }
  const cues = buildCues(words, options);
  return format === 'vtt' ? toVtt(cues, options) : toSrt(cues, options);
};

/** What a clip's words are for captions: lined up with the written text. */
export type ClipTimingInput = { wordTimings?: TimedWord[]; wordTimingSource?: TimingSource; speechRuns?: SpeechRun[]; duration?: number };

export type ClipWords = { words: TimedWord[]; source: TimingSource; matched: number; total: number };

/** The timed words of one clip for its written text: real timings when it has them, estimated ones otherwise. */
export const clipWords = (text: string, item: ClipTimingInput): ClipWords => {
  if (item.wordTimings?.length) {
    const aligned = alignTextToTimedWords(text, item.wordTimings);
    if (aligned.words.length) return { words: aligned.words, source: aligned.estimated ? 'estimated' : (item.wordTimingSource || 'edge'), matched: aligned.matched, total: aligned.total };
  }
  // A length that is missing, NaN or Infinity (a recording whose length could not be measured) is not a length.
  const length = Number.isFinite(item.duration) && (item.duration as number) > 0 ? (item.duration as number) : 0;
  // The clip's own sound says where it speaks: place the words there, not over the silence around them.
  const onSpeech = estimateFromRuns(text, item.speechRuns, length || undefined);
  if (onSpeech.length) return { words: onSpeech, source: 'sound', matched: 0, total: onSpeech.length };
  const words = estimateWordTimings(text, length, 0.1);
  return { words, source: 'estimated', matched: 0, total: words.length };
};

// --- Caption files for voice clips (used by the Voice page and the agent tools) ---

export type CaptionClip = { text: string; item: ClipTimingInput & { name: string }; speaker?: string | null };

export type CaptionFile = {
  filename: string;
  content: string;
  mimeType: string;
  /** How the times were found: the voice, a transcription, or estimated from the text and the clip length. */
  source: TimingSource;
  words: number;
  /** Script words found in the timed words (all of them for a clip timed by its own voice). */
  matched: number;
  total: number;
};

const formatInfo = (format: CaptionFormat) => CAPTION_FORMATS.find((entry) => entry.id === format) || CAPTION_FORMATS[0];
const baseName = (name: string) => (name || 'voice').replace(/\.[a-z0-9]{2,4}$/i, '') || 'voice';
const suffix = (format: CaptionFormat) => (format === 'words' ? '.words' : format === 'remotion' ? '.captions' : '');

/** What a caption file says about its times, in a sentence. */
export const describeTimingSource = (source: TimingSource): string => (
  source === 'edge' ? 'timed by the Edge voice itself'
    : source === 'transcript' ? 'timed from a transcription of the clip'
      : source === 'sound' ? 'placed by the text on the stretches where the clip\'s sound is speech (not timed by the voice)'
        : 'estimated from the text and the clip length');

/** The least exact source of several: one estimated clip makes the whole file estimated. */
export const weakestSource = (sources: Set<TimingSource>): TimingSource =>
  sources.has('estimated') ? 'estimated' : sources.has('sound') ? 'sound' : sources.has('transcript') ? 'transcript' : 'edge';

/**
 * Several clips placed at given times (a dub: each line where the original was said) as one caption file. Each clip's words move to
 * where the clip starts; lines that overlap keep their own times. Speaker names are left out unless asked for, like subtitles.
 */
/**
 * `speed`: the clip plays faster than it was spoken (a dub line sped up to fit), so its words come sooner after its start.
 * `sourceIn`: the clip begins this many seconds into its media (its quiet start was cut), so its words come that much sooner too.
 */
export type TimedCaptionClip = CaptionClip & { start: number; speed?: number; sourceIn?: number };

export const captionsAtTimes = (clips: TimedCaptionClip[], format: CaptionFormat, name = 'dub-subtitles', options: AssLook & { speakerLabels?: boolean } = {}): CaptionFile => {
  const found = clips.map((clip) => ({ clip, timing: clipWords(clip.text, clip.item) }));
  const words = found
    .flatMap(({ clip, timing }) => {
      const at = Number.isFinite(clip.start) ? clip.start : 0;
      // A clip played faster has its words earlier by the same factor: the subtitles follow the fit.
      const rate = Number.isFinite(clip.speed) && (clip.speed as number) > 0 ? (clip.speed as number) : 1;
      const cut = Number.isFinite(clip.sourceIn) && (clip.sourceIn as number) > 0 ? (clip.sourceIn as number) : 0;
      return timing.words.map((word) => ({ ...word, start: round(Math.max(0, word.start - cut) / rate + at), end: round(Math.max(0, word.end - cut) / rate + at), ...(clip.speaker ? { speakerId: clip.speaker } : {}) }));
    })
    .sort((a, b) => a.start - b.start);
  const info = formatInfo(format);
  const sources = new Set(found.map(({ timing }) => timing.source));
  const source: TimingSource = weakestSource(sources);
  return {
    filename: `${name}${suffix(format)}.${info.extension}`,
    content: formatCaptions(words, format, { ...options, speakerLabels: options.speakerLabels ?? false }),
    mimeType: info.mimeType,
    source,
    words: words.length,
    matched: found.reduce((sum, { timing }) => sum + timing.matched, 0),
    total: found.reduce((sum, { timing }) => sum + timing.total, 0),
  };
};

/** One clip as a caption file. */
export const captionsForClip = (clip: CaptionClip, format: CaptionFormat, look: AssLook = {}): CaptionFile => {
  const found = clipWords(clip.text, clip.item);
  const info = formatInfo(format);
  return {
    filename: `${baseName(clip.item.name)}${suffix(format)}.${info.extension}`,
    content: formatCaptions(found.words, format, { ...look, speaker: clip.speaker || undefined }),
    mimeType: info.mimeType,
    source: found.source,
    words: found.words.length,
    matched: found.matched,
    total: found.total,
  };
};

/** Several clips as one caption file, one after another with `gap` seconds between them. */
export const captionsForClips = (clips: CaptionClip[], format: CaptionFormat, name = 'voice-clips', gap = 0, look: AssLook = {}): CaptionFile => {
  const found = clips.map((clip) => ({ clip, timing: clipWords(clip.text, clip.item) }));
  const words = joinClipWords(found.map(({ clip, timing }) => ({ words: timing.words, duration: clip.item.duration, speaker: clip.speaker })), gap);
  const info = formatInfo(format);
  const sources = new Set(found.map(({ timing }) => timing.source));
  // One estimated clip makes the whole file "estimated".
  const source: TimingSource = weakestSource(sources);
  return {
    filename: `${name}${suffix(format)}.${info.extension}`,
    content: formatCaptions(words, format, look),
    mimeType: info.mimeType,
    source,
    words: words.length,
    matched: found.reduce((sum, { timing }) => sum + timing.matched, 0),
    total: found.reduce((sum, { timing }) => sum + timing.total, 0),
  };
};
