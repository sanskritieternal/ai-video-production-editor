// Does each narrated line fit the clip length? (plan 56 stage 2). The clip length is one setting for the whole film, so this sums up
// the film instead of asking about every shot. The rough cut (roughCut.ts) makes each scene as long as its narration plus a short
// pause: a longer clip is trimmed, a shorter one is slowed down (never below half speed). So a line either fits, is covered by
// slowing the clip, or is too long even then. Pure code (no browser), so it runs under node's test runner.

import { ROUGH_CUT_MIN_SPEED, ROUGH_CUT_PAUSE } from './roughCut.ts';
import { estimateSpeechSeconds } from './narratorVoice.ts';

export type FitStatus = 'fits' | 'stretches' | 'too-long';
export type LineSource = 'recording' | 'planned' | 'estimate';
export type FitShot = { shot: number; voiceoverText?: string; voiceoverDurationSeconds?: number; /** The length this one shot is filmed at (already moved to what the model offers); empty: the film's clip length (APP-933). */ clipSeconds?: number };
export type FitLine = { shot: number; /** How long the line takes to say. */ seconds: number; source: LineSource; /** The scene length it needs: the line plus the rough cut's pause. */ needs: number; status: FitStatus };
export type FitCounts = { total: number; fits: number; stretches: number; tooLong: number };
export type FitResult = { lines: FitLine[]; counts: FitCounts };

const TOLERANCE = 0.05;
const round1 = (value: number) => Math.round(value * 10) / 10;

/** How long a line takes: the recording when there is one, else the planned length the Script Generator wrote, else an estimate from the words. */
export const lineSeconds = (shot: FitShot, recordedSeconds?: number): { seconds: number; source: LineSource } => {
  if (typeof recordedSeconds === 'number' && recordedSeconds > 0) return { seconds: recordedSeconds, source: 'recording' };
  const planned = Number(shot.voiceoverDurationSeconds);
  if (Number.isFinite(planned) && planned > 0) return { seconds: planned, source: 'planned' };
  return { seconds: estimateSpeechSeconds(shot.voiceoverText || ''), source: 'estimate' };
};

/** Fits: the clip is as long as the scene. Stretches: the rough cut slows the clip to cover it (at most to half speed). Too long: it would have to play again. */
export const classifyLine = (needs: number, clipSeconds: number): FitStatus => {
  if (needs <= clipSeconds + TOLERANCE) return 'fits';
  return needs <= clipSeconds / ROUGH_CUT_MIN_SPEED + TOLERANCE ? 'stretches' : 'too-long';
};

export const narrationFit = (shots: FitShot[], clipSeconds: number, recordedSecondsOf?: (shot: FitShot) => number | undefined): FitResult => {
  const lines: FitLine[] = [];
  for (const shot of shots) {
    if (!shot.voiceoverText?.trim()) continue;
    const { seconds, source } = lineSeconds(shot, recordedSecondsOf?.(shot));
    const needs = seconds + ROUGH_CUT_PAUSE;
    const own = Number(shot.clipSeconds);
    lines.push({ shot: shot.shot, seconds: round1(seconds), source, needs: round1(needs), status: classifyLine(needs, Number.isFinite(own) && own > 0 ? own : clipSeconds) });
  }
  const count = (status: FitStatus) => lines.filter((line) => line.status === status).length;
  return { lines, counts: { total: lines.length, fits: count('fits'), stretches: count('stretches'), tooLong: count('too-long') } };
};

export type LengthSuggestion = { seconds: number; counts: FitCounts; /** True when the suggested length fits at least the target share of the lines. */ reachesTarget: boolean };

/**
 * The smallest length the model allows that fits at least `target` of the lines without slowing the clip. When none does, the length
 * that fits the most lines (the shorter one on a tie). Null when there are no lines or no lengths to choose from.
 */
export const suggestClipSeconds = (shots: FitShot[], options: number[], recordedSecondsOf?: (shot: FitShot) => number | undefined, target = 0.9): LengthSuggestion | null => {
  const allowed = [...new Set(options.filter((value) => Number.isFinite(value) && value > 0))].sort((a, b) => a - b);
  if (allowed.length === 0) return null;
  let best: LengthSuggestion | null = null;
  for (const seconds of allowed) {
    const { counts } = narrationFit(shots, seconds, recordedSecondsOf);
    if (counts.total === 0) return null;
    const reachesTarget = counts.fits / counts.total >= target;
    if (reachesTarget) return { seconds, counts, reachesTarget };
    if (!best || counts.fits > best.counts.fits) best = { seconds, counts, reachesTarget };
  }
  return best;
};

const shotList = (lines: FitLine[], status: FitStatus, limit = 6) => {
  const numbers = lines.filter((line) => line.status === status).map((line) => line.shot);
  return numbers.length > limit ? `${numbers.slice(0, limit).join(', ')} and ${numbers.length - limit} more` : numbers.join(', ');
};

/** One sentence for the whole film: "34 lines: 29 fit the 6 s clip, 4 would be slowed (shots 7, 15, 22, 30), 1 is too long (shot 12, about 14 s)". */
export const describeFit = (fit: FitResult, clipSeconds: number): string => {
  const { total, fits, stretches, tooLong } = fit.counts;
  if (total === 0) return '';
  if (fits === total) return total === 1 ? `The narrated line fits the ${clipSeconds} s clip.` : `All ${total} narrated lines fit the ${clipSeconds} s clip.`;
  const parts: string[] = [];
  if (fits > 0) parts.push(`${fits} fit the ${clipSeconds} s clip`);
  if (stretches > 0) parts.push(`${stretches} would be slowed (shot${stretches === 1 ? '' : 's'} ${shotList(fit.lines, 'stretches')})`);
  if (tooLong > 0) {
    const longest = fit.lines.filter((line) => line.status === 'too-long').sort((a, b) => b.seconds - a.seconds)[0];
    parts.push(`${tooLong} ${tooLong === 1 ? 'is' : 'are'} too long (shot${tooLong === 1 ? '' : 's'} ${shotList(fit.lines, 'too-long')}${tooLong === 1 ? `, about ${Math.round(longest.seconds)} s` : `, the longest about ${Math.round(longest.seconds)} s`})`);
  }
  return `${total} narrated lines: ${parts.join(', ')}.`;
};

/** What a longer clip does to the whole film, in seconds (the price per clip in the estimate is not per second, so no money is promised). */
export const describeLengthChange = (suggestion: LengthSuggestion, clipSeconds: number, clips: number): string => {
  const extra = suggestion.seconds - clipSeconds;
  if (extra <= 0 || clips <= 0) return '';
  return `${extra} s longer on each of ${clips} clip${clips === 1 ? '' : 's'}, ${extra * clips} s more video in all; longer clips usually cost more.`;
};
