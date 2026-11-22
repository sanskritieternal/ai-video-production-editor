// Script tools for the Voice page: directives written inside the text, and the splitting of long text at sentence ends.
// Pure code on purpose (no browser, no app state), so it runs under node's test runner.
//
// Directives (everything else in [ ] that looks like a tag is "unknown": it is not spoken and the page says so):
//   [pause]  [pause 500ms]  [pause 1.5s]  [pause 2]   silence of that length (default 0.6 s, at most 10 s; a bare number
//                                                     is seconds, and a number over 10 is read as milliseconds)
//   [short pause]  [beat]  [long pause]               0.3 s, 0.4 s and 1.2 s of silence
//   [interrupt]                                       this line starts while the one before it (another speaker) is still finishing;
//                                                     it only matters when the clips are placed on the Timeline as a dialogue
//   [[shown|spoken]]                                  captions show the first, the voice says the second ("NPX" / "N P X");
//                                                     [[(laughs)|]] is shown but not spoken, [[|N P X]] spoken but not shown
//   [mood: worried]  [emotion: sad, tired]  [whispering]  how the whole line is said, as a change of speed, pitch and volume
//   [speed: 1.2]                                      for voices that have them (voiceMood.ts); neither is spoken or shown
//   [laughs]  [sighs]  [clears throat]                a sound cue: any other tag-shaped word without a colon. A voice that acts on cues
//                                                     (Eleven v3 and later, see acceptsCues) is sent it where it stands; every other voice
//                                                     skips it, as it skips any unknown tag. Never shown in captions.
//   // a note                                     a line that starts with // is a comment: not spoken, not shown, not a clip (voiceComment.ts)
// Text in [ ] that does not look like a tag ("[1]", "[a+b]") is read as written.
//
// Long text is cut at sentence ends (. ! ? … the Devanagari danda । ॥ Arabic ؟ ۔ and CJK 。！？), never after a known
// abbreviation, an initial or a decimal point, and never inside [ ]. A sentence longer than the limit is cut after a
// comma, then at a space, and only then between letters (never inside a letter with its vowel signs, ZWJ or ZWNJ).
import { alignTextToTimedWords, scriptTokens, type TimedWord } from './voiceTiming.ts';
import { isMoodPhrase, mergeDelivery, moodProblem, type Delivery } from './voiceMood.ts';
import { countComments, stripComments } from './voiceComment.ts';

export const PAUSE_SECONDS = { short: 0.3, beat: 0.4, pause: 0.6, long: 1.2, max: 10 } as const;
/** Silence added between the pieces of one long text, so the joins sound like the voice's own pauses. */
export const JOIN_GAP_SECONDS = { sentence: 0.25, clause: 0.12, word: 0.05 } as const;

/** A run of text inside a line: plain (shown and spoken are the same) or a [[shown|spoken]] pair. */
export type Segment = { shown: string; spoken: string; sub: boolean; /** A sound cue ("laughs"): neither shown nor spoken, but sent where it stands to a voice that acts on cues. */ cue?: string };
export type SpeechPiece = {
  kind: 'speech'; shown: string; spoken: string; segments: Segment[];
  /** What the voice is sent: `spoken` with its sound cues written where they stand ("Well [sighs] fine."). Absent when there are none. */
  sent?: string;
};
export type PausePiece = { kind: 'pause'; seconds: number };
export type ScriptPiece = SpeechPiece | PausePiece;
export type ScriptNote = { line?: number; tag: string; code: 'unknown-tag' | 'sound-cue' | 'unknown-mood' | 'long-pause' | 'zero-pause' | 'no-bar' | 'empty-pair'; level: 'info' | 'warn'; message: string };

export type ParsedLine = {
  pieces: ScriptPiece[];
  /** The line as captions show it: directives gone, [[shown|spoken]] as shown. */
  shown: string;
  /** What the voice says, pauses left out, [[shown|spoken]] as spoken. */
  spoken: string;
  pauses: number;
  /** Explicit [pause] time in seconds (the gaps added between pieces of a long text are not counted). */
  pauseSeconds: number;
  substitutions: number;
  notes: ScriptNote[];
  /** True when the text holds no directive at all: it is spoken exactly as written. */
  plain: boolean;
  /** [interrupt]: the line starts before the one before it has finished (used when clips are placed as a dialogue). */
  interrupts: boolean;
  /** The line starts or ends with a [pause]: that silence is already the gap to its neighbour. */
  leadingPause: boolean;
  trailingPause: boolean;
  /** [mood: worried], [whispering] or [speed: 1.2] in the line: how all of it is said (see voiceMood.ts). Not spoken, not shown. */
  delivery?: Delivery;
  /** How many comment lines (starting with //) were left out of this text. */
  comments?: number;
  /** The sound cues in the line, in order ("laughs", "clears throat"): tag-shaped words without a colon that are no other directive. */
  cues?: string[];
  /** True when those cues are kept in what the voice is sent (see ParseOptions.soundCues). */
  cuesSent?: boolean;
};

