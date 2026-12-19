// "Generations at the same time": how many pictures or clips a batch makes at once (Concept, Storyboard and Filming).
// One number for the whole app, because a provider plan counts pictures and videos together (VEO Studio sells 4, 8, 12, 16, 20 ...
// at the same time). Raise it when the plan is raised. Chained shots still run in order: see dependsOn in batchRun.ts.

export const GENERATION_LANES_KEY = 'generation_lanes_v1';
/** Every VEO Studio plan allows at least four at once; a batch that meets a limit takes lanes away by itself (batchRun.ts). */
export const GENERATION_LANES_DEFAULT = 4;
export const GENERATION_LANES_MIN = 1;
export const GENERATION_LANES_MAX = 32;
export const GENERATION_LANES_EVENT = 'generation-lanes-changed';

/**
 * Pictures and clips each have their own places at a provider, so each kind can have its own number (Project Setup page, plan 100).
 * A kind with no number of its own follows the shared one above. Setting the shared number clears both, so "one number for everything"
 * still works from a control that does not know about kinds.
 */
export type GenerationLaneKind = 'image' | 'video';
export const GENERATION_LANES_KIND_KEYS: Readonly<Record<GenerationLaneKind, string>> = {
  image: 'generation_lanes_image_v1',
  video: 'generation_lanes_video_v1',
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>;

const defaultStorage = (): StorageLike | null => {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
};

export const clampGenerationLanes = (value: unknown): number => {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return GENERATION_LANES_DEFAULT;
  return Math.max(GENERATION_LANES_MIN, Math.min(GENERATION_LANES_MAX, number));
};

export const getGenerationLanes = (storage: StorageLike | null = defaultStorage()): number => {
  try {
    const stored = storage?.getItem(GENERATION_LANES_KEY);
    if (stored !== null && stored !== undefined && stored !== '') return clampGenerationLanes(stored);
  } catch { /* storage unavailable */ }
  return GENERATION_LANES_DEFAULT;
};

/** The number for one kind: its own, or the shared one when it has none. */
export const getGenerationLanesFor = (kind: GenerationLaneKind, storage: StorageLike | null = defaultStorage()): number => {
  try {
    const own = storage?.getItem(GENERATION_LANES_KIND_KEYS[kind]);
    if (own !== null && own !== undefined && own !== '' && Number.isFinite(Number(own))) return clampGenerationLanes(own);
  } catch { /* storage unavailable */ }
  return getGenerationLanes(storage);
};

/** True when the kind has a number of its own (so Setup can say "own number" instead of "follows the shared one"). */
export const hasOwnGenerationLanes = (kind: GenerationLaneKind, storage: StorageLike | null = defaultStorage()): boolean => {
  try {
    const own = storage?.getItem(GENERATION_LANES_KIND_KEYS[kind]);
    return own !== null && own !== undefined && own !== '' && Number.isFinite(Number(own));
  } catch { return false; }
};

export const setGenerationLanesFor = (kind: GenerationLaneKind, value: number, storage: StorageLike | null = defaultStorage()): number => {
  const next = clampGenerationLanes(value);
  try { storage?.setItem(GENERATION_LANES_KIND_KEYS[kind], String(next)); } catch { /* storage unavailable */ }
  try { if (typeof window !== 'undefined') window.dispatchEvent(new Event(GENERATION_LANES_EVENT)); } catch { /* no window */ }
  return next;
};

export const setGenerationLanes = (value: number, storage: StorageLike | null = defaultStorage()): number => {
  const next = clampGenerationLanes(value);
  try { storage?.setItem(GENERATION_LANES_KEY, String(next)); } catch { /* storage unavailable */ }
  try { (Object.values(GENERATION_LANES_KIND_KEYS) as string[]).forEach((key) => storage?.removeItem?.(key)); } catch { /* storage unavailable */ }
  try { if (typeof window !== 'undefined') window.dispatchEvent(new Event(GENERATION_LANES_EVENT)); } catch { /* no window */ }
  return next;
};

/** For useSyncExternalStore: tells the page when the number changes here or in another window. */
export const subscribeGenerationLanes = (listener: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => { if (event.key === null || event.key === GENERATION_LANES_KEY || (Object.values(GENERATION_LANES_KIND_KEYS) as string[]).includes(event.key)) listener(); };
  window.addEventListener(GENERATION_LANES_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(GENERATION_LANES_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
};
