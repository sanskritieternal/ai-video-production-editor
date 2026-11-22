// Dubbing a clip, first native cut (see future-improve/voice-repos-research.md D4 and D5): the clip is transcribed with speakers,
// the transcript becomes a script of "Name: line" lines that each remember the time slot it came from, the script is translated
// and voiced with the tools the Voice page already has (voiceTranslate.ts, characters' voices), and the voiced lines are placed
// on the Timeline at the times of the originals, one track per speaker.
// What the original line takes is the room its translation has: translateScript is given those times ("match the time"), and the
// measured length of each voiced line is compared with them. By default nothing squeezes the audio: a line that runs over is shortened
// (the Shorter button), the way VoiceStudio's default "concise" strategy works. A line may also use the quiet between its slot and the
// next original line, and, when asked, be sped up a little (D5's "smart fit", the audio part): see planDubPlacements.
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
  /** Seconds of the clip cut from its start when its quiet is trimmed (voiceTrim.ts); `clipSeconds` is then the length that stays. */
  sourceIn?: number;
};

export type DubPlacement = {
  lineIndex: number;
  /** Seconds on the Timeline. */
  start: number;
  /** Where the line stops on the Timeline: its start plus its length at the speed it plays. */
  end: number;
  track: string;
  slotSeconds: number;
  fit: FitVerdict;
  /** How far the voiced line runs past the time it has (its slot, and the quiet after it when that may be used); 0 when it does not. */
  overBy: number;
  /** The speed the line plays at (1 = as spoken). Above 1 only when the fit mode is "speed". */
  speed: number;
  /** How long the line takes on the Timeline at that speed. */
  timelineSeconds: number;
  /** How much of the quiet after the slot the line uses. */
  usedRoom: number;
};

/**
 * What a line that runs over its slot may do:
 *  - leave: nothing, it runs over and is flagged (the first cut of 3.2.53);
 *  - gap: use the quiet between its slot and the start of the next original line, which changes nothing in the audio;
 *  - speed: use the quiet, then speed the audio up (pitch kept) as little as it takes, up to maxSpeed.
 */
export type DubFitMode = 'leave' | 'gap' | 'speed';
export const DUB_FIT_LABELS: Record<DubFitMode, string> = {
  leave: 'Leave it as it is',
  gap: 'Use the quiet after it',
  speed: 'Use the quiet, then speed it up a little',
};
export const DUB_FIT = {
  /** The fastest a line is played: VoiceStudio's smart fit stops at about 1.2, a little less keeps speech easy to follow. */
  maxSpeed: 1.15,
  /** Up to this speed-up a line still counts as fitting; above it the badge says it is tight. */
  unnoticed: 1.08,
  /** Quiet kept between a line and the next original line, in seconds. */
  margin: 0.1,
  /** The quiet a last line may use after its slot, in seconds (nothing is known about what follows). */
  lastRoom: 1,
};

const FIT_KEY = 'voice_studio_dub_fit_v1';
/** What the user chose for a dub line that runs over its slot (default: use the quiet after it, which changes nothing in the audio). */
export const loadDubFitMode = (): DubFitMode => {
  try {
    const value = window.localStorage.getItem(FIT_KEY);
    return value === 'leave' || value === 'gap' || value === 'speed' ? value : 'gap';
  } catch { return 'gap'; }
};
export const saveDubFitMode = (mode: DubFitMode) => {
  try { window.localStorage.setItem(FIT_KEY, mode); } catch { /* storage blocked */ }
};

export type DubFitOptions = {
  mode?: DubFitMode;
  maxSpeed?: number;
  /** Every slot of the dub, voiced or not: a line must not run into a line that is not voiced yet. Default: the slots of the entries. */
  allSlots?: Array<{ start: number; end: number }>;
};

const finiteOr = (value: number, fallback = 0) => (Number.isFinite(value) ? value : fallback);
const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** The quiet after a slot that its line may use: up to the start of the next original line, less a small margin (a last line: a second). */
export const dubQuietAfter = (slot: { start: number; end: number }, others: Array<{ start: number; end: number }>): number => {
  const start = finiteOr(slot.start);
  const end = finiteOr(slot.end);
  let next = Number.POSITIVE_INFINITY;
  for (const other of others) {
    const at = finiteOr(other.start, Number.POSITIVE_INFINITY);
    if (at > start + 1e-6 && at < next) next = at;
  }
  const room = Number.isFinite(next) ? next - end - DUB_FIT.margin : DUB_FIT.lastRoom;
  return Math.max(0, round3(room));
};

export type DubLineFit = Pick<DubPlacement, 'fit' | 'overBy' | 'speed' | 'timelineSeconds' | 'usedRoom'> & {
  /** How long the line takes on the Timeline at that speed, not rounded (where the line ends). */
  timeline: number;
};

/**
 * How a voiced line of `clipSeconds` fits a slot of `slotSeconds` that has `roomSeconds` of quiet after it, for a fit mode: the verdict, how far it
 * runs over, the speed it plays at and the quiet it uses. This is the rule of planDubPlacements for one line, so the Translate box can say the
 * same thing a placement will (see dubQuietAfter for the room).
 */