/** `soundCues`: the voice acts on sound cues, so they stay in what it is sent (without it they are skipped like any unknown tag). */
export type ParseOptions = { soundCues?: boolean };

const round = (value: number) => Math.round(value * 1000) / 1000;
const tidy = (value: string) => value.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();

const PAUSE_TAG = /^pause(?:\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(ms|msec|millisecond|milliseconds|s|sec|secs|second|seconds)?)?$/i;
const NAMED_PAUSES: Array<[RegExp, number]> = [
  [/^beat$/i, PAUSE_SECONDS.beat],
  [/^short[\s-]*pause$/i, PAUSE_SECONDS.short],
  [/^long[\s-]*pause$/i, PAUSE_SECONDS.long],
];
/** What a tag looks like: a word or two, optionally followed by ": something". "[1]" and "[a+b]" are not tags. */
const TAG_SHAPE = /^[\p{L}][\p{L}\p{N} _-]{0,30}(?:\s*[:=].{0,100})?$/u;

/** [mood: x], [emotion: x, y], [tone: x] and [style: x]; a bare [whispering] or [very angry] is one too. */
const DELIVERY_TAG = /^(?:emotions?|mood|tone|style)\s*[:=]\s*(.+)$/i;
/** [speed: 1.2]: 1 is the voice's own speed (0.25 to 4). */
const SPEED_TAG = /^speed\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:x|×)?$/i;

type TagRead =
  | { kind: 'pause'; seconds: number; clamped?: boolean; ignored?: boolean }
  | { kind: 'interrupt' }
  | { kind: 'delivery'; delivery: Delivery; problem?: string }
  | { kind: 'unknown' }
  | { kind: 'literal' };

const readTag = (content: string): TagRead => {
  const pause = PAUSE_TAG.exec(content);
  if (pause) {
    if (!pause[1]) return { kind: 'pause', seconds: PAUSE_SECONDS.pause };
    const value = Number(pause[1].replace(',', '.'));
    const unit = (pause[2] || '').toLowerCase();
    let seconds = unit.startsWith('m') ? value / 1000 : unit ? value : (value > PAUSE_SECONDS.max ? value / 1000 : value);
    if (!(seconds > 0)) return { kind: 'pause', seconds: 0, ignored: true };
    const clamped = seconds > PAUSE_SECONDS.max;
    if (clamped) seconds = PAUSE_SECONDS.max;
    return { kind: 'pause', seconds: round(seconds), clamped };
  }
  for (const [pattern, seconds] of NAMED_PAUSES) if (pattern.test(content)) return { kind: 'pause', seconds };
  if (/^interrupt(s|ing)?$/i.test(content)) return { kind: 'interrupt' };
  const deliveryTag = DELIVERY_TAG.exec(content);
  if (deliveryTag) {
    const mood = deliveryTag[1].trim();
    return { kind: 'delivery', delivery: { mood }, problem: moodProblem(mood) || undefined };
  }
  const speedTag = SPEED_TAG.exec(content);
  if (speedTag) {
    const value = Number(speedTag[1].replace(',', '.'));
    return value > 0 ? { kind: 'delivery', delivery: { speed: Math.min(4, Math.max(0.25, value)) } } : { kind: 'unknown' };
  }
  if (isMoodPhrase(content)) return { kind: 'delivery', delivery: { mood: content } };
  return TAG_SHAPE.test(content) ? { kind: 'unknown' } : { kind: 'literal' };
};

/**
 * The words of a run with its sound cues written where they stand ("Well [sighs], fine."): a cue is set apart from the word before it, and
 * from the word after it unless punctuation follows, so "Well[sighs], fine" does not become "Well [sighs] , fine".
 */
