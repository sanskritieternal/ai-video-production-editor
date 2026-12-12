/**
 * Keyframe animation for the set design scene (APP-718). Pure functions only: the data lives in
 * `SetDesignState.animation`, one track of keys per object id. Each key carries only the channels
 * it sets (position, rotation, scale, camera lens, light power); a channel holds its first value
 * before the first key and its last value after the last key, and travels between two keys that
 * carry it with the easing of the earlier key. Rotation is interpolated per Euler axis, as a
 * 3D program's graph editor does, so a turn of 360 degrees is a full turn.
 *
 * Values are stored in three.js space (the same as the object); the commands in
 * builderCommands.ts convert from the Blender convention the agents speak.
 */
import type {
  SetDesignAnimation,
  SetDesignAsset,
  SetDesignCameraObject,
  SetDesignKeyframe,
  SetDesignLight,
  SetDesignState,
  SetDesignTransform,
} from '../types';

export type KeyEasing = NonNullable<SetDesignKeyframe['easing']>;
export const KEY_EASINGS: KeyEasing[] = ['linear', 'smooth', 'step'];
export const MAX_KEYS_PER_TRACK = 2000;
export const MAX_DURATION_S = 3600;

export type Pose = {
  position?: SetDesignTransform;
  rotation?: SetDesignTransform;
  scale?: SetDesignTransform;
  lensMm?: number;
  power?: number;
};

export type KeyInput = Omit<SetDesignKeyframe, 'id'> & { id?: string };

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const round3 = (value: number) => Math.round(value * 1000) / 1000;
const vec = (value: unknown): SetDesignTransform | undefined => {
  if (!value || typeof value !== 'object') return undefined;
  const v = value as Partial<SetDesignTransform>;
  if (!finite(v.x) || !finite(v.y) || !finite(v.z)) return undefined;
  return { x: v.x, y: v.y, z: v.z };
};

export const DEFAULT_ANIMATION: SetDesignAnimation = { durationS: 5, fps: 24, tracks: {} };

export const sortKeys = (keys: SetDesignKeyframe[]) => [...keys].sort((a, b) => a.time - b.time);

const cleanKey = (raw: unknown, index: number): SetDesignKeyframe | null => {
  if (!raw || typeof raw !== 'object') return null;
  const k = raw as Partial<SetDesignKeyframe>;
  if (!finite(k.time) || k.time < 0) return null;
  const key: SetDesignKeyframe = { id: typeof k.id === 'string' && k.id ? k.id : `key-${index + 1}`, time: round3(Math.min(k.time, MAX_DURATION_S)) };
  const position = vec(k.position); if (position) key.position = position;
  const rotation = vec(k.rotation); if (rotation) key.rotation = rotation;
  const scale = vec(k.scale); if (scale) key.scale = scale;
  if (finite(k.lensMm) && k.lensMm > 0) key.lensMm = k.lensMm;
  if (finite(k.power) && k.power >= 0) key.power = k.power;
  if (k.easing && KEY_EASINGS.includes(k.easing)) key.easing = k.easing;
  const hasChannel = key.position || key.rotation || key.scale || key.lensMm !== undefined || key.power !== undefined;
  return hasChannel ? key : null;
};

/** Bring a stored animation into the current shape; broken keys are dropped, never thrown on. */
export const normalizeAnimation = (raw: SetDesignAnimation | null | undefined): SetDesignAnimation => {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ANIMATION, tracks: {} };
  const tracks: Record<string, SetDesignKeyframe[]> = {};
  const source = raw.tracks && typeof raw.tracks === 'object' ? raw.tracks : {};
  for (const [id, keys] of Object.entries(source).slice(0, 500)) {
    if (!Array.isArray(keys)) continue;
    const seen = new Set<string>();
    const list = sortKeys(keys.map(cleanKey).filter((k): k is SetDesignKeyframe => !!k).filter((k) => (seen.has(k.id) ? false : (seen.add(k.id), true)))).slice(0, MAX_KEYS_PER_TRACK);
    if (list.length) tracks[id] = list;
  }
  const lastTime = Object.values(tracks).reduce((max, list) => Math.max(max, list[list.length - 1].time), 0);
  const durationS = finite(raw.durationS) && raw.durationS > 0 ? Math.min(raw.durationS, MAX_DURATION_S) : DEFAULT_ANIMATION.durationS;
  return {
    durationS: Math.max(durationS, lastTime),
    fps: finite(raw.fps) ? Math.round(Math.min(240, Math.max(1, raw.fps))) : DEFAULT_ANIMATION.fps,
    ...(raw.loop ? { loop: true } : {}),
    tracks,
  };
};