export const fitDubLine = (slotSeconds: number, clipSeconds: number, roomSeconds: number, mode: DubFitMode, maxSpeed: number = DUB_FIT.maxSpeed): DubLineFit => {
  const cap = Math.min(2, Math.max(1, finiteOr(maxSpeed, DUB_FIT.maxSpeed)));
  const clip = Math.max(0, finiteOr(clipSeconds));
  const slot = Math.max(0, finiteOr(slotSeconds));
  const chosen: DubFitMode = mode === 'gap' || mode === 'speed' ? mode : 'leave';
  if (chosen === 'leave') {
    return { fit: fitVerdict(slot, clip), overBy: Math.max(0, round3(clip - slot)), speed: 1, timelineSeconds: clip, timeline: clip, usedRoom: 0 };
  }
  if (clip <= slot * 1.0001) {
    return { fit: fitVerdict(slot, clip), overBy: 0, speed: 1, timelineSeconds: clip, timeline: clip, usedRoom: 0 };
  }
  const room = Math.max(0, finiteOr(roomSeconds));
  const available = slot + room;
  if (clip <= available + 1e-6) {
    const used = round3(clip - slot);
    return {
      overBy: 0, speed: 1, timelineSeconds: clip, timeline: clip, usedRoom: used,
      fit: { level: 'fits' as const, ratio: clip / (slot || 1), label: `Fits in the quiet after it: ${clip.toFixed(1)} s for ${slot.toFixed(1)} s and ${used.toFixed(1)} s of quiet` },
    };
  }
  if (chosen === 'gap') {
    return { fit: fitVerdict(available, clip), overBy: Math.max(0, round3(clip - available)), speed: 1, timelineSeconds: clip, timeline: clip, usedRoom: round3(room) };
  }
  // Speed it up by as little as it takes to end where the next original line begins (to the hundredth, rounded up).
  const needed = clip / available;
  const speed = Math.min(cap, Math.ceil(needed * 100 - 1e-9) / 100);
  const timeline = clip / speed;
  const stillOver = timeline > available + 1e-6;
  const label = stillOver
    ? `Still over at x${speed.toFixed(2)}: ${timeline.toFixed(1)} s for ${available.toFixed(1)} s`
    : `Sped up x${speed.toFixed(2)}: ${clip.toFixed(1)} s in ${timeline.toFixed(1)} s`;
  const verdict: FitVerdict = stillOver
    ? { ...fitVerdict(available, timeline), label }
    : { level: speed <= DUB_FIT.unnoticed ? 'fits' : 'tight', ratio: needed, label };
  return {
    fit: verdict, overBy: stillOver ? round3(timeline - available) : 0,
    speed, timelineSeconds: round3(timeline), timeline, usedRoom: round3(Math.max(0, Math.min(timeline, available) - slot)),
  };
};

/**
 * Each voiced line starts where the original started and goes on the track of its speaker. With the fit mode "gap" or "speed" a line that is
 * longer than its slot may use the quiet before the next original line, and with "speed" it is played faster by just enough to end in time
 * (never above maxSpeed), so a translation that runs a little long needs no shorter text. The audio is never cut.
 */
export const planDubPlacements = (entries: DubEntry[], origin: number, options: DubFitOptions = {}): DubPlacement[] => {
  const mode: DubFitMode = options.mode === 'gap' || options.mode === 'speed' ? options.mode : 'leave';
  const cap = Math.min(2, Math.max(1, finiteOr(options.maxSpeed ?? DUB_FIT.maxSpeed, DUB_FIT.maxSpeed)));
  const slots = options.allSlots?.length ? options.allSlots : entries.map((entry) => entry.slot);
  return entries.map((entry) => {
    // A length or a time that is not a number (a clip whose length could not be measured, or reports Infinity) counts as nothing.
    const clipSeconds = Math.max(0, finiteOr(entry.clipSeconds));
    const slotSeconds = Math.max(0, finiteOr(entry.slot.end) - finiteOr(entry.slot.start));
    const start = round3(Math.max(0, finiteOr(origin)) + finiteOr(entry.slot.start));
    const base = { lineIndex: entry.slot.lineIndex, start, track: trackLabel(entry.speaker), slotSeconds };
    // The quiet after the slot only matters to a line that runs over it.
    const room = mode === 'leave' || clipSeconds <= slotSeconds * 1.0001 ? 0 : dubQuietAfter(entry.slot, slots.filter((slot) => slot !== entry.slot));
    const { timeline, ...line } = fitDubLine(slotSeconds, clipSeconds, room, mode, cap);
    return { ...base, ...line, end: round3(start + timeline) };
  });
};

/** One sentence about a placement: how many lines, on which tracks, and how many run over their slot. */
export const describeDubPlacement = (placements: DubPlacement[], missing = 0): string => {
  const tracks = [...new Set(placements.map((placement) => placement.track))];
  const long = placements.filter((placement) => placement.fit.level === 'long').length;
  // A line that was sped up to fit is not "a little long": the speed is in its own part of the sentence.
  const tight = placements.filter((placement) => placement.fit.level === 'tight' && placement.speed === 1).length;
  const parts = [`${placements.length} line${placements.length === 1 ? '' : 's'} placed at the times of the originals on ${tracks.length} track${tracks.length === 1 ? '' : 's'} (${tracks.join(', ')})`];
  const sped = placements.filter((placement) => placement.speed > 1);
  const quiet = placements.filter((placement) => placement.speed === 1 && placement.usedRoom > 0 && placement.fit.level === 'fits');
  if (quiet.length) parts.push(`${quiet.length} use${quiet.length === 1 ? 's' : ''} the quiet after ${quiet.length === 1 ? 'it' : 'them'}`);
  if (sped.length) parts.push(`${sped.length} sped up (up to x${Math.max(...sped.map((placement) => placement.speed)).toFixed(2)})`);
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