const sentText = (run: Segment[]): string => {
  let out = '';
  let afterCue = false;
  for (const segment of run) {
    if (segment.cue) {
      if (out && !/[\s(“"‘']$/u.test(out)) out += ' ';
      out += `[${segment.cue}]`;
      afterCue = true;
      continue;
    }
    if (!segment.spoken) continue;
    if (afterCue && !/^[\s.,;:!?…)\]”"’'।॥؟۔。！？]/u.test(segment.spoken)) out += ' ';
    afterCue = false;
    out += segment.spoken;
  }
  return tidy(out);
};

/** Splits one line of script into speech and pauses. Never throws: anything it does not understand stays text. */
export const parseDirectives = (input: string, line?: number, options: ParseOptions = {}): ParsedLine => {
  const original = String(input || '');
  // Comment lines (a line that starts with //) are notes for the writer: they are taken out before anything is read.
  const comments = countComments(original);
  const text = comments ? stripComments(original) : original;
  const cues: string[] = [];
  const notes: ScriptNote[] = [];
  const note = (code: ScriptNote['code'], level: ScriptNote['level'], tag: string, message: string) => notes.push({ ...(line ? { line } : {}), code, level, tag, message });
  const pieces: ScriptPiece[] = [];
  let segments: Segment[] = [];
  let shownAll = '';
  let pauses = 0;
  let pauseSeconds = 0;
  let substitutions = 0;
  let plain = true;
  let interrupts = false;
  let delivery: Delivery | undefined;

  const addText = (shown: string, spoken: string, sub: boolean) => {
    if (!shown && !spoken) return;
    segments.push({ shown, spoken, sub });
    shownAll += shown;
  };
  const flush = () => {
    if (!segments.length) return;
    const run = segments;
    segments = [];
    const spoken = tidy(run.map((segment) => segment.spoken).join(''));
    const runCues = run.flatMap((segment) => (segment.cue ? [segment.cue] : []));
    // Punctuation alone, or text that is only shown, is not sent to a voice (a cue next to no words has nothing to go with).
    if (!/[\p{L}\p{N}]/u.test(spoken)) {
      for (const word of runCues) note('sound-cue', 'warn', `[${word}]`, `[${word}] has no words next to it, so nothing is sent: write a sound cue inside the line it belongs to ("[${word}] Oh, really?").`);
      return;
    }
    for (const word of runCues) note('sound-cue', 'info', `[${word}]`, `[${word}] is a sound cue: it is sent to the voice where it stands, which Eleven v3 and later models act on as they see fit. It is not shown in captions.`);
    const withCues = runCues.length > 0;
    pieces.push({
      kind: 'speech', shown: tidy(run.map((segment) => segment.shown).join('')), spoken, segments: run,
      ...(withCues ? { sent: sentText(run) } : {}),
    });
  };

  let plainStart = 0;
  const flushPlain = (end: number) => {
    if (end > plainStart) addText(text.slice(plainStart, end), text.slice(plainStart, end), false);
  };

  let i = 0;
  while (i < text.length) {
    if (text[i] !== '[') { i += 1; continue; }
    if (text[i + 1] === '[') {
      const close = text.indexOf(']]', i + 2);
      const content = close > 0 ? text.slice(i + 2, close) : '';
      if (close > 0 && content.trim() && !content.includes('\n')) {
        flushPlain(i);
        const bar = content.indexOf('|');
        if (bar >= 0) {
          const shown = content.slice(0, bar).trim();
          const spoken = content.slice(bar + 1).trim();
          addText(shown, spoken, true);
          substitutions += 1;
          if (!shown && !spoken) note('empty-pair', 'info', content, `[[${content}]] holds nothing to show or say.`);
        } else {
          addText(content.trim(), content.trim(), false);
          note('no-bar', 'info', `[[${content}]]`, `[[${content}]] has no "|", so it is read as plain text: use [[shown|spoken]].`);
        }
        plain = false;
        i = close + 2;
        plainStart = i;
        continue;
      }
      i += 1;
      continue;
    }
    const close = text.indexOf(']', i + 1);
    if (close < 0) { i += 1; continue; }
    const content = text.slice(i + 1, close);
    if (content.includes('[') || content.includes('\n')) { i += 1; continue; }
    const read = readTag(content.trim());
    if (read.kind === 'literal') { i = close + 1; continue; }
    flushPlain(i);
    plain = false;
    if (read.kind === 'interrupt') {
      // The line goes on as one piece of speech; only the Timeline placement reads this.
      interrupts = true;
    } else if (read.kind === 'pause') {
      if (read.ignored) {
        note('zero-pause', 'info', `[${content.trim()}]`, `[${content.trim()}] is a pause of no length, so it is ignored.`);
      } else {
        flush();
        const last = pieces[pieces.length - 1];
        if (last && last.kind === 'pause') last.seconds = round(last.seconds + read.seconds);
        else pieces.push({ kind: 'pause', seconds: read.seconds });
        pauses += 1;
        pauseSeconds = round(pauseSeconds + read.seconds);
        if (read.clamped) note('long-pause', 'warn', `[${content.trim()}]`, `[${content.trim()}] was shortened: a pause is at most ${PAUSE_SECONDS.max} seconds. Use two for a longer one.`);
      }
    } else if (read.kind === 'delivery') {
      // How the whole line is said; the tag itself is neither spoken nor shown.
      delivery = mergeDelivery(delivery, read.delivery);
      if (read.problem) note('unknown-mood', 'warn', `[${content.trim()}]`, `[${content.trim()}]: ${read.problem}`);
    } else if (!/[:=]/.test(content)) {
      // A word in brackets that is no directive: a sound cue ("[laughs]"). A voice that acts on cues is sent it where it stands.
      const word = content.trim().replace(/\s+/g, ' ');
      cues.push(word);
      if (options.soundCues) {
        segments.push({ shown: '', spoken: '', sub: false, cue: word });
      } else {
        note('unknown-tag', 'warn', `[${word}]`, `[${word}] is not a tag the Voice page knows, so it is not spoken. Known: [pause 1s], [beat], [long pause], [interrupt], [mood: worried], [whispering], [speed: 1.2] and [[shown|spoken]]. A sound cue like [laughs] is only sent to Eleven v3 and later ElevenLabs models.`);
      }
    } else {
      note('unknown-tag', 'warn', `[${content.trim()}]`, `[${content.trim()}] is not a tag the Voice page knows, so it is not spoken. Known: [pause 1s], [beat], [long pause], [interrupt], [mood: worried], [whispering], [speed: 1.2] and [[shown|spoken]].`);
    }
    i = close + 1;
    plainStart = i;
  }
  flushPlain(text.length);
  flush();

  if (plain) {
    // Nothing to interpret: the voice gets the text exactly as written.
    const trimmed = text.trim();
    const hasSpeech = /[\p{L}\p{N}]/u.test(trimmed);
    return { pieces: hasSpeech ? [{ kind: 'speech', shown: trimmed, spoken: trimmed, segments: [{ shown: trimmed, spoken: trimmed, sub: false }] }] : [], shown: trimmed, spoken: hasSpeech ? trimmed : '', pauses: 0, pauseSeconds: 0, substitutions: 0, notes, plain: comments === 0, interrupts: false, leadingPause: false, trailingPause: false, ...(comments ? { comments } : {}) };
  }
  const cueFields = cues.length ? { cues, ...(options.soundCues ? { cuesSent: true } : {}) } : {};
  const spoken = pieces.filter((piece): piece is SpeechPiece => piece.kind === 'speech').map((piece) => piece.spoken).join(' ');
  return {
    pieces, shown: tidy(shownAll), spoken, pauses, pauseSeconds, substitutions, notes, plain: false, interrupts,
    leadingPause: pieces[0]?.kind === 'pause',
    trailingPause: pieces.length > 0 && pieces[pieces.length - 1].kind === 'pause',
    ...(delivery ? { delivery } : {}),
    ...(comments ? { comments } : {}),
    ...cueFields,
  };
};

export type ParsedScript = {
  lines: ParsedLine[];
  shown: string;
  pauses: number;
  pauseSeconds: number;
  substitutions: number;
  /** Lines marked [interrupt]. */
  interrupts: number;
  /** Lines with a mood or a speed. */
  deliveries: number;
  /** Comment lines (starting with //), which are not spoken. */
  comments: number;
  /** Sound cues in the script ("[laughs]"), counted whether or not the voice acts on them. */
  cues: number;
  /** True when the voice acts on them, so they are sent. */
  cuesSent: boolean;
  notes: ScriptNote[];
  /** True when any line uses a directive or holds an unknown tag. */
  used: boolean;
};

/** A whole script, line by line (line numbers start at 1 and count empty lines). */
export const parseScriptText = (text: string, options: ParseOptions = {}): ParsedScript => {
  const lines = String(text || '').split(/\r\n?|\n/).map((raw, index) => parseDirectives(raw, index + 1, options));
  return {
    lines,
    shown: lines.map((entry) => entry.shown).join('\n'),
    pauses: lines.reduce((sum, entry) => sum + entry.pauses, 0),
    pauseSeconds: round(lines.reduce((sum, entry) => sum + entry.pauseSeconds, 0)),
    substitutions: lines.reduce((sum, entry) => sum + entry.substitutions, 0),
    interrupts: lines.filter((entry) => entry.interrupts).length,
    deliveries: lines.filter((entry) => entry.delivery).length,
    comments: lines.reduce((sum, entry) => sum + (entry.comments || 0), 0),
    cues: lines.reduce((sum, entry) => sum + (entry.cues?.length || 0), 0),
    cuesSent: Boolean(options.soundCues),
    notes: lines.flatMap((entry) => entry.notes),
    used: lines.some((entry) => !entry.plain || entry.notes.length > 0),
  };
};

/** The text as captions and clip lists show it: no directives, [[shown|spoken]] as shown. */
export const shownText = (text: string): string => parseDirectives(text).shown;

// --- Cutting long text -----------------------------------------------------------------------------------

export type ChunkPiece = { text: string; gapAfter: number };

const ENDERS = new Set(['.', '!', '?', '…', '।', '॥', '۔', '؟', '。', '！', '？', '｡']);
/** These end a sentence without a space after them (written without spaces). */
const NO_SPACE_ENDERS = new Set(['。', '！', '？', '｡']);
const CLOSERS = new Set(['"', "'", '”', '’', ')', ']', '»', '」', '』', '）']);
const CLAUSE_MARKS = new Set([',', ';', ':', '،', '؛', '、', '，', '；', '：']);
const NO_SPACE_CLAUSE = new Set(['、', '，', '；', '：']);

const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'etc', 'e.g', 'i.e', 'no', 'approx', 'inc', 'ltd', 'co', 'gen', 'col', 'lt',
  'capt', 'rev', 'hon', 'fig', 'eq', 'vol', 'ch', 'dept', 'mt', 'ft', 'cf', 'al', 'viz', 'est', 'govt', 'ph.d',
]);

/** True when the full stop at text[i] ends a sentence: not after an abbreviation, an initial, "U.S", or a list number. */
const dotEndsSentence = (text: string, i: number): boolean => {
  // Only the word before the dot matters, so only a short stretch of text is read: copying everything before every dot made a very long
  // text (a book chapter in one line) take seconds.
  const before = text.slice(Math.max(0, i - 48), i);
  const word = /([\p{L}\p{N}.'’-]+)$/u.exec(before)?.[1] || '';
  if (!word) return true;
  const lower = word.toLowerCase();
  if (ABBREVIATIONS.has(lower)) return false;
  if (/^\p{Lu}$/u.test(word)) return false;
  if (/^(?:\p{L}\.)+\p{L}$/u.test(word)) return false;
  if (/^\d+$/.test(word) && i === word.length) return false;
  return true;
};

const sentenceEnds = (text: string): number[] => {
  const ends: number[] = [];
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '[') { depth += 1; continue; }
    if (ch === ']') { if (depth) depth -= 1; continue; }
    if (depth || !ENDERS.has(ch)) continue;
    let j = i + 1;
    while (j < text.length && (ENDERS.has(text[j]) || CLOSERS.has(text[j]))) j += 1;
    const spaced = j >= text.length || /\s/.test(text[j]);
    if (NO_SPACE_ENDERS.has(ch) || spaced) {
      const run = text.slice(i, j).replace(/["'”’)\]»」』）]+$/u, '');
      let stop = true;
      if (/^(\.{2,}|…+\.*)$/.test(run)) {
        // An ellipsis in the middle of a thought ("Well... I think") does not end the sentence.
        const after = /\S/gu;
        after.lastIndex = j;
        const next = after.exec(text)?.[0] || '';
        stop = !/\p{Ll}/u.test(next);
      } else if (run === '.') {
        stop = dotEndsSentence(text, i);
      }
      if (stop) ends.push(j);
    }
    i = j - 1;
  }
  if (!ends.length || ends[ends.length - 1] < text.length) ends.push(text.length);
  return ends;
};

const cutAt = (text: string, ends: number[]): string[] => {
  const out: string[] = [];
  let from = 0;
  for (const end of ends) {
    if (end > from) out.push(text.slice(from, end));
    from = Math.max(from, end);
  }
  if (from < text.length) out.push(text.slice(from));
  return out;
};

/** The sentences of a text, trimmed (see the rules at the top of this file). */
export const splitSentences = (input: string): string[] => {
  const text = String(input || '');
  return cutAt(text, sentenceEnds(text)).map((sentence) => sentence.trim()).filter(Boolean);
};

const clauseEnds = (text: string): number[] => {
  const ends: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    if (!CLAUSE_MARKS.has(text[i])) continue;
    let j = i + 1;
    while (j < text.length && CLOSERS.has(text[j])) j += 1;
    if (NO_SPACE_CLAUSE.has(text[i]) || j >= text.length || /\s/.test(text[j])) ends.push(j);
    i = j - 1;
  }
  return ends;
};

const spaceEnds = (text: string): number[] => {
  const ends: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    if (!/\s/.test(text[i])) continue;
    let j = i + 1;
    while (j < text.length && /\s/.test(text[j])) j += 1;
    ends.push(j);
    i = j - 1;
  }
  return ends;
};

/** Pieces of at most `max` characters that never cut a letter from its vowel signs or joiners. */
const letterSlices = (text: string, max: number): string[] => {
  const graphemes: string[] = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (entry) => entry.segment)
    : Array.from(text);
  const out: string[] = [];
  let current = '';
  for (const grapheme of graphemes) {
    if (current && current.length + grapheme.length > max) { out.push(current); current = ''; }
    current += grapheme;
  }
  if (current) out.push(current);
  return out;
};

