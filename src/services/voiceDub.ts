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
  // A length or a time that is not a number (a clip whose length could not be measured, or reports Infinity) counts as nothing.
  const finite = (value: number) => (Number.isFinite(value) ? value : 0);
  const clipSeconds = Math.max(0, finite(entry.clipSeconds));
  const slotSeconds = Math.max(0, finite(entry.slot.end) - finite(entry.slot.start));
  const start = Math.round((Math.max(0, finite(origin)) + finite(entry.slot.start)) * 1000) / 1000;
  const overBy = Math.max(0, Math.round((clipSeconds - slotSeconds) * 1000) / 1000);
  return {
    lineIndex: entry.slot.lineIndex, start, end: Math.round((start + clipSeconds) * 1000) / 1000, track: trackLabel(entry.speaker),
    slotSeconds, fit: fitVerdict(slotSeconds, clipSeconds), overBy,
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

// --- Keeping each speaker's own voice -------------------------------------------------------------------------------------
// A voice for each speaker is made from the clip itself, with the Character voices dialog (which asks whose voice it is first).
// This only chooses which lines of each speaker are clean enough to learn from: long enough, with nobody else speaking over them,
// the longest first, about a minute in all (more does not help), at most the ten clips the dialog takes.

export const SAMPLE_PICK = {
  /** A line shorter than this is not used. */
  minLineSeconds: 1.5,
  /** A longer line is used for its first part only. */
  maxLineSeconds: 20,
  /** Lines are added until a speaker has this much (a clone does not improve past about 90 s). */
  targetSeconds: 60,
  maxClips: 10,
  /** Another speaker talking over a line by more than this rules the line out. */
  overlapSeconds: 0.15,
  /** A little air kept before and after a line, never into someone else's speech. */
  padSeconds: 0.08,
  /** A speaker with less than this has too little to make a voice from. */
  enoughSeconds: 10,
} as const;

export type SpeakerRange = {
  lineIndex: number;
  /** Seconds in the original clip's own time (not Timeline time). */
  start: number;
  end: number;
};

export type SpeakerSamplePlan = {
  speaker: string;
  ranges: SpeakerRange[];
  seconds: number;
  /** How many of the speaker's lines were used, and how many were left out and why. */
  lines: number;
  skippedOverlap: number;
  skippedShort: number;
  enough: boolean;
};

/** Slot times are Timeline-clip times; the original file's time is the clip's in point plus the slot time times its speed. */
export const toSourceTime = (slotTime: number, clip: { sourceIn?: number; speed?: number } = {}): number =>
  Math.round(((clip.sourceIn ?? 0) + slotTime * (clip.speed && clip.speed > 0 ? clip.speed : 1)) * 1000) / 1000;

export const planSpeakerSamples = (slots: DubSlot[], clip: { sourceIn?: number; speed?: number } = {}, mediaSeconds?: number): SpeakerSamplePlan[] => {
  const speakers = [...new Set(slots.map((slot) => slot.speaker).filter((name): name is string => Boolean(name)))];
  return speakers.map((speaker) => {
    const mine = slots.filter((slot) => slot.speaker === speaker);
    const others = slots.filter((slot) => slot.speaker !== speaker);
    let skippedOverlap = 0;
    let skippedShort = 0;
    const candidates = mine.filter((slot) => {
      if (slot.end - slot.start < SAMPLE_PICK.minLineSeconds) { skippedShort += 1; return false; }
      const talkedOver = others.some((other) => Math.min(slot.end, other.end) - Math.max(slot.start, other.start) > SAMPLE_PICK.overlapSeconds);
      if (talkedOver) { skippedOverlap += 1; return false; }
      return true;
    }).sort((a, b) => (b.end - b.start) - (a.end - a.start));
    const chosen: DubSlot[] = [];
    let seconds = 0;
    for (const slot of candidates) {
      if (chosen.length >= SAMPLE_PICK.maxClips || seconds >= SAMPLE_PICK.targetSeconds) break;
      chosen.push(slot);
      seconds += Math.min(slot.end - slot.start, SAMPLE_PICK.maxLineSeconds);
    }
    chosen.sort((a, b) => a.lineIndex - b.lineIndex);
    const ranges: SpeakerRange[] = chosen.map((slot) => {
      const before = Math.max(-Infinity, ...slots.filter((other) => other !== slot && other.end <= slot.start).map((other) => other.end));
      const after = Math.min(Infinity, ...slots.filter((other) => other !== slot && other.start >= slot.end).map((other) => other.start));
      const padStart = Math.min(SAMPLE_PICK.padSeconds, Number.isFinite(before) ? Math.max(0, (slot.start - before) / 2) : SAMPLE_PICK.padSeconds, slot.start);
      const padEnd = Math.min(SAMPLE_PICK.padSeconds, Number.isFinite(after) ? Math.max(0, (after - slot.end) / 2) : SAMPLE_PICK.padSeconds);
      const start = slot.start - padStart;
      const end = Math.min(slot.end + padEnd, slot.start + SAMPLE_PICK.maxLineSeconds);
      const from = toSourceTime(start, clip);
      let to = toSourceTime(end, clip);
      if (mediaSeconds && mediaSeconds > 0) to = Math.min(to, mediaSeconds);
      return { lineIndex: slot.lineIndex, start: Math.max(0, from), end: to };
    }).filter((range) => range.end > range.start);
    const total = Math.round(ranges.reduce((sum, range) => sum + (range.end - range.start), 0) * 10) / 10;
    return { speaker, ranges, seconds: total, lines: ranges.length, skippedOverlap, skippedShort, enough: total >= SAMPLE_PICK.enoughSeconds };
  });
};

/** One sentence per speaker for the box: how much clean speech there is. */
export const describeSamplePlan = (plan: SpeakerSamplePlan): string => {
  const left = [plan.skippedOverlap ? `${plan.skippedOverlap} talked over` : '', plan.skippedShort ? `${plan.skippedShort} too short` : ''].filter(Boolean).join(', ');
  const base = `${plan.lines} line${plan.lines === 1 ? '' : 's'}, ${Math.round(plan.seconds)} s of clean speech${left ? ` (${left} left out)` : ''}`;
  if (!plan.lines) return `No clean line to learn from${left ? ` (${left})` : ''}.`;
  return plan.enough ? base : `${base}: that is short, so the voice may not be steady.`;
};
