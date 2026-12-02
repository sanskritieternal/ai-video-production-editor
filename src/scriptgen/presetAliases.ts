// Replacing a preset id the app does not have. A shot file may hold an id such as "golden_hour" that is not one of the app's
// lighting ids. The user picks the real app preset that stands in for it (Library > Shot presets > Replace); the choice is kept in
// the settings as an alias, and the shot step rewrites the ids with it just before the check, so the check itself stays as it is.
import {
  CAMERA_MOVEMENT_PRESETS, CAMERA_PRESET_OPTIONS, LENS_PRESET_OPTIONS, LIGHTING_PRESET_OPTIONS, SHOT_TYPE_PRESET_OPTIONS, type PresetOption,
} from '../data/shotPresetIds.ts';
import type { ShotDraft } from './types.ts';

export type PresetFieldKey = 'shotType' | 'lighting' | 'camera' | 'lens' | 'movement';

/** The five preset fields of a shot: its key in a draft, the name in the shot file, and the app's list. */
export const PRESET_FIELDS: Array<{ key: PresetFieldKey; field: string; label: string; options: PresetOption[] }> = [
  { key: 'shotType', field: 'shotTypePresetId', label: 'Shot type', options: SHOT_TYPE_PRESET_OPTIONS },
  { key: 'lighting', field: 'lightingPresetId', label: 'Lighting', options: LIGHTING_PRESET_OPTIONS },
  { key: 'camera', field: 'cameraPresetId', label: 'Camera', options: CAMERA_PRESET_OPTIONS },
  { key: 'lens', field: 'lensPresetId', label: 'Lens', options: LENS_PRESET_OPTIONS },
  { key: 'movement', field: 'cameraMovementPreset', label: 'Camera movement', options: CAMERA_MOVEMENT_PRESETS },
];

const fieldOf = (key: PresetFieldKey) => PRESET_FIELDS.find((entry) => entry.key === key)!;

/** A "custom-movement-..." id is the user's own movement, kept in the browser, so it counts as known. */
const isKnown = (key: PresetFieldKey, id: string): boolean =>
  !id || fieldOf(key).options.some((option) => option.id === id) || (key === 'movement' && /^custom-movement-\S+$/.test(id));

/** The alias of an unknown id, when it points to an id that really is in the list of that field. */
const usable = (aliases: Record<string, string> | undefined, key: PresetFieldKey, id: string): string | null => {
  const target = aliases?.[id];
  if (!target || isKnown(key, id)) return null;
  return fieldOf(key).options.some((option) => option.id === target) ? target : null;
};

/** One draft with its unknown preset ids replaced by their aliases. The same object comes back when nothing changes. */
export const aliasDraft = (draft: ShotDraft, aliases: Record<string, string> | undefined): ShotDraft => {
  if (!aliases || Object.keys(aliases).length === 0) return draft;
  let next = draft;
  for (const { key } of PRESET_FIELDS) {
    const target = usable(aliases, key, draft[key]);
    if (target !== null) next = { ...next, [key]: target };
  }
  return next;
};

/** All drafts of a run with the aliases applied. */
export const aliasDrafts = (drafts: Record<string, ShotDraft>, aliases: Record<string, string> | undefined): Record<string, ShotDraft> => {
  if (!aliases || Object.keys(aliases).length === 0) return drafts;
  return Object.fromEntries(Object.entries(drafts).map(([key, draft]) => [key, aliasDraft(draft, aliases)]));
};

export type UnknownPresetUse = { key: PresetFieldKey; field: string; label: string; id: string; runs: Array<{ runId: string; runName: string; shots: string[] }> };

/** Every preset id in the runs' shots that the app does not have, with where it is used. Ids that already have an alias are left out. */
export const unknownPresetUses = (
  runs: Array<{ id: string; name: string; shots?: { drafts: Record<string, ShotDraft> } | null }>,
  aliases: Record<string, string> | undefined,
): UnknownPresetUse[] => {
  const found = new Map<string, UnknownPresetUse>();
  for (const run of runs) {
    for (const [shotKey, draft] of Object.entries(run.shots?.drafts ?? {})) {
      for (const { key, field, label } of PRESET_FIELDS) {
        const id = (draft[key] || '').trim();
        if (!id || isKnown(key, id) || usable(aliases, key, id) !== null) continue;
        const mapKey = `${key}:${id}`;
        const use = found.get(mapKey) ?? { key, field, label, id, runs: [] };
        let entry = use.runs.find((item) => item.runId === run.id);
        if (!entry) { entry = { runId: run.id, runName: run.name, shots: [] }; use.runs.push(entry); }
        entry.shots.push(shotKey);
        found.set(mapKey, use);
      }
    }
  }
  return [...found.values()];
};

/** Adds or removes one alias, returning a new map. A target that is not an app id of any list is refused. */
export const withAlias = (aliases: Record<string, string> | undefined, from: string, to: string | null): Record<string, string> => {
  const next = { ...(aliases ?? {}) };
  if (to === null || to === '') { delete next[from]; return next; }
  if (!PRESET_FIELDS.some((entry) => entry.options.some((option) => option.id === to))) throw new Error(`"${to}" is not one of the app's preset ids.`);
  if (from === to) throw new Error('Pick a different preset than the one it replaces.');
  next[from] = to;
  return next;
};
