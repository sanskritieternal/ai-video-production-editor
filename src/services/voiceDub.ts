// Dubbing a clip, first native cut (see future-improve/voice-repos-research.md D4 and D5): the clip is transcribed with speakers,
// the transcript becomes a script of "Name: line" lines that each remember the time slot it came from, the script is translated
// and voiced with the tools the Voice page already has (voiceTranslate.ts, characters' voices), and the voiced lines are placed
// on the Timeline at the times of the originals, one track per speaker.
// What the original line takes is the room its translation has: translateScript is given those times ("match the time"), and the
// measured length of each voiced line is compared with them. Nothing squeezes the audio: a line that runs over is shortened
// (the Shorter button), the way VoiceStudio's default "concise" strategy works.
// Pure code, so it runs under node's test runner.
import type { TimedWord } from './voiceTiming.ts';
import { trackLabel } from './voiceDialogue.ts';
import { LANGUAGES, fitVerdict, type FitVerdict } from './voiceTranslate.ts';

export const SEGMENT_RULES = {
  /** A silence this long ends a line. */
  pauseSeconds: 0.8,
  /** A sentence end ends a line once the line is this long, so short sentences are grouped. */
  minLineSeconds: 3,
  /** After this long a line ends at the next comma or sentence end. */
  softMaxSeconds: 12,
  /** A line never gets longer than this: the word that would make it longer starts the next line. */
  hardMaxSeconds: 16,
} as const;

export type DubLine = {
  index: number;
  /** The speaker id the transcription gave (null when it gave none). */
  speakerId: string | null;
  start: number;
  end: number;
  text: string;
};