export const getAnimation = (scene: SetDesignState): SetDesignAnimation => normalizeAnimation(scene.animation);

export const hasAnimation = (scene: SetDesignState) => Object.keys(getAnimation(scene).tracks).length > 0;

const ease = (easing: KeyEasing | undefined, u: number) => {
  if (easing === 'step') return 0;
  if (easing === 'linear') return u;
  return u * u * (3 - 2 * u);
};

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const lerpVec = (a: SetDesignTransform, b: SetDesignTransform, u: number): SetDesignTransform => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u) });

/** Value of one channel at time t, or undefined when no key carries the channel. */
const sampleChannel = <T>(keys: SetDesignKeyframe[], t: number, pick: (key: SetDesignKeyframe) => T | undefined, mix: (a: T, b: T, u: number) => T): T | undefined => {
  const carrying = keys.filter((key) => pick(key) !== undefined);
  if (!carrying.length) return undefined;
  if (t <= carrying[0].time) return pick(carrying[0]);
  const last = carrying[carrying.length - 1];
  if (t >= last.time) return pick(last);
  for (let i = 0; i < carrying.length - 1; i += 1) {
    const a = carrying[i];
    const b = carrying[i + 1];
    if (t >= a.time && t < b.time) {
      const u = (t - a.time) / Math.max(1e-9, b.time - a.time);
      return mix(pick(a)!, pick(b)!, ease(a.easing, u));
    }
  }
  return pick(last);
};

/** The pose of a track at time t (only the channels the track animates). */
export const samplePose = (keys: SetDesignKeyframe[] | undefined, t: number): Pose => {
  if (!keys || !keys.length) return {};
  const sorted = sortKeys(keys);
  const pose: Pose = {};
  const position = sampleChannel(sorted, t, (k) => k.position, lerpVec); if (position) pose.position = position;
  const rotation = sampleChannel(sorted, t, (k) => k.rotation, lerpVec); if (rotation) pose.rotation = rotation;
  const scale = sampleChannel(sorted, t, (k) => k.scale, lerpVec); if (scale) pose.scale = scale;
  const lensMm = sampleChannel(sorted, t, (k) => k.lensMm, lerp); if (lensMm !== undefined) pose.lensMm = lensMm;
  const power = sampleChannel(sorted, t, (k) => k.power, lerp); if (power !== undefined) pose.power = power;
  return pose;
};

/** Time after loop handling: with loop on, time wraps around the duration. */
export const effectiveTime = (animation: SetDesignAnimation, t: number) => {
  const time = Math.max(0, t);
  if (animation.loop && animation.durationS > 0) return time % animation.durationS;
  return Math.min(time, animation.durationS);
};

const samePosition = (a: SetDesignTransform | undefined, b: SetDesignTransform | undefined) => (!a || !b ? a === b : a.x === b.x && a.y === b.y && a.z === b.z);

/**
 * The scene with every animated object put where the animation says at time t. Objects without a
 * track are untouched. Returns the same scene object when nothing moves.
 */