/** Cuts text that is longer than `max`: after a comma first, then at a space, then between letters. */
const splitLong = (text: string, max: number, level = 0): ChunkPiece[] => {
  if (text.trim().length <= max) return [{ text: text.trim(), gapAfter: 0 }];
  const slices = level === 0 ? cutAt(text, clauseEnds(text)) : level === 1 ? cutAt(text, spaceEnds(text)) : letterSlices(text, max);
  const gap = level === 0 ? JOIN_GAP_SECONDS.clause : level === 1 ? JOIN_GAP_SECONDS.word : 0;
  const out: ChunkPiece[] = [];
  let current = '';
  const flush = () => {
    const piece = current.trim();
    if (piece) out.push({ text: piece, gapAfter: gap });
    current = '';
  };
  for (const slice of slices) {
    if (slice.trim().length > max && level < 2) {
      flush();
      const inner = splitLong(slice, max, level + 1);
      inner.forEach((entry, index) => out.push({ text: entry.text, gapAfter: index === inner.length - 1 ? gap : entry.gapAfter }));
      continue;
    }
    if (current && (current + slice).trim().length > max) flush();
    current += slice;
  }
  flush();
  if (out.length) out[out.length - 1].gapAfter = 0;
  return out;
};

/**
 * Cuts text into pieces of at most `maxChars` characters at sentence ends (`gapAfter` is the silence to put after each:
 * the longest after a sentence, shorter after a comma or a space). Text that already fits stays one piece, unchanged.
 */
