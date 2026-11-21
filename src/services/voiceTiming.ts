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

export type TimedWord = SubtitleWordTiming;
export type TimingSource = 'edge' | 'transcript' | 'estimated';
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
const spread = (tokens: ScriptToken[], from: number, to: number, pauseWeights = false): TimedWord[] => {
  const span = Math.max(to - from, tokens.length * MIN_WORD_SECONDS);
  const weights = tokens.map((token) => wordWeight(token.text) + (pauseWeights ? (SENTENCE_END.test(token.text) ? 4 : CLAUSE_END.test(token.text) ? 2 : 0) : 0));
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
export const buildCues = (words: TimedWord[], options: CueOptions & { speaker?: string } = {}): Cue[] => {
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
  const cues: Cue[] = [];
  for (const piece of runs) {
    for (const part of splitBalanced(piece, maxChars, maxSeconds)) {
      const speaker = options.speaker || part[0].speakerId;
      cues.push({ start: round(part[0].start), end: round(Math.max(part[part.length - 1].end, part[0].start + 0.2)), text: part.map((word) => word.text).join(' '), ...(speaker ? { speaker } : {}) });
    }
  }
  // A cue ends where the next one starts when they would overlap.
  for (let i = 0; i < cues.length - 1; i += 1) {
    if (cues[i].end > cues[i + 1].start && cues[i + 1].start > cues[i].start) cues[i] = { ...cues[i], end: cues[i + 1].start };
  }
  return cues;
};

/** Words of several clips one after another (a pause between them), for one set of captions. */
export const joinClipWords = (clips: Array<{ words: TimedWord[]; duration?: number; speaker?: string | null }>, gap = 0.4): TimedWord[] => {
  const out: TimedWord[] = [];
  let offset = 0;
  for (const clip of clips) {
    const length = clip.duration && clip.duration > 0 ? clip.duration : (clip.words.length ? clip.words[clip.words.length - 1].end : 0);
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

export type RemotionCaption = { text: string; startMs: number; endMs: number; timestampMs: number | null; confidence: number | null };

/** Word captions in the shape @remotion/captions reads (the first word has no leading space, the others do). */
export const toRemotionCaptions = (words: TimedWord[]): RemotionCaption[] => words.map((word, index) => {
  const startMs = Math.round(word.start * 1000);
  const endMs = Math.round(Math.max(word.start, word.end) * 1000);
  return { text: index === 0 ? word.text : ` ${word.text}`, startMs, endMs, timestampMs: Math.round((startMs + endMs) / 2), confidence: null };
});

export type CaptionFormat = 'srt' | 'vtt' | 'remotion' | 'words';
export const CAPTION_FORMATS: Array<{ id: CaptionFormat; label: string; extension: string; mimeType: string }> = [
  { id: 'srt', label: 'SRT subtitles', extension: 'srt', mimeType: 'application/x-subrip' },
  { id: 'vtt', label: 'WebVTT subtitles', extension: 'vtt', mimeType: 'text/vtt' },
  { id: 'remotion', label: 'Remotion captions (JSON)', extension: 'json', mimeType: 'application/json' },
  { id: 'words', label: 'Word timings (JSON)', extension: 'json', mimeType: 'application/json' },
];

/** One file's text for the chosen format. Remotion and word timings come out as JSON. */
export const formatCaptions = (words: TimedWord[], format: CaptionFormat, options: CueOptions & { speakerLabels?: boolean; speaker?: string } = {}): string => {
  if (format === 'remotion') return JSON.stringify(toRemotionCaptions(words), null, 2);
  if (format === 'words') return JSON.stringify(words.map((word) => ({ text: word.text, start: word.start, end: word.end, ...(word.speakerId ? { speaker: word.speakerId } : {}) })), null, 2);
  const cues = buildCues(words, options);
  return format === 'vtt' ? toVtt(cues, options) : toSrt(cues, options);
};

/** What a clip's words are for captions: lined up with the written text. */
export type ClipTimingInput = { wordTimings?: TimedWord[]; wordTimingSource?: TimingSource; duration?: number };

export type ClipWords = { words: TimedWord[]; source: TimingSource; matched: number; total: number };

/** The timed words of one clip for its written text: real timings when it has them, estimated ones otherwise. */
export const clipWords = (text: string, item: ClipTimingInput): ClipWords => {
  if (item.wordTimings?.length) {
    const aligned = alignTextToTimedWords(text, item.wordTimings);
    if (aligned.words.length) return { words: aligned.words, source: aligned.estimated ? 'estimated' : (item.wordTimingSource || 'edge'), matched: aligned.matched, total: aligned.total };
  }
  const words = estimateWordTimings(text, item.duration || 0, 0.1);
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
      : 'estimated from the text and the clip length');

/**
 * Several clips placed at given times (a dub: each line where the original was said) as one caption file. Each clip's words move to
 * where the clip starts; lines that overlap keep their own times. Speaker names are left out unless asked for, like subtitles.
 */
export type TimedCaptionClip = CaptionClip & { start: number };

export const captionsAtTimes = (clips: TimedCaptionClip[], format: CaptionFormat, name = 'dub-subtitles', options: { speakerLabels?: boolean } = {}): CaptionFile => {
  const found = clips.map((clip) => ({ clip, timing: clipWords(clip.text, clip.item) }));
  const words = found
    .flatMap(({ clip, timing }) => timing.words.map((word) => ({ ...word, start: round(word.start + clip.start), end: round(word.end + clip.start), ...(clip.speaker ? { speakerId: clip.speaker } : {}) })))
    .sort((a, b) => a.start - b.start);
  const info = formatInfo(format);
  const sources = new Set(found.map(({ timing }) => timing.source));
  const source: TimingSource = sources.has('estimated') ? 'estimated' : (sources.has('transcript') ? 'transcript' : 'edge');
  return {
    filename: `${name}${suffix(format)}.${info.extension}`,
    content: formatCaptions(words, format, { speakerLabels: options.speakerLabels ?? false }),
    mimeType: info.mimeType,
    source,
    words: words.length,
    matched: found.reduce((sum, { timing }) => sum + timing.matched, 0),
    total: found.reduce((sum, { timing }) => sum + timing.total, 0),
  };
};

/** One clip as a caption file. */
export const captionsForClip = (clip: CaptionClip, format: CaptionFormat): CaptionFile => {
  const found = clipWords(clip.text, clip.item);
  const info = formatInfo(format);
  return {
    filename: `${baseName(clip.item.name)}${suffix(format)}.${info.extension}`,
    content: formatCaptions(found.words, format, { speaker: clip.speaker || undefined }),
    mimeType: info.mimeType,
    source: found.source,
    words: found.words.length,
    matched: found.matched,
    total: found.total,
  };
};

/** Several clips as one caption file, one after another with `gap` seconds between them. */
export const captionsForClips = (clips: CaptionClip[], format: CaptionFormat, name = 'voice-clips', gap = 0): CaptionFile => {
  const found = clips.map((clip) => ({ clip, timing: clipWords(clip.text, clip.item) }));
  const words = joinClipWords(found.map(({ clip, timing }) => ({ words: timing.words, duration: clip.item.duration, speaker: clip.speaker })), gap);
  const info = formatInfo(format);
  const sources = new Set(found.map(({ timing }) => timing.source));
  // One estimated clip makes the whole file "estimated".
  const source: TimingSource = sources.has('estimated') ? 'estimated' : (sources.has('transcript') ? 'transcript' : 'edge');
  return {
    filename: `${name}${suffix(format)}.${info.extension}`,
    content: formatCaptions(words, format),
    mimeType: info.mimeType,
    source,
    words: words.length,
    matched: found.reduce((sum, { timing }) => sum + timing.matched, 0),
    total: found.reduce((sum, { timing }) => sum + timing.total, 0),
  };
};
