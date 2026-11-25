// Dialogue on the Timeline: where each line of a script with several speakers starts, which track it goes on, and how
// loud each speaker plays. The turn-taking model is the one multi-speaker-tts uses (see future-improve/voice-repos-research.md,
// C5): a change of speaker leaves a gap of 0.35 s, the same speaker going on leaves 0.6 of that, an interruption starts
// before the line it cuts into, a pause the script wrote is the gap, and a small fixed jitter keeps turns from sounding
// mechanical. Unlike a single flat file, every speaker gets a track of their own, so one line can be moved or overlapped
// without touching the others.
// Pure code: no browser, no app state, so it runs under node's test runner.

export const TURN_GAPS = {
  /** A new speaker starts this long after the one before. */
  change: 0.35,
  /** The same speaker going on: this fraction of the base gap. */
  sameFactor: 0.6,
  /** [interrupt] by the same speaker (nothing to cut into): a very short gap. */
  interruptSame: 0.05,
  /** [interrupt] by another speaker starts this long before the line before it ends (never more than half of that line). */
  overlap: 0.3,
  /** Each natural gap varies by up to this fraction, always the same for the same position. */
  jitter: 0.12,
} as const;

export const LEVEL_RULES = {
  /** The Timeline plays a clip at most at full volume, so levelling only turns the louder speakers down, by at most about 9 dB. */
  minGain: 0.35,
  /** Differences smaller than this are left alone. */
  ignoreDb: 0.5,
} as const;

export type DialogueLine = {
  /** Identifies the line to the caller; returned unchanged. */
  key: string;
  /** Length of the clip in seconds. */
  duration: number;
  /** Who says it (null: lines before the first name, or a script without names). */
  speaker: string | null;
  /** A line that is only a pause: it takes time but needs no clip. */
  silent?: boolean;
  leadingPause?: boolean;
  trailingPause?: boolean;
  interrupts?: boolean;
  /**
   * Where this line starts, in seconds (a dub puts each line where the original was said). It goes exactly there, whatever the origin and the gap rules
   * say, and the lines after it follow from where it ends. A start that is not a number of seconds from 0 up is ignored.
   */
  start?: number;
};

/** Why a line starts where it does; 'given' means the caller chose the start (a dub places each line where the original was said). */
export type GapReason = 'first' | 'turn' | 'same' | 'pause' | 'interrupt' | 'overlap' | 'none' | 'given';

export type LinePlacement = {
  key: string;
  start: number;
  end: number;
  track: string;
  /** Seconds between the end of the line before and this start; negative when this line overlaps it. */
  gapBefore: number;
  reason: GapReason;
  silent: boolean;
};

const round = (value: number) => Math.round(value * 1000) / 1000;

/** The name of a speaker's track. Lines without a name share the track "Voice". */
export const trackLabel = (speaker: string | null | undefined): string => (speaker && speaker.trim() ? speaker.trim() : 'Voice');

/** True when the lines have at least two named speakers: only then is a script laid out as a dialogue. */
export const isDialogue = (lines: Array<{ speaker: string | null }>): boolean =>
  new Set(lines.map((line) => (line.speaker || '').trim()).filter(Boolean)).size >= 2;

