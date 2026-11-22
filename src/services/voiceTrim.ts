// The quiet at the start and end of a voice clip, and cutting it away when the clip is placed (future-improve/voice-repos-research.md, C5 and
// C8: multi-speaker-tts trims every line before it lays the turns out). An engine rarely starts speaking at 0 s and stops at the last sample:
// some leave a tenth of a second, some half a second. Placed as it is, a dub line starts later than the original line it answers, and the
// 0.35 s turn gap of a dialogue is really 0.35 s plus two silences.
// Nothing in the audio is changed: the Timeline clip starts a little after the clip's own start (its source in point) and is as long as the
// speech with a little air round it. The speech is found from the clip itself, in this order: the stretches of sound the clip was analysed
// for (measured, so the most reliable), the word times of the voice or of a transcription. A clip with neither is left whole.
// Pure code: no browser, no app state, so it runs under node's test runner.
import { speechSpan, type SpeechRun } from './voiceSpeechMap.ts';

export const TRIM_RULES = {
  /** Kept before the first sound and after the last one, so no word starts or ends abruptly. A transcription's word times are looser. */
  airSeconds: 0.08,
  airTranscriptSeconds: 0.12,
  /** Less than this in all (start and end together) is not worth a cut. */
  minCutSeconds: 0.08,
  /** A clip with less speech than this is left whole: it is a click, or the analysis missed most of it. */
  minSpeechSeconds: 0.25,
} as const;

/** What of a media item the trimming reads. */
export type TrimSource = {
  duration?: number;
  wordTimings?: Array<{ start: number; end: number }>;
  wordTimingSource?: string;
  speechRuns?: SpeechRun[];
};

export type ClipTrim = {
  /** Seconds of the clip cut from its start (where the Timeline clip begins in the media). */
  sourceIn: number;
  /** Seconds of the clip that stay: what the clip takes on the Timeline at speed 1. */
  length: number;
  /** Seconds cut from the start and from the end. */
  lead: number;
  trail: number;
  /** False when the clip is left whole (nothing to cut, or nothing to cut by). */
  trimmed: boolean;
  /** Where the speech was found: the clip's sound, its voice's word times, or a transcription. */
  basis?: 'sound' | 'edge' | 'transcript';
};

const round = (value: number) => Math.round(value * 1000) / 1000;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Where the speech is in a clip: [start, end] in seconds and how that was found, or null when nothing says. */
export const speechWindow = (item: TrimSource): { start: number; end: number; basis: 'sound' | 'edge' | 'transcript' } | null => {
  const span = speechSpan(Array.isArray(item.speechRuns) ? item.speechRuns : undefined);
  if (span) return { start: span.start, end: span.end, basis: 'sound' };
  const words = (Array.isArray(item.wordTimings) ? item.wordTimings : []).filter((word) => word && finite(word.start) && finite(word.end) && word.end >= word.start && word.start >= 0);
  if (!words.length) return null;
  const basis = item.wordTimingSource === 'transcript' ? 'transcript' : item.wordTimingSource === 'edge' ? 'edge' : null;
  if (!basis) return null;
  return { start: Math.min(...words.map((word) => word.start)), end: Math.max(...words.map((word) => word.end)), basis };
};

/** The part of a clip to keep. Never throws: a clip that cannot be read, or has nothing worth cutting, comes back whole. */
export const trimClip = (item: TrimSource | null | undefined, options: { airSeconds?: number; minCutSeconds?: number } = {}): ClipTrim => {
  const duration = item && finite(item.duration) && item.duration > 0 ? item.duration : 0;
  const whole: ClipTrim = { sourceIn: 0, length: round(duration), lead: 0, trail: 0, trimmed: false };
  if (!item || !duration) return whole;
  const found = speechWindow(item);
  if (!found) return whole;
  const start = Math.max(0, Math.min(duration, found.start));
  const end = Math.max(0, Math.min(duration, found.end));
  if (end - start < TRIM_RULES.minSpeechSeconds) return whole;
  const air = Math.max(0, finite(options.airSeconds) ? options.airSeconds : found.basis === 'transcript' ? TRIM_RULES.airTranscriptSeconds : TRIM_RULES.airSeconds);
  const sourceIn = Math.max(0, start - air);
  const sourceOut = Math.min(duration, end + air);
  const lead = sourceIn;
  const trail = duration - sourceOut;
  const minCut = Math.max(0, finite(options.minCutSeconds) ? options.minCutSeconds : TRIM_RULES.minCutSeconds);
  if (lead + trail < minCut) return whole;
  return { sourceIn: round(sourceIn), length: round(sourceOut - sourceIn), lead: round(lead), trail: round(trail), trimmed: true, basis: found.basis };
};

/** A sentence for people about what trimming did to some lines: "3 of 4 lines trimmed (0.62 s of quiet cut)". Empty when nothing was cut. */
export const describeTrims = (trims: ClipTrim[]): string => {
  const cut = trims.filter((trim) => trim.trimmed);
  if (!cut.length) return '';
  const seconds = cut.reduce((sum, trim) => sum + trim.lead + trim.trail, 0);
  return `${cut.length === trims.length ? (cut.length === 1 ? 'the quiet round the line' : `the quiet round all ${cut.length} lines`) : `the quiet round ${cut.length} of ${trims.length} lines`} cut (${round(seconds)} s in all)`;
};

const KEY = 'voice_trim_quiet_v1';

/** Whether the quiet round a line is cut when it is placed (default: yes). */
export const loadTrimChoice = (): boolean => {
  try { return typeof window === 'undefined' ? true : window.localStorage.getItem(KEY) !== 'off'; } catch { return true; }
};

export const saveTrimChoice = (value: boolean) => {
  try { if (typeof window !== 'undefined') window.localStorage.setItem(KEY, value ? 'on' : 'off'); } catch { /* storage blocked */ }
};
