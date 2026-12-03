/**
 * Fal video models the user adds in the Models page (plan 49, APP-279), for the day a new version arrives
 * (Seedance 2.5 to Seedance 3, a new Kling, and so on).
 *
 * fal video models are catalog data, not code: an entry names the endpoint paths and the input fields the
 * endpoint accepts, and one generator builds every request from it. So a new version that takes the same
 * inputs as an older one is a copy of that entry with new paths. The copy is validated here, saved on this
 * computer, and merged into `FAL_VIDEO_CATALOG` when the editor starts (so it needs a restart to appear).
 *
 * This file imports no catalog code, so the catalog can import it.
 */
import type { FalVideoCatalogEntry } from './falVideoCatalog.ts';

export const USER_FAL_VIDEO_STORAGE_KEY = 'user_fal_video_models_v1';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

const defaultStorage = (): StorageLike | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};

/** A fal endpoint path such as `bytedance/seedance/v3/text-to-video`: lower-case segments, no dots-only parts, no query. */
export const isValidFalPath = (value: unknown): value is string =>
  typeof value === 'string'
  && value.length <= 120
  && /^[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9._-]*)+$/.test(value)
  && !value.split('/').some((part) => part === '.' || part === '..' || part.startsWith('.'));

export const isValidModelId = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9._-]{2,59}$/.test(value);

export type UserFalVideoInput = {
  /** The existing entry whose input fields the new model shares. */
  base: FalVideoCatalogEntry;
  id: string;
  label: string;
  textPath?: string;
  imagePath?: string;
  /** USD per second of output; falls back to the base entry's. */
  costPerSecond?: number;
  goodFor?: string;
};

export type UserFalVideoResult = { ok: true; entry: FalVideoCatalogEntry } | { ok: false; error: string };

/** Builds a new catalog entry from an older one. Nothing is sent anywhere. */
export const buildUserFalVideoEntry = (input: UserFalVideoInput, takenIds: ReadonlySet<string>): UserFalVideoResult => {
  const id = input.id.trim().toLowerCase();
  if (!isValidModelId(id)) return { ok: false, error: 'The id must be 3 to 60 characters: lower-case letters, numbers, dots, dashes (for example seedance-3-t2v-fal).' };
  if (takenIds.has(id)) return { ok: false, error: `There is already a model with the id ${id}.` };
  const label = input.label.trim();
  if (!label || label.length > 80) return { ok: false, error: 'Give the model a name of 1 to 80 characters.' };
  const textPath = input.textPath?.trim() || undefined;
  const imagePath = input.imagePath?.trim() || undefined;
  if (!textPath && !imagePath) return { ok: false, error: 'Enter at least one fal endpoint path (text-to-video or image-to-video).' };
  for (const [name, path] of [['text-to-video', textPath], ['image-to-video', imagePath]] as const) {
    if (path && !isValidFalPath(path)) return { ok: false, error: `The ${name} path is not a fal endpoint path. Use something like bytedance/seedance/v3/text-to-video, without https:// or a ? part.` };
  }
  if (input.costPerSecond !== undefined && !(Number.isFinite(input.costPerSecond) && input.costPerSecond >= 0 && input.costPerSecond <= 20)) {
    return { ok: false, error: 'The cost per second must be a number from 0 to 20 (US dollars).' };
  }
  const { base } = input;
  const entry: FalVideoCatalogEntry = {
    ...base,
    id,
    label,
    goodFor: input.goodFor?.trim().slice(0, 200) || `Added by you as a newer version of ${base.label}; same inputs as ${base.label}`,
    badge: undefined,
    paths: { ...(textPath ? { text: textPath } : {}), ...(imagePath ? { image: imagePath } : {}) },
    costPerSecond: input.costPerSecond ?? base.costPerSecond,
    userAdded: true,
    basedOn: base.id,
  };
  return { ok: true, entry };
};

const isStoredEntry = (value: any): value is FalVideoCatalogEntry =>
  value && typeof value === 'object' && isValidModelId(value.id) && typeof value.label === 'string' && value.label.length > 0
  && value.paths && typeof value.paths === 'object' && (isValidFalPath(value.paths.text) || isValidFalPath(value.paths.image))
  && (value.paths.text === undefined || isValidFalPath(value.paths.text)) && (value.paths.image === undefined || isValidFalPath(value.paths.image))
  && typeof value.imageField === 'string' && Array.isArray(value.aspectRatios) && value.aspectRatios.every((item: unknown) => typeof item === 'string')
  && Array.isArray(value.durations) && value.durations.length > 0 && value.durations.every((item: unknown) => typeof item === 'number' && Number.isFinite(item))
  && typeof value.defaultDuration === 'number' && typeof value.costPerSecond === 'number' && value.costPerSecond >= 0 && value.costPerSecond <= 20
  && value.userAdded === true;

export const readUserFalVideoEntries = (storage: StorageLike | null = defaultStorage()): FalVideoCatalogEntry[] => {
  try {
    const parsed = JSON.parse(storage?.getItem(USER_FAL_VIDEO_STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter(isStoredEntry) : [];
  } catch {
    return [];
  }
};

/** The saved entries that may join the catalog: valid, and not clashing with a built-in id or each other. */
export const loadUserFalVideoEntries = (builtIn: readonly FalVideoCatalogEntry[], storage: StorageLike | null = defaultStorage()): FalVideoCatalogEntry[] => {
  const taken = new Set(builtIn.map((entry) => entry.id));
  const result: FalVideoCatalogEntry[] = [];
  for (const entry of readUserFalVideoEntries(storage)) {
    if (taken.has(entry.id)) continue;
    taken.add(entry.id);
    result.push(entry);
  }
  return result;
};

export const saveUserFalVideoEntry = (entry: FalVideoCatalogEntry, storage: StorageLike | null = defaultStorage()): void => {
  const others = readUserFalVideoEntries(storage).filter((item) => item.id !== entry.id);
  try { storage?.setItem(USER_FAL_VIDEO_STORAGE_KEY, JSON.stringify([...others, entry])); } catch { /* storage blocked */ }
};

export const removeUserFalVideoEntry = (id: string, storage: StorageLike | null = defaultStorage()): void => {
  try { storage?.setItem(USER_FAL_VIDEO_STORAGE_KEY, JSON.stringify(readUserFalVideoEntries(storage).filter((item) => item.id !== id))); } catch { /* storage blocked */ }
};
