// Turns a tracked point into position keyframes for another clip, so a title or sticker follows the thing in the picture (audit L-17).
// Position keyframes are in percent of the picture (50, 50 is the centre), as everywhere else in the editor.

import type { Keyframe } from '../types';
import type { TrackedPoint } from './pointTracker';

export type TrackKeyframeOptions = {
  /** Size of the frames that were tracked, to turn pixels into percent. */
  frameWidth: number;
  frameHeight: number;
  /** Seconds, from the start of the clip that will follow, for each tracked frame (same length as the points). */
  times: number[];
  /** Added to the tracked position, in percent, so a title can sit beside the thing instead of on it. */
  offsetX?: number;
  offsetY?: number;
  /** At most this many keyframes per property; extra frames are thinned out evenly. */
  maxKeyframes?: number;
  idPrefix?: string;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

/** x and y keyframes for the good part of a track (the points before it was lost). Empty when fewer than two points are good. */
export const trackToKeyframes = (points: TrackedPoint[], options: TrackKeyframeOptions): Keyframe[] => {
  const { frameWidth, frameHeight, times, offsetX = 0, offsetY = 0, maxKeyframes = 60, idPrefix = `track-${Date.now()}` } = options;
  const good: Array<{ time: number; x: number; y: number }> = [];
  for (const point of points) {
    if (point.lost) break;
    const time = times[point.index];
    if (!Number.isFinite(time)) continue;
    good.push({ time, x: (point.x / frameWidth) * 100 + offsetX, y: (point.y / frameHeight) * 100 + offsetY });
  }
  if (good.length < 2) return [];
  const cap = Math.max(2, Math.floor(maxKeyframes));
  const picked = good.length <= cap ? good : Array.from({ length: cap }, (_, i) => good[Math.round((i * (good.length - 1)) / (cap - 1))]);
  const keyframes: Keyframe[] = [];
  picked.forEach((entry, i) => {
    keyframes.push({ id: `${idPrefix}-x-${i}`, property: 'x', time: round2(entry.time), value: round2(entry.x), easing: 'linear' });
    keyframes.push({ id: `${idPrefix}-y-${i}`, property: 'y', time: round2(entry.time), value: round2(entry.y), easing: 'linear' });
  });
  return keyframes;
};

/** Keeps the clip's other keyframes and puts the tracked x and y in place of its old x and y ones. */
export const replacePositionKeyframes = (existing: Keyframe[] | undefined, tracked: Keyframe[]): Keyframe[] => [
  ...(existing || []).filter((keyframe) => keyframe.property !== 'x' && keyframe.property !== 'y'),
  ...tracked,
];
