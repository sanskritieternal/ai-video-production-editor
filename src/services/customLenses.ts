// "My lenses" (APP-195): lenses the user saves with a name and prompt text, like "My movements" (APP-189).
// Pure functions plus a small localStorage wrapper. The storage is passed in so tests need no browser, and every
// read and write is wrapped in try/catch because the app also runs where localStorage can fail.
import type { StorageLike } from './customMovements.ts';

export const CUSTOM_LENSES_STORAGE_KEY = 'custom_camera_lens_presets';
export const CUSTOM_LENS_ID_PREFIX = 'custom-lens-';
export const CUSTOM_LENS_LABEL_MAX = 40;
export const CUSTOM_LENS_PROMPT_MAX = 160;

export type CustomLens = { id: string; label: string; prompt: string };

/** True for an id this feature created (a shot can store one in lensPresetId). */
export const isCustomLensId = (id: unknown): id is string => typeof id === 'string' && id.startsWith(CUSTOM_LENS_ID_PREFIX) && id.length > CUSTOM_LENS_ID_PREFIX.length;

const clean = (text: unknown) => (typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '');

const defaultStorage = (): StorageLike | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

const slugOf = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).replace(/-+$/g, '') || 'lens';

/** Keeps only well-formed entries (also used for the copy a project carries): the id has the prefix, the name and prompt are not empty, no id twice. */
export const cleanCustomLenses = (value: unknown): CustomLens[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: CustomLens[] = [];
  for (const item of value) {
    const id = item?.id;
    const label = clean(item?.label).slice(0, CUSTOM_LENS_LABEL_MAX);
    const prompt = clean(item?.prompt).slice(0, CUSTOM_LENS_PROMPT_MAX);
    if (!isCustomLensId(id) || seen.has(id) || !label || !prompt) continue;
    seen.add(id);
    out.push({ id, label, prompt });
  }
  return out;
};

export const loadCustomLenses = (storage: StorageLike | null = defaultStorage()): CustomLens[] => {
  if (!storage) return [];
  try {
    return cleanCustomLenses(JSON.parse(storage.getItem(CUSTOM_LENSES_STORAGE_KEY) || '[]'));
  } catch {
    return [];
  }
};

/** Returns false when the list could not be saved. */
export const saveCustomLenses = (list: CustomLens[], storage: StorageLike | null = defaultStorage()): boolean => {
  if (!storage) return false;
  try {
    storage.setItem(CUSTOM_LENSES_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
};

export type LensValidation = { ok: true; label: string; prompt: string } | { ok: false; error: string };

export const validateCustomLens = (labelInput: string, promptInput: string, existing: CustomLens[], builtInLabels: string[] = []): LensValidation => {
  const label = clean(labelInput);
  const prompt = clean(promptInput);
  if (!label) return { ok: false, error: 'Give the lens a name.' };
  if (!prompt) return { ok: false, error: 'Write the prompt text for the lens.' };
  if (label.length > CUSTOM_LENS_LABEL_MAX) return { ok: false, error: `The name can have at most ${CUSTOM_LENS_LABEL_MAX} characters.` };
  if (prompt.length > CUSTOM_LENS_PROMPT_MAX) return { ok: false, error: `The prompt text can have at most ${CUSTOM_LENS_PROMPT_MAX} characters.` };
  const lower = label.toLowerCase();
  if (existing.some((item) => item.label.toLowerCase() === lower) || builtInLabels.some((name) => name.toLowerCase() === lower)) return { ok: false, error: 'A lens with this name already exists.' };
  return { ok: true, label, prompt };
};

/** A new id: unique in the list, and never equal to a built-in id (no built-in id starts with the prefix). */
export const makeCustomLensId = (label: string, existing: CustomLens[]): string => {
  const taken = new Set(existing.map((item) => item.id));
  const base = `${CUSTOM_LENS_ID_PREFIX}${slugOf(label)}`;
  let n = 1;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
};

export type AddLensResult = { ok: true; lens: CustomLens; list: CustomLens[] } | { ok: false; error: string };

export const addCustomLens = (label: string, prompt: string, builtInLabels: string[] = [], storage: StorageLike | null = defaultStorage()): AddLensResult => {
  const existing = loadCustomLenses(storage);
  const checked = validateCustomLens(label, prompt, existing, builtInLabels);
  if (checked.ok === false) return { ok: false, error: checked.error };
  const lens: CustomLens = { id: makeCustomLensId(checked.label, existing), label: checked.label, prompt: checked.prompt };
  const list = [...existing, lens];
  if (!saveCustomLenses(list, storage)) return { ok: false, error: 'Could not save: the browser storage is not available.' };
  return { ok: true, lens, list };
};

export const removeCustomLens = (id: string, storage: StorageLike | null = defaultStorage()): CustomLens[] => {
  const list = loadCustomLenses(storage).filter((item) => item.id !== id);
  saveCustomLenses(list, storage);
  return list;
};

/** Built-ins first, then the saved lenses (they have no picture; the chips show only the name). */
export const mergedLensPresets = <T extends { id: string; label: string; prompt: string }>(builtIn: ReadonlyArray<T>, custom: ReadonlyArray<CustomLens>): Array<T | (CustomLens & { isCustom: true })> => [
  ...builtIn,
  ...custom.map((item) => ({ id: item.id, label: item.label, prompt: item.prompt, isCustom: true as const })),
];

/** What the Lens card shows for a lens: a saved lens has no picture, type or focal length, so it gets the generic picture, "My lens" and a dash (APP-201). */
export const lensCardInfo = (lens: { image?: string; type?: string; focalLength?: string }, fallbackImage: string) => ({
  image: lens.image || fallbackImage,
  type: lens.type || 'My lens',
  focal: (lens.focalLength || '').replace(/\D/g, '') || '-',
});

/** The lens id to use when a history entry is restored: its own id if that lens still exists, otherwise Auto. */
export const restoredLensId = (id: unknown, list: ReadonlyArray<{ id: string }>): string => (typeof id === 'string' && list.some((item) => item.id === id) ? id : 'auto');