export const splitForSpeech = (input: string, maxChars: number): ChunkPiece[] => {
  const text = String(input || '').trim();
  if (!text) return [];
  const limit = Math.floor(maxChars);
  if (!(limit > 0) || text.length <= limit) return [{ text, gapAfter: 0 }];
  const max = Math.max(60, limit);
  const out: ChunkPiece[] = [];
  let current = '';
  const flush = (gap: number) => {
    const piece = current.trim();
    if (piece) out.push({ text: piece, gapAfter: gap });
    current = '';
  };
  for (const sentence of cutAt(text, sentenceEnds(text))) {
    if (sentence.trim().length > max) {
      flush(JOIN_GAP_SECONDS.sentence);
      const inner = splitLong(sentence, max);
      inner.forEach((entry, index) => out.push({ text: entry.text, gapAfter: index === inner.length - 1 ? JOIN_GAP_SECONDS.sentence : entry.gapAfter }));
      continue;
    }
    if (current && (current + sentence).trim().length > max) flush(JOIN_GAP_SECONDS.sentence);
    current += sentence;
  }
  flush(0);
  if (out.length) out[out.length - 1].gapAfter = 0;
  return out;
};

// --- The plan for one line --------------------------------------------------------------------------------

/** One step of speaking a line: a piece of text for the voice, or silence. */
export type PlanPart =
  | { kind: 'speech'; text: string; piece: number }
  | { kind: 'pause'; seconds: number; implicit: boolean };

