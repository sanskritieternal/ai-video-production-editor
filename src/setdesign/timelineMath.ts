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

// ---------------------------------------------------------------------------
// Channels of a key (dope sheet) and editing a key's values directly

export type TimelineChannel = 'location' | 'rotation' | 'scale' | 'lens' | 'power';
export const TIMELINE_CHANNELS: TimelineChannel[] = ['location', 'rotation', 'scale', 'lens', 'power'];
export const CHANNEL_LABELS: Record<TimelineChannel, string> = { location: 'Location', rotation: 'Rotation', scale: 'Scale', lens: 'Focal length', power: 'Power' };

/** The key field behind each channel. */
const CHANNEL_FIELD = { location: 'position', rotation: 'rotation', scale: 'scale', lens: 'lensMm', power: 'power' } as const;

/** Which channels an object of this row type can carry (cameras: lens; lights: power; meshes and models: scale). */
export const channelsForType = (type: string): TimelineChannel[] => {
  if (type === 'camera') return ['location', 'rotation', 'lens'];
  if (['point', 'spot', 'sun', 'area', 'directional', 'ambient', 'light'].includes(type)) return ['location', 'rotation', 'power'];
  return ['location', 'rotation', 'scale'];
};

export const keyHasChannel = (key: SetDesignKeyframe, channel: TimelineChannel): boolean => key[CHANNEL_FIELD[channel]] !== undefined;

/** The channels a key sets, in the order of TIMELINE_CHANNELS. */
export const keyChannels = (key: SetDesignKeyframe): TimelineChannel[] => TIMELINE_CHANNELS.filter((channel) => keyHasChannel(key, channel));

export type ChannelRow = { channel: TimelineChannel; label: string; keys: SetDesignKeyframe[] };

/** The dope sheet lines of one object: one per channel that at least one of its keys sets. */
export const channelRows = (keys: SetDesignKeyframe[]): ChannelRow[] =>
  TIMELINE_CHANNELS
    .map((channel) => ({ channel, label: CHANNEL_LABELS[channel], keys: keys.filter((key) => keyHasChannel(key, channel)) }))
    .filter((row) => row.keys.length > 0);

export type KeyEdit = {
  position?: SetDesignKeyframe['position'];
  rotation?: SetDesignKeyframe['rotation'];
  scale?: SetDesignKeyframe['scale'];
  lensMm?: number;
  power?: number;
  easing?: SetDesignKeyframe['easing'];
  /** Channels to take out of the key. A key must keep at least one channel. */
  clear?: TimelineChannel[];
};

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isVec = (value: unknown): boolean => !!value && typeof value === 'object' && isFiniteNumber((value as { x?: unknown }).x) && isFiniteNumber((value as { y?: unknown }).y) && isFiniteNumber((value as { z?: unknown }).z);

/**
 * Change the values of one existing key: set channel values and/or take channels out. The key
 * keeps its id and time. Throws on a missing key, a value that is not a number, a lens that is
 * not above 0, a negative power, or when no channel would be left.
 */
export const editKeyChannels = (animation: SetDesignAnimation, objectId: string, keyId: string, edit: KeyEdit): SetDesignAnimation => {
  const keys = animation.tracks[objectId] || [];
  const key = keys.find((entry) => entry.id === keyId);
  if (!key) throw new Error(`No keyframe ${keyId} on that object.`);
  const next: SetDesignKeyframe = { ...key };
  for (const name of ['position', 'rotation', 'scale'] as const) {
    if (edit[name] === undefined) continue;
    if (!isVec(edit[name])) throw new Error(`${name} needs numbers for x, y and z.`);
    const v = edit[name]!;
    next[name] = { x: v.x, y: v.y, z: v.z };
  }
  if (edit.lensMm !== undefined) {
    if (!isFiniteNumber(edit.lensMm) || edit.lensMm <= 0) throw new Error('The focal length must be a number above 0.');
    next.lensMm = edit.lensMm;
  }
  if (edit.power !== undefined) {
    if (!isFiniteNumber(edit.power) || edit.power < 0) throw new Error('The power must be a number of 0 or more.');
    next.power = edit.power;
  }
  if (edit.easing !== undefined) next.easing = edit.easing;
  for (const channel of edit.clear || []) {
    if (!TIMELINE_CHANNELS.includes(channel)) throw new Error(`Unknown channel "${String(channel)}". Use ${TIMELINE_CHANNELS.join(', ')}.`);
    delete next[CHANNEL_FIELD[channel]];
  }
  if (keyChannels(next).length === 0) throw new Error('A key needs at least one channel; delete the key instead.');
  return { ...animation, tracks: { ...animation.tracks, [objectId]: keys.map((entry) => (entry.id === keyId ? next : entry)) } };
};
