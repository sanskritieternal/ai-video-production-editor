/**
 * Small pure helpers of the Library tabs (APP-252): the niche chips of "Also suggested for", the checks that must pass before a structure is saved,
 * the name of a duplicate, and where each shot preset is used in the runs.
 */
import { checkBeats } from './beatChecks.ts';
import { PRESET_FIELDS, type PresetFieldKey } from './presetAliases.ts';
import type { Beat, ShotDraft } from './types.ts';

const norm = (text: string): string => text.trim().toLowerCase();

export type NicheChip = { id: string; name: string; on: boolean; known: boolean };

/** The id a stored entry stands for: a niche id, or a niche name typed by hand (older entries); null when no niche matches. */
export const nicheIdOf = (niches: Array<{ id: string; name: string }>, entry: string): string | null => {
  const wanted = norm(entry);
  return niches.find((niche) => norm(niche.id) === wanted)?.id ?? niches.find((niche) => norm(niche.name) === wanted)?.id ?? null;
};

/** Every niche as a chip (switched on when the structure lists it), then the entries that match no niche, so nothing the file holds is hidden. */
export const suggestedNicheChips = (niches: Array<{ id: string; name: string }>, selected: string[]): NicheChip[] => {
  const on = new Set(selected.map((entry) => nicheIdOf(niches, entry)).filter((id): id is string => Boolean(id)));
  const unknown = selected.filter((entry) => entry.trim() && !nicheIdOf(niches, entry));
  return [
    ...niches.map((niche) => ({ id: niche.id, name: niche.name, on: on.has(niche.id), known: true })),
    ...[...new Set(unknown)].map((entry) => ({ id: entry, name: entry, on: true, known: false })),
  ];
};

/** The list after a chip is switched: niche ids only for known niches (a typed name becomes its id), unknown entries kept as they are. */
export const toggleSuggested = (niches: Array<{ id: string; name: string }>, selected: string[], id: string): string[] => {
  const ids = selected.map((entry) => nicheIdOf(niches, entry) ?? entry);
  const has = ids.includes(id);
  const next = has ? ids.filter((entry) => entry !== id) : [...ids, id];
  return [...new Set(next)];
};

/** The checks of a structure that fail, as the reasons a save is refused. */
export const structureSaveProblems = (beats: Beat[]): string[] => checkBeats(beats).filter((check) => !check.ok).map((check) => check.text);

/** "Name copy", then "Name copy 2" ... the first one no other entry has. */
export const copyName = (name: string, taken: string[]): string => {
  const used = new Set(taken.map(norm));
  let candidate = `${name} copy`;
  for (let n = 2; used.has(norm(candidate)); n += 1) candidate = `${name} copy ${n}`;
  return candidate;
};

export type StyleFilter = { group?: string; mineOnly?: boolean };

/** The styles the list shows: one group, and/or only the ones that are yours (made by you, or a built-in one you edited). */
export const filterStyles = <T extends { group: string; origin: string; edited?: boolean }>(styles: T[], filter: StyleFilter): T[] =>
  styles.filter((style) => (!filter.group || style.group === filter.group) && (!filter.mineOnly || style.origin === 'user' || Boolean(style.edited)));

/** The names of the styles that offer one variation, for the "Offered by" column. */
export const offeredBy = (styles: Array<{ name: string; variationIds: string[] }>, variationId: string): string[] =>
  styles.filter((style) => style.variationIds.includes(variationId)).map((style) => style.name);

export type PresetRunUse = { runId: string; runName: string; shots: number };

/** Where each preset id of one field is used: the runs whose shots hold it and how many shots. Ids no shot holds are not in the map. */
export const presetUses = (
  runs: Array<{ id: string; name: string; shots?: { drafts: Record<string, ShotDraft> } | null }>,
  key: PresetFieldKey,
): Map<string, PresetRunUse[]> => {
  const out = new Map<string, PresetRunUse[]>();
  if (!PRESET_FIELDS.some((entry) => entry.key === key)) return out;
  for (const run of runs) {
    const counts = new Map<string, number>();
    for (const draft of Object.values(run.shots?.drafts ?? {})) {
      const id = (draft as unknown as Record<string, string>)[key];
      if (typeof id === 'string' && id.trim()) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    for (const [id, shots] of counts) out.set(id, [...(out.get(id) ?? []), { runId: run.id, runName: run.name, shots }]);
  }
  return out;
};

/** "04 Juno (3 shots), Kites (1 shot)" for a table cell. */
export const describePresetUse = (uses: PresetRunUse[] | undefined, limit = 3): string => {
  if (!uses || !uses.length) return '';
  const parts = uses.slice(0, limit).map((use) => `${use.runName} (${use.shots} shot${use.shots === 1 ? '' : 's'})`);
  return uses.length > limit ? `${parts.join(', ')} and ${uses.length - limit} more` : parts.join(', ');
};