export type ScriptPlan = ParsedLine & {
  parts: PlanPart[];
  /** How many pieces of text are sent to the voice. */
  speechParts: number;
  /** True when a long text was cut into several pieces. */
  chunked: boolean;
};

/** Parses a line and cuts its speech to the engine's limit (`maxChars`, 0 = no limit). */
export const planScript = (text: string, options: { maxChars?: number; line?: number; soundCues?: boolean } = {}): ScriptPlan => {
  const parsed = parseDirectives(text, options.line, { soundCues: options.soundCues });
  const parts: PlanPart[] = [];
  parsed.pieces.forEach((piece, index) => {
    if (piece.kind === 'pause') { parts.push({ kind: 'pause', seconds: piece.seconds, implicit: false }); return; }
    const chunks = splitForSpeech(piece.sent ?? piece.spoken, options.maxChars || 0);
    chunks.forEach((chunk, at) => {
      parts.push({ kind: 'speech', text: chunk.text, piece: index });
      if (at < chunks.length - 1 && chunk.gapAfter > 0) parts.push({ kind: 'pause', seconds: chunk.gapAfter, implicit: true });
    });
  });
  const speechParts = parts.filter((part) => part.kind === 'speech').length;
  return { ...parsed, parts, speechParts, chunked: parts.some((part) => part.kind === 'pause' && part.implicit) };
};

