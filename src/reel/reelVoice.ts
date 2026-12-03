import { estimateWordTimings, type TimedWord } from '../services/voiceTiming.ts';
import { planLines } from './linePlanner.ts';
import type { ReelScriptLine, ReelTimedLine } from './reelTypes.ts';

/**
 * The voice step: each line of the script is spoken as its own clip, the clips are laid one after another with a small gap,
 * and the reel's word times come from the voice where it gave them (Edge does) and from an estimate where it did not.
 * The engine is passed in (the app wires it to speakScripted in voiceScripted.ts), so this runs under node's test runner.
 */

export type SpokenClip = { url: string; duration: number; wordTimings?: TimedWord[]; wordTimingSource?: string };
export type SpeakLine = (text: string, index: number) => Promise<SpokenClip>;

export type ReelVoiceClip = {
  index: number;
  url: string;
  /** Seconds from the start of the reel. */
  offset: number;
  duration: number;
  /** Where this line's word times came from: the voice itself, or an estimate from the text and the clip length. */
  timing: 'voice' | 'estimated';
};

export type ReelVoiceTrack = {
  clips: ReelVoiceClip[];
  words: TimedWord[];
  lines: ReelTimedLine[];
  /** The length of the reel: the last clip's end plus the tail. */
  totalSeconds: number;
};

export const VOICE_TIMING = {
  /** Quiet before the first line, so the first word is not cut by the start of the video. */
  leadIn: 0.35,
  /** Quiet between two lines. */
  gap: 0.22,
  /** Quiet after the last line, so the call to action is not cut off. */
  tail: 0.7,
} as const;

const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;
const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * Lays spoken clips end to end and returns every word's time on the reel's clock.
 * A voice's own word times are used for a line only when it gave exactly as many words as the line has; otherwise that line is estimated.
 */
export const layoutVoiceTrack = (lines: ReelScriptLine[], spoken: SpokenClip[]): ReelVoiceTrack => {
  const clips: ReelVoiceClip[] = [];
  const words: TimedWord[] = [];
  let at: number = VOICE_TIMING.leadIn;
  lines.forEach((line, index) => {
    const clip = spoken[index];
    const duration = Math.max(0.2, clip?.duration || 0);
    const expected = wordCount(line.text);
    const given = clip?.wordTimings;
    const fromVoice = !!given && given.length === expected;
    const lineWords = fromVoice ? given! : estimateWordTimings(line.text, duration, 0);
    for (const word of lineWords) words.push({ ...word, start: round(at + word.start), end: round(at + word.end) });
    clips.push({ index, url: clip?.url ?? '', offset: round(at), duration: round(duration), timing: fromVoice ? 'voice' : 'estimated' });
    at += duration + VOICE_TIMING.gap;
  });
  const lastEnd = clips.length ? clips[clips.length - 1].offset + clips[clips.length - 1].duration : 0;
  const timed = planLines(lines, { words });
  return { clips, words, lines: timed, totalSeconds: round(lastEnd + VOICE_TIMING.tail) };
};

export type SpeakProgress = (done: number, total: number) => void;

export type SpeakRetry = { tries?: number; waitMs?: number; sleep?: (ms: number) => Promise<void> };

/** A refusal that can pass by itself: a dropped connection, an empty answer, a timeout, a busy service. A wrong key, no credit or a bad voice name will not. */
export const isTransientVoiceError = (error: unknown): boolean => /connection|no audio|timed? ?out|network|socket|reset|econn|etimedout|rate limit|too many|429|502|503|504|busy|unavailable/i.test(error instanceof Error ? error.message : String(error));

/**
 * The free Edge voice service now and then drops one request (seen live on 2026-12-02: the same Bengali and Hindi lines failed once and then spoke on
 * the next try), and one dropped line would end the whole reel. A transient refusal is tried again after a short wait; anything else fails at once.
 */
const speakWithRetry = async (speak: SpeakLine, text: string, index: number, retry: SpeakRetry): Promise<SpokenClip> => {
  const tries = Math.max(1, retry.tries ?? 3);
  const sleep = retry.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await speak(text, index);
    } catch (error) {
      if (attempt >= tries || !isTransientVoiceError(error)) throw error;
      await sleep((retry.waitMs ?? 800) * attempt);
    }
  }
};

/** Speaks every line (one at a time, so a failure names its line) and lays the clips out. */
export const speakReelLines = async (lines: ReelScriptLine[], speak: SpeakLine, onProgress?: SpeakProgress, retry: SpeakRetry = {}): Promise<ReelVoiceTrack> => {
  const spoken: SpokenClip[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    onProgress?.(i, lines.length);
    try {
      spoken.push(await speakWithRetry(speak, lines[i].text, i, retry));
    } catch (error) {
      throw new Error(`Line ${i + 1} could not be spoken: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  onProgress?.(lines.length, lines.length);
  return layoutVoiceTrack(lines, spoken);
};

/** Windows where the voice is speaking, for lowering the music: from a line's first word to its last. */
export const speechWindows = (track: ReelVoiceTrack): Array<{ start: number; end: number }> =>
  track.lines.map((line) => ({ start: line.start, end: line.end }));

/**
 * "Synced to the voice": the lines with the voice's own start time on every word, so the looks show each word on the moment it is said.
 * A line whose word count does not match the words the voice timed keeps no times and is spread over the line as before.
 */
export const syncedLines = (track: ReelVoiceTrack): ReelTimedLine[] => {
  let at = 0;
  return track.lines.map((line) => {
    const count = line.text.split(/\s+/).filter(Boolean).length;
    const slice = track.words.slice(at, at + count);
    at += count;
    return slice.length === count && count > 0 ? { ...line, wordTimes: slice.map((word) => word.start) } : line;
  });
};
