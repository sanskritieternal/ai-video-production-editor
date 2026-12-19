// "Generations at the same time": how many pictures or clips a batch makes at once (Concept, Storyboard and Filming).
// One number for the whole app, because a provider plan counts pictures and videos together (VEO Studio sells 4, 8, 12, 16, 20 ...
// at the same time). Raise it when the plan is raised. Chained shots still run in order: see dependsOn in batchRun.ts.

export const GENERATION_LANES_KEY = 'generation_lanes_v1';
/** Every VEO Studio plan allows at least four at once; a batch that meets a limit takes lanes away by itself (batchRun.ts). */
export const GENERATION_LANES_DEFAULT = 4;
export const GENERATION_LANES_MIN = 1;
export const GENERATION_LANES_MAX = 32;
export const GENERATION_LANES_EVENT = 'generation-lanes-changed';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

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

export const setGenerationLanes = (value: number, storage: StorageLike | null = defaultStorage()): number => {
  const next = clampGenerationLanes(value);
  try { storage?.setItem(GENERATION_LANES_KEY, String(next)); } catch { /* storage unavailable */ }
  try { if (typeof window !== 'undefined') window.dispatchEvent(new Event(GENERATION_LANES_EVENT)); } catch { /* no window */ }
  return next;
};

/** For useSyncExternalStore: tells the page when the number changes here or in another window. */
export const subscribeGenerationLanes = (listener: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => { if (event.key === null || event.key === GENERATION_LANES_KEY) listener(); };
  window.addEventListener(GENERATION_LANES_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(GENERATION_LANES_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
};