// --- Sound cues in the text a voice is sent ------------------------------------------------------------------

/** A sound cue as it stands in sent text: "[laughs]", "[clears throat]" (a word or two, no colon). */
const CUE_IN_TEXT = /\[\p{L}[\p{L}\p{N} _-]{0,30}\]/gu;

/** Runs `change` over the text between the sound cues only, so a respelling never reaches into a cue ("laughs" in "[laughs]"). */
export const mapOutsideCues = (text: string, change: (part: string) => string): string => {
  let out = '';
  let from = 0;
  for (const match of text.matchAll(CUE_IN_TEXT)) {
    const at = match.index ?? 0;
    out += change(text.slice(from, at)) + match[0];
    from = at + match[0].length;
  }
  return out + change(text.slice(from));
};

/** Sent text without its sound cues: the words only (for finding the language of a text, and for telling whether it holds any). */
export const withoutCues = (text: string): string => text.replace(CUE_IN_TEXT, ' ');

/** True when sent text holds a letter or a digit outside its sound cues (a chunk that is only a cue has nothing to say). */
export const hasSpokenWords = (text: string): boolean => /[\p{L}\p{N}]/u.test(withoutCues(text));

/** How many characters a voice is sent beyond the spoken words because of sound cues (the cues and the spaces round them). */
export const extraSentCharacters = (plan: Pick<ParsedLine, 'pieces'>): number =>
  plan.pieces.reduce((sum, piece) => sum + (piece.kind === 'speech' && piece.sent ? Math.max(0, [...piece.sent].length - [...piece.spoken].length) : 0), 0);

// --- Shown words for captions ------------------------------------------------------------------------------

const weight = (word: string) => Math.max(1, (word.match(/[\p{L}\p{N}]/gu) || []).length);

/**
 * The times of a piece's spoken words, as the words captions show. Where a piece has no [[shown|spoken]] pair the spoken
 * words are the shown words and nothing changes. Where it has, the shown words share the time of the spoken words that
 * replace them ("NPX" spans the time of "N P X"); text shown but not spoken gets a moment of no length where it falls.
 */
export const remapToShown = (piece: SpeechPiece, timed: TimedWord[]): TimedWord[] => {
  if (!piece.segments.some((segment) => segment.sub)) return timed;
  const spokenTokens: string[] = [];
  const bySegment = piece.segments.map((segment) => {
    const spoken = scriptTokens(segment.spoken);
    const from = spokenTokens.length;
    spoken.forEach((token) => spokenTokens.push(token.text));
    return { segment, from, to: spokenTokens.length, shown: scriptTokens(segment.shown) };
  });
  if (!spokenTokens.length) return [];
  const aligned = alignTextToTimedWords(spokenTokens.join(' '), timed).words;
  if (aligned.length !== spokenTokens.length) return timed;

  const out: TimedWord[] = [];
  let cursor = aligned[0].start;
  for (const entry of bySegment) {
    const { segment, from, to, shown } = entry;
    if (!shown.length) {
      // Only punctuation (or nothing) is shown here: it stays with the word before it.
      const text = segment.shown.trim();
      if (text && out.length) out[out.length - 1] = { ...out[out.length - 1], text: `${out[out.length - 1].text}${/^\s/.test(segment.shown) ? ' ' : ''}${text}` };
      if (to > from) cursor = aligned[to - 1].end;
      continue;
    }
    if (!segment.sub) {
      for (let k = from; k < to; k += 1) {
        out.push({ ...aligned[k], text: shown[k - from]?.text ?? aligned[k].text });
        cursor = aligned[k].end;
      }
      continue;
    }
    if (to === from) {
      shown.forEach((token) => out.push({ text: token.text, start: round(cursor), end: round(cursor) }));
      continue;
    }
    const start = aligned[from].start;
    const end = Math.max(start, aligned[to - 1].end);
    const weights = shown.map((token) => weight(token.text));
    const total = weights.reduce((sum, value) => sum + value, 0) || 1;
    let at = start;
    shown.forEach((token, index) => {
      const length = ((end - start) * weights[index]) / total;
      out.push({ text: token.text, start: round(at), end: round(at + length) });
      at += length;
    });
    cursor = end;
  }
  return out;
};

