// "My movements" (APP-189): camera movements the user saves with a name and prompt text, like the "My genres" chips.
// Pure functions plus a small localStorage wrapper. The storage is passed in so tests need no browser, and every
// read and write is wrapped in try/catch because the app also runs where localStorage can fail.
import type { PresetOption } from '../data/shotPresetIds.ts';

export const CUSTOM_MOVEMENTS_STORAGE_KEY = 'custom_camera_movement_presets';
export const CUSTOM_MOVEMENT_ID_PREFIX = 'custom-movement-';
export const CUSTOM_MOVEMENT_GROUP = 'My movements';
export const CUSTOM_MOVEMENT_LABEL_MAX = 40;
export const CUSTOM_MOVEMENT_PROMPT_MAX = 160;

export type CustomMovement = { id: string; label: string; prompt: string };
export type MovementPreset = PresetOption & { prompt: string; group?: string; note?: string; caveat?: string; isCustom?: boolean };
export type StorageLike = { getItem(key: string): string | null; setItem(key: string, value: string): void };

/** True for an id this feature created (a shot can store one in cameraMovementPreset). */
export const isCustomMovementId = (id: unknown): id is string => typeof id === 'string' && id.startsWith(CUSTOM_MOVEMENT_ID_PREFIX) && id.length > CUSTOM_MOVEMENT_ID_PREFIX.length;

const clean = (text: unknown) => (typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '');

const defaultStorage = (): StorageLike | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

const slugOf = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).replace(/-+$/g, '') || 'move';

/** Reads the saved movements; anything malformed is dropped and a failing storage gives an empty list. */
export const loadCustomMovements = (storage: StorageLike | null = defaultStorage()): CustomMovement[] => {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(CUSTOM_MOVEMENTS_STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: CustomMovement[] = [];
    for (const item of parsed) {
      const id = item?.id;
      const label = clean(item?.label).slice(0, CUSTOM_MOVEMENT_LABEL_MAX);
      const prompt = clean(item?.prompt).slice(0, CUSTOM_MOVEMENT_PROMPT_MAX);
      if (!isCustomMovementId(id) || seen.has(id) || !label || !prompt) continue;
      seen.add(id);
      out.push({ id, label, prompt });
    }
    return out;
  } catch {
    return [];
  }
};

/** Returns false when the list could not be saved. */
export const saveCustomMovements = (list: CustomMovement[], storage: StorageLike | null = defaultStorage()): boolean => {
  if (!storage) return false;
  try {
    storage.setItem(CUSTOM_MOVEMENTS_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
};

export type MovementValidation = { ok: true; label: string; prompt: string } | { ok: false; error: string };

export const validateCustomMovement = (labelInput: string, promptInput: string, existing: CustomMovement[]): MovementValidation => {
  const label = clean(labelInput);
  const prompt = clean(promptInput);
  if (!label) return { ok: false, error: 'Give the movement a name.' };
  if (!prompt) return { ok: false, error: 'Write the prompt text for the movement.' };
  if (label.length > CUSTOM_MOVEMENT_LABEL_MAX) return { ok: false, error: `The name can have at most ${CUSTOM_MOVEMENT_LABEL_MAX} characters.` };
  if (prompt.length > CUSTOM_MOVEMENT_PROMPT_MAX) return { ok: false, error: `The prompt text can have at most ${CUSTOM_MOVEMENT_PROMPT_MAX} characters.` };
  if (existing.some((item) => item.label.toLowerCase() === label.toLowerCase())) return { ok: false, error: 'A movement with this name already exists.' };
  return { ok: true, label, prompt };
};

/** A new id: unique in the list, and never equal to a built-in id (no built-in id starts with the prefix). */
export const makeCustomMovementId = (label: string, existing: CustomMovement[]): string => {
  const taken = new Set(existing.map((item) => item.id));
  const base = `${CUSTOM_MOVEMENT_ID_PREFIX}${slugOf(label)}`;
  let n = 1;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
};

export type AddResult = { ok: true; movement: CustomMovement; list: CustomMovement[] } | { ok: false; error: string };

export const addCustomMovement = (label: string, prompt: string, storage: StorageLike | null = defaultStorage()): AddResult => {
  const existing = loadCustomMovements(storage);
  const checked = validateCustomMovement(label, prompt, existing);
  if (checked.ok === false) return { ok: false, error: checked.error };
  const movement: CustomMovement = { id: makeCustomMovementId(checked.label, existing), label: checked.label, prompt: checked.prompt };
  const list = [...existing, movement];
  if (!saveCustomMovements(list, storage)) return { ok: false, error: 'Could not save: the browser storage is not available.' };
  return { ok: true, movement, list };
};

export const removeCustomMovement = (id: string, storage: StorageLike | null = defaultStorage()): CustomMovement[] => {
  const list = loadCustomMovements(storage).filter((item) => item.id !== id);
  saveCustomMovements(list, storage);
  return list;
};

/** Built-ins first, then the custom ones in the group "My movements". */
export const mergedMovementPresets = <T extends PresetOption & { prompt: string; group?: string }>(builtIn: ReadonlyArray<T>, custom: ReadonlyArray<CustomMovement>): Array<T | MovementPreset> => [
  ...builtIn,
  ...custom.map((item): MovementPreset => ({ id: item.id, label: item.label, prompt: item.prompt, group: CUSTOM_MOVEMENT_GROUP, isCustom: true })),
];

/** The preset for an id, or undefined when the id is unknown (for example a custom movement that was removed). */
export const resolveMovementPreset = <T extends { id: string }>(presetId: string | undefined, merged: ReadonlyArray<T>): T | undefined =>
  presetId ? merged.find((preset) => preset.id === presetId) : undefined;