const SENTENCE_END = /[.!?…।॥。！？]["'”’)\]]*$/;
const CLAUSE_END = /[,;:،、，]["'”’)\]]*$/;

const cleanWords = (words: TimedWord[]) => words
  .filter((word) => word && String(word.text || '').trim() && Number.isFinite(word.start) && Number.isFinite(word.end) && word.end >= word.start)
  .map((word) => ({ ...word, text: String(word.text).trim() }))
  .sort((a, b) => a.start - b.start);

/** Cuts a transcript into lines: a change of speaker, a long silence, or the end of a sentence in a line that is long enough ends one. */
export const segmentTranscript = (input: TimedWord[], rules: typeof SEGMENT_RULES = SEGMENT_RULES): DubLine[] => {
  const words = cleanWords(input);
  const lines: DubLine[] = [];
  let current: typeof words = [];
  const flush = () => {
    if (!current.length) return;
    lines.push({
      index: lines.length,
      speakerId: current[0].speakerId || null,
      start: current[0].start,
      end: current[current.length - 1].end,
      text: current.map((word) => word.text).join(' ').replace(/\s+/g, ' ').trim(),
    });
    current = [];
  };
  words.forEach((word) => {
    const previous = current[current.length - 1];
    if (previous) {
      const length = previous.end - current[0].start;
      const gap = word.start - previous.end;
      const changed = (previous.speakerId || null) !== (word.speakerId || null);
      if (changed || gap >= rules.pauseSeconds
        || (SENTENCE_END.test(previous.text) && length >= rules.minLineSeconds)
        || (length >= rules.softMaxSeconds && (CLAUSE_END.test(previous.text) || SENTENCE_END.test(previous.text)))
        || word.end - current[0].start > rules.hardMaxSeconds) flush();
    }
    current.push(word);
  });
  flush();
  return lines;
};

/** "Speaker 1", "Speaker 2"… by first appearance; null for everything when there is one speaker or none (a narration). */
export const speakerLabels = (lines: DubLine[]): Map<string, string | null> => {
  const ids = [...new Set(lines.map((line) => line.speakerId).filter((id): id is string => Boolean(id)))];
  return new Map(ids.map((id, index) => [id, ids.length > 1 ? `Speaker ${index + 1}` : null]));
};

/** The timeline clip the dubbed audio belongs to: its words are cut to the part that plays and moved to timeline times. */
export type SourceClip = { start: number; sourceIn?: number; sourceOut?: number; speed?: number };

export const scopeToClip = (input: TimedWord[], clip?: SourceClip | null): { words: TimedWord[]; origin: number; onTimeline: boolean } => {
  const words = cleanWords(input);
  if (!clip) return { words, origin: 0, onTimeline: false };
  const from = Math.max(0, clip.sourceIn ?? 0);
  const to = clip.sourceOut ?? Infinity;
  const speed = clip.speed && clip.speed > 0 ? clip.speed : 1;
  const scoped = words
    .filter((word) => word.end > from && word.start < to)
    .map((word) => ({
      ...word,
      start: Math.round((Math.max(word.start, from) - from) / speed * 1000) / 1000,
      end: Math.round((Math.min(word.end, to) - from) / speed * 1000) / 1000,
    }));
  return { words: scoped, origin: clip.start, onTimeline: true };
};

export type DubSlot = {
  /** Which line of the dub script this is (0-based, counting every line). */
  lineIndex: number;
  /** Seconds from the start of the dubbed clip (or of the Timeline clip it sits in). */
  start: number;
  end: number;
  /** The name written before the line, or null. */
  speaker: string | null;
  /** The line as it was written in the dub script (the original language). */
  source: string;
};

/** Which language an ISO 639-3 (or 639-1) code from a transcription is, as one of our language codes. */
const ISO_639_3: Record<string, string> = {
  eng: 'en', hin: 'hi', guj: 'gu', mar: 'mr', ben: 'bn', tam: 'ta', tel: 'te', kan: 'kn', mal: 'ml', pan: 'pa', urd: 'ur',
  deu: 'de', ger: 'de', fra: 'fr', fre: 'fr', spa: 'es', por: 'pt', ita: 'it', nld: 'nl', dut: 'nl', tur: 'tr', ind: 'id',
  rus: 'ru', ara: 'ar', jpn: 'ja', zho: 'zh', chi: 'zh', cmn: 'zh', kor: 'ko',
};
export const languageFromCode = (code: string | null | undefined): string | undefined => {
  const value = String(code || '').trim().toLowerCase();
  if (!value) return undefined;
  const mapped = ISO_639_3[value] || value.split(/[-_]/)[0];
  return LANGUAGES.some((language) => language.code === mapped) ? mapped : undefined;
};

export type DubScript = { text: string; slots: DubSlot[] };

/**
 * The dub script: one "Name: words" line per line of the transcript (just the words when the clip has one speaker), and the slot
 * each came from. `names` gives a name to each speaker id; an id without one is called "Speaker N".
 */
export const buildDubScript = (lines: DubLine[], names: Record<string, string> = {}): DubScript => {
  const labels = speakerLabels(lines);
  const slots: DubSlot[] = [];
  const written = lines.map((line, index) => {
    const text = line.text.replace(/\s*\r?\n\s*/g, ' ').trim();
    const named = line.speakerId ? (names[line.speakerId]?.trim() || labels.get(line.speakerId) || null) : null;
    const source = named ? `${named}: ${text}` : text;
    slots.push({ lineIndex: index, start: line.start, end: line.end, speaker: named, source });
    return source;
  });
  return { text: written.join('\n'), slots };
};

// --- Placing the voiced lines ---------------------------------------------------------------------------------------------

export type DubEntry = {
  slot: DubSlot;
  /** The voiced line's speaker (the name before it in the text box now) and its measured length. */
  speaker: string | null;
  clipSeconds: number;
};

export type DubPlacement = {
  lineIndex: number;
  /** Seconds on the Timeline. */
  start: number;
  end: number;
  track: string;
  slotSeconds: number;
  fit: FitVerdict;
  /** How far the voiced line runs past its slot (0 when it does not). */
  overBy: number;
};

/** Each voiced line starts where the original started and goes on the track of its speaker. */
export const planDubPlacements = (entries: DubEntry[], origin: number): DubPlacement[] => entries.map((entry) => {
  const slotSeconds = Math.max(0, entry.slot.end - entry.slot.start);
  const start = Math.round((Math.max(0, origin) + entry.slot.start) * 1000) / 1000;
  const overBy = Math.max(0, Math.round((entry.clipSeconds - slotSeconds) * 1000) / 1000);
  return {
    lineIndex: entry.slot.lineIndex, start, end: Math.round((start + entry.clipSeconds) * 1000) / 1000, track: trackLabel(entry.speaker),
    slotSeconds, fit: fitVerdict(slotSeconds, entry.clipSeconds), overBy,
  };
});

/** One sentence about a placement: how many lines, on which tracks, and how many run over their slot. */
export const describeDubPlacement = (placements: DubPlacement[], missing = 0): string => {
  const tracks = [...new Set(placements.map((placement) => placement.track))];
  const long = placements.filter((placement) => placement.fit.level === 'long').length;
  const tight = placements.filter((placement) => placement.fit.level === 'tight').length;
  const parts = [`${placements.length} line${placements.length === 1 ? '' : 's'} placed at the times of the originals on ${tracks.length} track${tracks.length === 1 ? '' : 's'} (${tracks.join(', ')})`];
  if (long) parts.push(`${long} run${long === 1 ? 's' : ''} well over ${long === 1 ? 'its' : 'their'} slot`);
  if (tight) parts.push(`${tight} ${tight === 1 ? 'is' : 'are'} a little long`);
  if (missing) parts.push(`${missing} line${missing === 1 ? ' has' : 's have'} no voice clip yet`);
  return `${parts.join('; ')}.`;
};