/** A number from -1 to 1 that is always the same for the same seed and position (mulberry32). */
export const steadyJitter = (seed: number, index: number): number => {
  let t = (seed + Math.imul(index + 1, 0x6d2b79f5)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
};

export type LayoutOptions = {
  /** Where the first line starts (seconds). Default 0. */
  origin?: number;
  /** "natural" (default) leaves turn-taking gaps; "none" puts the lines back to back. */
  gaps?: 'natural' | 'none';
  seed?: number;
};

/** Start and end of every line, in order. */
export const layoutDialogue = (lines: DialogueLine[], options: LayoutOptions = {}): { placements: LinePlacement[]; end: number } => {
  const origin = Number.isFinite(options.origin) ? Math.max(0, options.origin as number) : 0;
  const natural = (options.gaps ?? 'natural') === 'natural';
  const seed = Number.isFinite(options.seed) ? (options.seed as number) : 1;
  const placements: LinePlacement[] = [];
  let previous: { line: DialogueLine; end: number; start: number } | null = null;
  lines.forEach((line, index) => {
    // A clip whose length is missing, NaN or Infinity takes no room rather than pushing every line after it out of the Timeline.
    const duration = Number.isFinite(line.duration) ? Math.max(0, line.duration) : 0;
    let gap = 0;
    let reason: GapReason = 'none';
    if (!previous) {
      reason = 'first';
    } else if (natural) {
      const prior: DialogueLine = previous.line;
      const sameSpeaker = trackLabel(prior.speaker) === trackLabel(line.speaker);
      if (prior.silent || line.silent || prior.trailingPause || line.leadingPause) {
        // The pause the script wrote is the gap.
        reason = 'pause';
      } else if (line.interrupts && !sameSpeaker) {
        const overlap = Math.min(TURN_GAPS.overlap, (previous.end - previous.start) / 2);
        gap = -overlap;
        reason = 'overlap';
      } else if (line.interrupts) {
        gap = TURN_GAPS.interruptSame;
        reason = 'interrupt';
      } else {
        const base = sameSpeaker ? TURN_GAPS.change * TURN_GAPS.sameFactor : TURN_GAPS.change;
        gap = base * (1 + TURN_GAPS.jitter * steadyJitter(seed, index));
        reason = sameSpeaker ? 'same' : 'turn';
      }
    }
    const given = typeof line.start === 'number' && Number.isFinite(line.start) && line.start >= 0 ? line.start : undefined;
    if (given !== undefined) reason = 'given';
    const start = given !== undefined ? round(given) : round(Math.max(origin, (previous ? previous.end : origin) + gap));
    const end = round(start + duration);
    placements.push({ key: line.key, start, end, track: trackLabel(line.speaker), gapBefore: previous ? round(start - previous.end) : 0, reason, silent: Boolean(line.silent) });
    previous = { line, end, start };
  });
  return { placements, end: placements.length ? placements[placements.length - 1].end : origin };
};

const median = (values: number[]) => {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
};

export type SpeakerGain = { track: string; /** Playback volume, 0.35 to 1. */ gain: number; /** How far this speaker is turned down, in dB. */ reduceDb: number };

/**
 * How loud each speaker plays so that no one is much louder than the quietest speaker. `levels` holds the speech level
 * (dB) of each clip. Needs two or more speakers; the quietest stays at full volume. Nothing is ever boosted.
 */
export const matchSpeakerLevels = (levels: Array<{ speaker: string | null; db: number }>): SpeakerGain[] => {
  const byTrack = new Map<string, number[]>();
  for (const entry of levels) {
    if (!Number.isFinite(entry.db) || entry.db < -80) continue;
    const key = trackLabel(entry.speaker);
    byTrack.set(key, [...(byTrack.get(key) || []), entry.db]);
  }
  if (byTrack.size < 2) return [];
  const centers = [...byTrack.entries()].map(([track, values]) => ({ track, db: median(values) }));
  const target = Math.min(...centers.map((entry) => entry.db));
  return centers.map(({ track, db }) => {
    const reduce = db - target;
    if (reduce < LEVEL_RULES.ignoreDb) return { track, gain: 1, reduceDb: 0 };
    const gain = Math.max(LEVEL_RULES.minGain, 10 ** (-reduce / 20));
    return { track, gain: Math.round(gain * 100) / 100, reduceDb: Math.round(-20 * Math.log10(gain) * 10) / 10 };
  });
};

/** One sentence about the levelling, or '' when no one was turned down. */
export const describeLevelling = (gains: SpeakerGain[]): string => {
  const turned = gains.filter((entry) => entry.reduceDb > 0);
  if (!turned.length) return '';
  return `${turned.map((entry) => `${entry.track} turned down ${entry.reduceDb} dB`).join(', ')} to match the quietest speaker`;
};

// --- What the user chose for "All to Timeline" ---------------------------------------------------------

export type DialogueOptions = {
  /** One audio track per speaker (off: every line on a shared voice track). */
  tracks: boolean;
  /** Turn-taking gaps and interruptions (off: lines back to back). */
  gaps: boolean;
  /** Turn the louder speakers down to the quietest one. */
  level: boolean;
};

export const DEFAULT_DIALOGUE_OPTIONS: DialogueOptions = { tracks: true, gaps: true, level: true };
const OPTIONS_KEY = 'voice_studio_dialogue_v1';

/** The saved choice with anything missing or not true/false replaced by its default. */
export const sanitizeDialogueOptions = (raw: unknown): DialogueOptions => {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = (key: keyof DialogueOptions) => (typeof source[key] === 'boolean' ? source[key] as boolean : DEFAULT_DIALOGUE_OPTIONS[key]);
  return { tracks: pick('tracks'), gaps: pick('gaps'), level: pick('level') };
};

export const loadDialogueOptions = (): DialogueOptions => {
  try { return sanitizeDialogueOptions(JSON.parse(window.localStorage.getItem(OPTIONS_KEY) || 'null')); } catch { return { ...DEFAULT_DIALOGUE_OPTIONS }; }
};

export const saveDialogueOptions = (options: DialogueOptions) => {
  try { window.localStorage.setItem(OPTIONS_KEY, JSON.stringify(sanitizeDialogueOptions(options))); } catch { /* storage blocked */ }
};