export const applyAnimationAt = (scene: SetDesignState, t: number): SetDesignState => {
  const animation = getAnimation(scene);
  const ids = Object.keys(animation.tracks);
  if (!ids.length) return scene;
  const time = effectiveTime(animation, t);
  let changed = false;
  const patch = <T extends { id: string }>(object: T, apply: (object: T, pose: Pose) => T): T => {
    const keys = animation.tracks[object.id];
    if (!keys) return object;
    const next = apply(object, samplePose(keys, time));
    if (next !== object) changed = true;
    return next;
  };
  const assets = scene.assets.map((asset) => patch<SetDesignAsset>(asset, (a, pose) => {
    const position = pose.position && !samePosition(pose.position, a.position) ? pose.position : a.position;
    const rotation = pose.rotation && !samePosition(pose.rotation, a.rotation) ? pose.rotation : a.rotation;
    const scale = pose.scale && !samePosition(pose.scale, a.scale) ? pose.scale : a.scale;
    return position === a.position && rotation === a.rotation && scale === a.scale ? a : { ...a, position, rotation, scale };
  }));
  const cameras = scene.cameras ? scene.cameras.map((camera) => patch<SetDesignCameraObject>(camera, (c, pose) => {
    const position = pose.position && !samePosition(pose.position, c.position) ? pose.position : c.position;
    const rotation = pose.rotation && !samePosition(pose.rotation, c.rotation) ? pose.rotation : c.rotation;
    const lensMm = pose.lensMm !== undefined && pose.lensMm !== c.lensMm ? pose.lensMm : c.lensMm;
    return position === c.position && rotation === c.rotation && lensMm === c.lensMm ? c : { ...c, position, rotation, lensMm };
  })) : scene.cameras;
  const lights = scene.lights.map((light) => patch<SetDesignLight>(light, (l, pose) => {
    const position = pose.position && !samePosition(pose.position, l.position) ? pose.position : l.position;
    const rotation = pose.rotation && !samePosition(pose.rotation, l.rotation) ? pose.rotation : l.rotation;
    const power = pose.power !== undefined && pose.power !== l.power ? pose.power : l.power;
    return position === l.position && rotation === l.rotation && power === l.power ? l : { ...l, ...(position ? { position } : {}), ...(rotation ? { rotation } : {}), ...(power !== undefined ? { power } : {}) };
  }));
  return changed ? { ...scene, assets, ...(cameras ? { cameras } : {}), lights } : scene;
};

export type UpsertResult = { animation: SetDesignAnimation; key: SetDesignKeyframe; replaced: boolean };

/**
 * Add a key to an object's track. A key within half a frame of an existing one is merged into it
 * (new channels win), so setting the same moment twice never stacks keys.
 */
export const upsertKeyframe = (animation: SetDesignAnimation, objectId: string, input: KeyInput, makeId: (prefix: string) => string): UpsertResult => {
  if (!finite(input.time) || input.time < 0) throw new Error('A keyframe needs a time of 0 seconds or more.');
  const time = round3(Math.min(input.time, MAX_DURATION_S));
  const keys = animation.tracks[objectId] || [];
  const tolerance = 0.5 / Math.max(1, animation.fps);
  const existing = keys.find((key) => Math.abs(key.time - time) < tolerance);
  const channels: Partial<SetDesignKeyframe> = {};
  const position = vec(input.position); if (position) channels.position = position;
  const rotation = vec(input.rotation); if (rotation) channels.rotation = rotation;
  const scale = vec(input.scale); if (scale) channels.scale = scale;
  if (finite(input.lensMm) && input.lensMm > 0) channels.lensMm = input.lensMm;
  if (finite(input.power) && input.power >= 0) channels.power = input.power;
  if (input.easing) {
    if (!KEY_EASINGS.includes(input.easing)) throw new Error(`easing must be ${KEY_EASINGS.join(', ')}.`);
    channels.easing = input.easing;
  }
  if (!channels.position && !channels.rotation && !channels.scale && channels.lensMm === undefined && channels.power === undefined) {
    throw new Error('A keyframe needs at least one value: location, rotation, scale, lensMm or power.');
  }
  let key: SetDesignKeyframe;
  let list: SetDesignKeyframe[];
  if (existing) {
    key = { ...existing, ...channels };
    list = keys.map((entry) => (entry.id === existing.id ? key : entry));
  } else {
    if (keys.length >= MAX_KEYS_PER_TRACK) throw new Error(`A track holds at most ${MAX_KEYS_PER_TRACK} keys.`);
    key = { id: input.id && !keys.some((entry) => entry.id === input.id) ? input.id : makeId('key'), time, ...channels };
    list = [...keys, key];
  }
  const sorted = sortKeys(list);
  return {
    animation: { ...animation, durationS: Math.max(animation.durationS, key.time), tracks: { ...animation.tracks, [objectId]: sorted } },
    key,
    replaced: !!existing,
  };
};

