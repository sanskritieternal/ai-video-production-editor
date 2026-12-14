// A plain-words note for the screens that pick a video model: what the model will change in a shot before any money is spent
// (audit APP-877). The facts come from modelLimits.ts; this file only turns them into sentences and the length that is billed.

import { getFalVideoCatalogEntry } from './falVideoCatalog.ts';
import { checkShotAgainstLimits, getVideoModelLimits, type LimitIssue, type ShotNeeds, type VideoModelLimits } from './modelLimits.ts';

export type ShotLimitNote = {
  /** True when the model cannot make the shot at all; false when it makes it a little differently. */
  blocks: boolean;
  /** One sentence per thing that changes or fails, in plain words. */
  lines: string[];
  /** The lines joined, for a tooltip or a screen reader. */
  text: string;
  /** The length the model will really make and bill; null when the shot has no length or the model takes none. */
  billedSeconds: number | null;
};

/** The length the model makes for a requested one (the nearest it offers); the requested one when the model offers any. */
export const billedSecondsFor = (limits: VideoModelLimits | null, requested: number | null | undefined): number | null => {
  if (!requested || !Number.isFinite(requested)) return null;
  if (!limits || !limits.durations.length) return requested;
  return limits.durations.reduce((best, option) => (Math.abs(option - requested) < Math.abs(best - requested) ? option : best), limits.durations[0]);
};

/** "6 or 10", "4, 6 or 8", "4 to 15" for a long run. */
export const describeDurationOptions = (durations: readonly number[]): string => {
  const sorted = [...durations].sort((a, b) => a - b);
  if (sorted.length <= 1) return String(sorted[0] ?? '');
  if (sorted.length <= 5) return `${sorted.slice(0, -1).join(', ')} or ${sorted[sorted.length - 1]}`;
  return `${sorted[0]} to ${sorted[sorted.length - 1]}`;
};

const lineFor = (issue: LimitIssue, limits: VideoModelLimits, needs: ShotNeeds): string => {
  const name = limits.label;
  const seconds = needs.durationSec ?? 0;
  const used = billedSecondsFor(limits, seconds);
  switch (issue.code) {
    case 'duration-changed':
    case 'too-short':
      return `${name} makes ${describeDurationOptions(limits.durations)} s; your ${seconds} s shot will be made at ${used} s.`;
    case 'too-long':
      return `${name} makes at most ${used} s; your ${seconds} s shot is longer, so it will not work with this model.`;
    default:
      // The catalog's own sentence: aspect and size changes, and what the model cannot do.
      return issue.severity === 'blocks' ? `${issue.message} This shot will not work with this model.` : issue.message;
  }
};

/**
 * What the chosen model changes or cannot do for this shot. Null when the model takes it as it is (and when no typed catalog
 * knows the model), so a screen shows nothing in that case.
 */
export const describeShotLimitNote = (modelId: string | null | undefined, needs: ShotNeeds): ShotLimitNote | null => {
  const limits = getVideoModelLimits(modelId);
  if (!limits) return null;
  let issues = checkShotAgainstLimits(limits, needs);
  // Some models only take a picture's own shape when they start from text, so the shape of a picture start is not changed.
  if (needs.startFrame && limits.source === 'fal-catalog' && getFalVideoCatalogEntry(String(modelId).replace(/^fal:/, ''))?.aspectOnlyForText) {
    issues = issues.filter((issue) => issue.code !== 'aspect-changed');
  }
  if (!issues.length) return null;
  const lines = issues.map((issue) => lineFor(issue, limits, needs));
  return {
    blocks: issues.some((issue) => issue.severity === 'blocks'),
    lines,
    text: lines.join(' '),
    billedSeconds: billedSecondsFor(limits, needs.durationSec),
  };
};

/** A button title: the base words, then the note when there is one. */
export const withShotLimitNote = (base: string, note: ShotLimitNote | null): string => (note ? `${base} ${note.text}` : base);
