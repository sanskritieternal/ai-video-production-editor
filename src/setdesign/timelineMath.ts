/**
 * Maths of the set design timeline (APP-718): where a time sits on the ruler, which frame a
 * pointer position means, and where the next and previous keys are. Pure functions, so the
 * timeline component stays thin and this part can be tested.
 */
import type { SetDesignAnimation, SetDesignKeyframe, SetDesignState } from '../types';
import { allKeyTimes, getAnimation, sortKeys } from './sceneAnimation.ts';

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** Left position of a time on the ruler, 0..100 (percent of the length). */
export const timeToPercent = (time: number, durationS: number): number => {
  if (!(durationS > 0)) return 0;
  return Math.min(100, Math.max(0, (time / durationS) * 100));
};

/** The time a pointer means: fraction 0..1 of the ruler, snapped to a whole frame. */
export const fractionToTime = (fraction: number, animation: Pick<SetDesignAnimation, 'durationS' | 'fps'>): number => {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  const frame = Math.round(clamped * animation.durationS * animation.fps);
  return round3(Math.min(animation.durationS, frame / animation.fps));
};

export const timeToFrame = (time: number, fps: number) => Math.round(time * fps);

/** "1.25 s" style text with the frame number: "1.25 s (frame 30)". */
export const formatTime = (time: number, fps: number) => `${round3(time).toFixed(2)} s (frame ${timeToFrame(time, fps)})`;

/** The next key time after t over all tracks, or null. */
export const nextKeyTime = (animation: SetDesignAnimation, t: number): number | null => {
  const eps = 0.5 / Math.max(1, animation.fps);
  return allKeyTimes(animation).find((time) => time > t + eps) ?? null;
};

/** The previous key time before t over all tracks, or null. */
export const previousKeyTime = (animation: SetDesignAnimation, t: number): number | null => {
  const eps = 0.5 / Math.max(1, animation.fps);
  const before = allKeyTimes(animation).filter((time) => time < t - eps);
  return before.length ? before[before.length - 1] : null;
};

export type TimelineRow = {
  id: string;
  name: string;
  /** Object kind for the icon: asset primitive name, 'model', 'camera' or light type. */
  type: string;
  keys: SetDesignKeyframe[];
  /** The object is in the set but has no keys yet (shown when it is selected). */
  empty: boolean;
};

/**
 * Rows of the timeline: every object with keys, then selected objects without keys so a first
 * key can be set on them. Tracks of objects that are gone are left out.
 */
export const timelineRows = (scene: SetDesignState, selectedIds: string[]): TimelineRow[] => {
  const animation = getAnimation(scene);
  const objects = [
    ...scene.assets.map((o) => ({ id: o.id, name: o.name, type: o.kind === 'model' ? 'model' : o.primitive || 'box' })),
    ...(scene.cameras || []).map((o) => ({ id: o.id, name: o.name, type: 'camera' })),
    ...scene.lights.map((o) => ({ id: o.id, name: o.name || o.type, type: o.type })),
  ];
  const rows: TimelineRow[] = [];
  for (const object of objects) {
    const keys = animation.tracks[object.id];
    if (keys && keys.length) rows.push({ ...object, keys: sortKeys(keys), empty: false });
    else if (selectedIds.includes(object.id)) rows.push({ ...object, keys: [], empty: true });
  }
  return rows;
};

/** Marks for the ruler: about one per `target` pixels, on whole seconds or round fractions. */
export const rulerMarks = (durationS: number, widthPx: number, targetPx = 70): number[] => {
  if (!(durationS > 0) || !(widthPx > 0)) return [0];
  const wanted = Math.max(1, Math.floor(widthPx / targetPx));
  const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60, 300, 600, 1800];
  const step = steps.find((s) => durationS / s <= wanted) ?? steps[steps.length - 1];
  const marks: number[] = [];
  for (let t = 0; t <= durationS + 1e-9; t += step) marks.push(round3(t));
  return marks;
};