/**
 * The words of a whole line for captions, from the times of its spoken words (a transcription of the finished clip, which
 * covers pauses and cut pieces alike). Only a line with exactly one piece of speech holding a [[shown|spoken]] pair is
 * changed; any other line keeps its words, and the caption alignment lines them up with the shown text as before.
 */
export const shownTimings = (text: string, timed: TimedWord[]): TimedWord[] => {
  const speech = parseDirectives(text).pieces.filter((piece): piece is SpeechPiece => piece.kind === 'speech');
  return speech.length === 1 ? remapToShown(speech[0], timed) : timed;
};

/** One sentence per kind of thing the script holds, for the line under the text box ("2 pauses (1.5 s) · 1 respelling"). */
export const describeScriptTools = (script: Pick<ParsedScript, 'pauses' | 'pauseSeconds' | 'substitutions' | 'notes'> & { interrupts?: number; deliveries?: number; cues?: number; cuesSent?: boolean; comments?: number }): string => {
  const parts: string[] = [];
  if (script.comments) parts.push(`${script.comments} comment line${script.comments === 1 ? '' : 's'}`);
  if (script.pauses) parts.push(`${script.pauses} pause${script.pauses === 1 ? '' : 's'} (${round(script.pauseSeconds)} s)`);
  if (script.interrupts) parts.push(`${script.interrupts} interruption${script.interrupts === 1 ? '' : 's'}`);
  if (script.substitutions) parts.push(`${script.substitutions} shown/spoken pair${script.substitutions === 1 ? '' : 's'}`);
  if (script.deliveries) parts.push(`${script.deliveries} line${script.deliveries === 1 ? '' : 's'} with a mood or speed`);
  if (script.cues && script.cuesSent) parts.push(`${script.cues} sound cue${script.cues === 1 ? '' : 's'}`);
  const unknown = script.notes.filter((entry) => entry.code === 'unknown-tag').length;
  if (unknown) parts.push(`${unknown} unknown tag${unknown === 1 ? '' : 's'}`);
  return parts.join(' · ');
};

// --- Finding the directives in a line (for translation, which must carry them over untouched) -------------

export type DirectiveSpan = {
  /** Offsets in the line: text.slice(start, end) is the directive including its brackets. */
  start: number;
  end: number;
  text: string;
  kind: 'pause' | 'interrupt' | 'delivery' | 'unknown' | 'pair';
};

/** Every directive in a line, in order: [pause …], [interrupt], any other tag-shaped [tag], and [[…]]. Text like "[1]" is not one. */
export const directiveSpans = (input: string): DirectiveSpan[] => {
  const text = String(input || '');
  const spans: DirectiveSpan[] = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] !== '[') { i += 1; continue; }
    if (text[i + 1] === '[') {
      const close = text.indexOf(']]', i + 2);
      const content = close > 0 ? text.slice(i + 2, close) : '';
      if (close > 0 && content.trim() && !content.includes('\n')) {
        spans.push({ start: i, end: close + 2, text: text.slice(i, close + 2), kind: 'pair' });
        i = close + 2;
        continue;
      }
      i += 1;
      continue;
    }
    const close = text.indexOf(']', i + 1);
    if (close < 0) { i += 1; continue; }
    const content = text.slice(i + 1, close);
    if (content.includes('[') || content.includes('\n')) { i += 1; continue; }
    const read = readTag(content.trim());
    if (read.kind === 'literal') { i = close + 1; continue; }
    spans.push({ start: i, end: close + 1, text: text.slice(i, close + 1), kind: read.kind });
    i = close + 1;
  }
  return spans;
};
