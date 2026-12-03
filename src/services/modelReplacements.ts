/**
 * "This model has a newer version" (plan 49, APP-279).
 *
 * When Claude Opus 5.5 becomes 5.6, or Seedance 2.5 becomes 3, the old model is not deleted: projects that
 * saved it must still open and run. Instead the old model is marked as replaced, hidden from the pickers,
 * and the choices saved in this editor's settings are moved to the newer one.
 */
import type { ModelCapabilityRecord, ModelEntryPoint } from './modelCapabilityRegistry.ts';

export const MODEL_REPLACEMENTS_STORAGE_KEY = 'model_replacements_v1';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
export type ModelReplacement = { by: string; at: string };

const defaultStorage = (): StorageLike | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};

/** Settings that hold a chosen model by id. Project files are never rewritten here. */
export const STORED_CHOICE_KEYS = [
  'ai_model_defaults_v1',
  'local_llm_config_v1',
  'image_workspace_ui_prefs_v1',
  'video_workspace_ui_prefs_v1',
  'sound_provider_prefs_v1',
  'voice_studio_settings_v1',
] as const;

/** Property names inside those settings that hold a model id. */
const CHOICE_FIELDS = new Set(['modelId', 'model', 'image', 'video', 'voice', 'music', 'voiceModelId']);

export const readReplacements = (storage: StorageLike | null = defaultStorage()): Record<string, ModelReplacement> => {
  try {
    const parsed = JSON.parse(storage?.getItem(MODEL_REPLACEMENTS_STORAGE_KEY) || '{}');
    const result: Record<string, ModelReplacement> = {};
    for (const [key, value] of Object.entries(parsed && typeof parsed === 'object' ? parsed : {})) {
      const by = (value as ModelReplacement)?.by;
      if (typeof by === 'string' && by && by !== key) result[key] = { by, at: String((value as ModelReplacement).at || '') };
    }
    return result;
  } catch {
    return {};
  }
};

const writeReplacements = (value: Record<string, ModelReplacement>, storage: StorageLike | null) => {
  try { storage?.setItem(MODEL_REPLACEMENTS_STORAGE_KEY, JSON.stringify(value)); } catch { /* storage blocked */ }
};

/** Follows "replaced by" links to the newest model. Stops on a loop. */
export const resolveNewest = (key: string, replacements: Record<string, ModelReplacement> = readReplacements()): string => {
  const seen = new Set<string>([key]);
  let current = key;
  while (replacements[current] && !seen.has(replacements[current].by)) {
    current = replacements[current].by;
    seen.add(current);
  }
  return current;
};

export const markReplaced = (oldKey: string, newKey: string, storage: StorageLike | null = defaultStorage(), now = new Date()): { ok: true } | { ok: false; error: string } => {
  if (!oldKey || !newKey || oldKey === newKey) return { ok: false, error: 'Pick a different model as the newer version.' };
  const all = readReplacements(storage);
  if (resolveNewest(newKey, all) === oldKey || all[newKey]?.by === oldKey) return { ok: false, error: 'That model is already marked as older than this one.' };
  all[oldKey] = { by: newKey, at: now.toISOString().slice(0, 10) };
  writeReplacements(all, storage);
  return { ok: true };
};

export const clearReplaced = (oldKey: string, storage: StorageLike | null = defaultStorage()): void => {
  const all = readReplacements(storage);
  delete all[oldKey];
  writeReplacements(all, storage);
};

/** Pairs of [old id, new id] to move saved choices: one per entry point both models have, and the plain model id for text. */
export const buildIdPairs = (oldRecord: ModelCapabilityRecord, newRecord: ModelCapabilityRecord): Array<[string, string]> => {
  const pairs = new Map<string, string>();
  for (const point of Object.keys(oldRecord.aliases) as ModelEntryPoint[]) {
    const from = oldRecord.aliases[point] || [];
    const to = newRecord.aliases[point] || [];
    if (from.length && to.length) for (const id of from) pairs.set(id, to[0]);
  }
  pairs.set(oldRecord.key, newRecord.key);
  if (oldRecord.media === 'text') {
    const plain = (record: ModelCapabilityRecord) => {
      const alias = record.aliases.settings?.[0] || '';
      const prefix = `${record.provider}/`;
      return alias.startsWith(prefix) ? alias.slice(prefix.length) : '';
    };
    const from = plain(oldRecord);
    const to = plain(newRecord);
    if (from && to) pairs.set(from, to);
  }
  return [...pairs].filter(([from, to]) => from && to && from !== to);
};

const rewrite = (node: unknown, map: ReadonlyMap<string, string>, counter: { n: number }): unknown => {
  if (Array.isArray(node)) return node.map((item) => rewrite(item, map, counter));
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) {
      if (CHOICE_FIELDS.has(key) && typeof value === 'string' && map.has(value)) { out[key] = map.get(value); counter.n += 1; }
      else out[key] = rewrite(value, map, counter);
    }
    return out;
  }
  return node;
};

/** Moves saved choices from old ids to new ones. Returns how many were moved. Anything that does not parse is left alone. */
export const rewriteStoredChoices = (pairs: ReadonlyArray<readonly [string, string]>, storage: (StorageLike & { getItem: (k: string) => string | null }) | null = defaultStorage()): { changed: number; keys: string[] } => {
  const map = new Map(pairs.map(([from, to]) => [from, to] as const));
  let changed = 0;
  const keys: string[] = [];
  if (!storage || !map.size) return { changed, keys };
  for (const storageKey of STORED_CHOICE_KEYS) {
    const raw = storage.getItem(storageKey);
    if (!raw) continue;
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { continue; }
    const counter = { n: 0 };
    const next = rewrite(parsed, map, counter);
    if (counter.n > 0) {
      try { storage.setItem(storageKey, JSON.stringify(next)); } catch { continue; }
      changed += counter.n;
      keys.push(storageKey);
    }
  }
  return { changed, keys };
};