export type RemoveSelector = { ids?: string[]; times?: number[]; all?: boolean };

/** Remove keys of one object. Returns how many went. An emptied track is dropped. */
export const removeKeyframes = (animation: SetDesignAnimation, objectId: string, selector: RemoveSelector): { animation: SetDesignAnimation; removed: number } => {
  const keys = animation.tracks[objectId] || [];
  if (!keys.length) return { animation, removed: 0 };
  const tolerance = 0.5 / Math.max(1, animation.fps);
  const drop = (key: SetDesignKeyframe) => !!selector.all || !!selector.ids?.includes(key.id) || !!selector.times?.some((time) => Math.abs(time - key.time) < tolerance);
  const kept = keys.filter((key) => !drop(key));
  if (kept.length === keys.length) return { animation, removed: 0 };
  const tracks = { ...animation.tracks };
  if (kept.length) tracks[objectId] = kept; else delete tracks[objectId];
  return { animation: { ...animation, tracks }, removed: keys.length - kept.length };
};

/** Move one key to another time (keeps its values). */
export const moveKeyframe = (animation: SetDesignAnimation, objectId: string, keyId: string, time: number): SetDesignAnimation => {
  const keys = animation.tracks[objectId] || [];
  if (!keys.some((key) => key.id === keyId)) throw new Error(`No keyframe ${keyId} on that object.`);
  if (!finite(time) || time < 0) throw new Error('time must be 0 seconds or more.');
  const t = round3(Math.min(time, MAX_DURATION_S));
  const tolerance = 0.5 / Math.max(1, animation.fps);
  if (keys.some((key) => key.id !== keyId && Math.abs(key.time - t) < tolerance)) throw new Error(`There is already a key at ${t} s on that object.`);
  const list = sortKeys(keys.map((key) => (key.id === keyId ? { ...key, time: t } : key)));
  return { ...animation, durationS: Math.max(animation.durationS, t), tracks: { ...animation.tracks, [objectId]: list } };
};

/** Drop the tracks of objects that no longer exist. */
export const removeTracks = (animation: SetDesignAnimation | undefined, objectIds: string[]): SetDesignAnimation | undefined => {
  if (!animation) return animation;
  const drop = new Set(objectIds);
  if (!Object.keys(animation.tracks || {}).some((id) => drop.has(id))) return animation;
  const tracks = Object.fromEntries(Object.entries(animation.tracks).filter(([id]) => !drop.has(id)));
  return { ...animation, tracks };
};

/** Sorted, unique key times over all tracks (for stepping and for the timeline ticks). */
export const allKeyTimes = (animation: SetDesignAnimation): number[] => {
  const set = new Set<number>();
  for (const keys of Object.values(animation.tracks)) for (const key of keys) set.add(round3(key.time));
  return [...set].sort((a, b) => a - b);
};

/** Times (seconds) of the frames of the animation, for rendering reference frames per frame. */
export const frameTimes = (animation: SetDesignAnimation, every = 1): number[] => {
  const step = Math.max(1, Math.round(every));
  const total = Math.floor(animation.durationS * animation.fps);
  const times: number[] = [];
  for (let frame = 0; frame <= total; frame += step) times.push(round3(frame / animation.fps));
  return times;
};
