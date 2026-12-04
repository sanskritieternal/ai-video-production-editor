// "Import from D:" on a Library tab (APP-252, mockups 10a, 10b, 10c, 10e). The old generator folder was read once into the Library;
// this reads it again for one tab and says, item by item, what it would add and what differs, so the user chooses. Nothing is
// written until the user ticks items and applies; an item edited or made in the app is never replaced without its own tick.
// Pure functions over the bundle the folder reader builds (importers.ts) and the Library's items, so they run under node's test runner.

import type { ImportBundle } from './importers.ts';
import type { ScriptGenStore } from './store.ts';
import type { ExtraDefinition, ImportCounts, Niche, ScriptGenSettings, StyleVariation, Structure, VisualStyle } from './types.ts';
import { NICHE_SECTIONS } from './types.ts';

export type ReimportKind = 'niches' | 'structures' | 'styles' | 'extras';

/** The folder an earlier import read (newest first), or the fallback. The record of the built-in seed ("Built into the app") is not a folder, so a path is needed: a drive letter, a share or a slash. */
export const rememberedFolder = (imports: Array<{ folder: string }>, fallback: string): string => {
  const real = imports.map((record) => record.folder.trim()).find((folder) => /^([A-Za-z]:[\\/]|\\\\|\/)/.test(folder));
  return real || fallback;
};

export const REIMPORT_KINDS: Array<{ kind: ReimportKind; label: string; what: string }> = [
  { kind: 'niches', label: 'Niches', what: 'niches' },
  { kind: 'structures', label: 'Structures', what: 'structures' },
  { kind: 'styles', label: 'Visual styles', what: 'visual styles and variation types' },
  { kind: 'extras', label: 'Extras', what: 'extras' },
];

export type ReimportStatus =
  /** Not in the Library. */
  | 'new'
  /** In the Library with the same content. */
  | 'same'
  /** In the Library, different from D:, and not edited in the app. */
  | 'changed'
  /** In the Library, different from D:, and edited or made in the app: taking the D: copy would throw those edits away. */
  | 'edited';

export type ReimportItem = {
  /** Unique across the plan, for the ticks. */
  key: string;
  id: string;
  name: string;
  /** 'variations' are the style variation types of the Visual styles tab. */
  type: ReimportKind | 'variations';
  status: ReimportStatus;
  /** What differs from the Library's copy, in the words of the page. Empty for a new or equal item. */
  differs: string[];
};

export type ReimportPlan = {
  kind: ReimportKind;
  items: ReimportItem[];
  counts: { new: number; same: number; changed: number; edited: number };
};

type Stampable = { id: string; name: string; origin: 'import' | 'user'; edited: boolean };
type Library = { niches: Niche[]; structures: Structure[]; styles: VisualStyle[]; extras: ExtraDefinition[]; settings: Pick<ScriptGenSettings, 'variations'> };

const IGNORED = new Set(['createdAt', 'updatedAt', 'edited', 'origin', 'sourceName']);

/** JSON with the keys sorted, so two items that hold the same content compare equal whatever order their keys were written in. */
const stable = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value as Record<string, unknown>).filter((key) => (value as Record<string, unknown>)[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${stable((value as Record<string, unknown>)[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
};

/** "alsoSuggestedFor" gives "also suggested for". */
const words = (key: string): string => key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();

/** The fields in which two items differ, named the way the page names them (a niche's sections by their headings). */
export const differingFields = (existing: object, incoming: object): string[] => {
  const a = existing as Record<string, unknown>;
  const b = incoming as Record<string, unknown>;
  const out: string[] = [];
  for (const key of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    if (IGNORED.has(key)) continue;
    if (key === 'sections' && a.sections && b.sections) {
      const sa = a.sections as Record<string, unknown>;
      const sb = b.sections as Record<string, unknown>;
      for (const section of NICHE_SECTIONS) if (stable(sa[section.key] ?? []) !== stable(sb[section.key] ?? [])) out.push(section.label);
      continue;
    }
    if (stable(a[key]) !== stable(b[key])) out.push(words(key));
  }
  return out;
};

const statusOf = (existing: Stampable | undefined, incoming: object): { status: ReimportStatus; differs: string[] } => {
  if (!existing) return { status: 'new', differs: [] };
  const differs = differingFields(existing, incoming);
  if (differs.length === 0) return { status: 'same', differs };
  return { status: existing.edited || existing.origin === 'user' ? 'edited' : 'changed', differs };
};

const planOf = (kind: ReimportKind, items: ReimportItem[]): ReimportPlan => ({
  kind,
  items,
  counts: {
    new: items.filter((item) => item.status === 'new').length,
    same: items.filter((item) => item.status === 'same').length,
    changed: items.filter((item) => item.status === 'changed').length,
    edited: items.filter((item) => item.status === 'edited').length,
  },
});

const itemsFor = <T extends Stampable>(type: ReimportItem['type'], incoming: T[], current: T[]): ReimportItem[] =>
  incoming.map((item) => {
    const { status, differs } = statusOf(current.find((existing) => existing.id === item.id), item);
    return { key: `${type}:${item.id}`, id: item.id, name: item.name, type, status, differs };
  });

/** What reading D: again would do on one tab, item by item. The Library's copy and the D: copy are compared field by field. */
export const planReimport = (kind: ReimportKind, bundle: ImportBundle, library: Library): ReimportPlan => {
  if (kind === 'niches') return planOf(kind, itemsFor('niches', bundle.niches, library.niches));
  if (kind === 'structures') return planOf(kind, itemsFor('structures', bundle.structures, library.structures));
  if (kind === 'extras') return planOf(kind, itemsFor('extras', bundle.extras, library.extras));
  const styles = itemsFor('styles', bundle.styles, library.styles);
  const variations: ReimportItem[] = bundle.variations.map((variation) => {
    const existing = library.settings.variations.find((entry) => entry.id === variation.id);
    const differs = existing ? differingFields(existing, variation) : [];
    return { key: `variations:${variation.id}`, id: variation.id, name: variation.name, type: 'variations', status: !existing ? 'new' : differs.length ? 'changed' : 'same', differs };
  });
  return planOf(kind, [...styles, ...variations]);
};

/** The items that are ticked from the start: the ones the Library does not have. Anything that differs waits for its own tick. */
export const defaultTicks = (plan: ReimportPlan): string[] => plan.items.filter((item) => item.status === 'new').map((item) => item.key);

export type ReimportResult = { counts: ImportCounts; applied: string[]; leftAlone: string[] };

/** Saves the ticked items of a plan from the bundle into the Library and notes the import in the settings. Unticked items are not touched. */
export const applyReimport = async (store: ScriptGenStore, bundle: ImportBundle, plan: ReimportPlan, ticked: string[], folder: string, now: () => string = () => new Date().toISOString()): Promise<ReimportResult> => {
  const counts: ImportCounts = { niches: 0, structures: 0, styles: 0, variations: 0, extras: 0 };
  const applied: string[] = [];
  const settings = await store.getSettings();
  const wanted = new Set(ticked);
  for (const item of plan.items) {
    if (!wanted.has(item.key) || item.status === 'same') continue;
    if (item.type === 'niches') { const next = bundle.niches.find((niche) => niche.id === item.id); if (!next) continue; await store.niches.put(next); counts.niches += 1; }
    else if (item.type === 'structures') { const next = bundle.structures.find((structure) => structure.id === item.id); if (!next) continue; await store.structures.put(next); counts.structures += 1; }
    else if (item.type === 'styles') { const next = bundle.styles.find((style) => style.id === item.id); if (!next) continue; await store.styles.put(next); counts.styles += 1; }
    else if (item.type === 'extras') { const next = bundle.extras.find((extra) => extra.id === item.id); if (!next) continue; await store.extras.put(next); counts.extras += 1; }
    else {
      const next: StyleVariation | undefined = bundle.variations.find((variation) => variation.id === item.id);
      if (!next) continue;
      settings.variations = [...settings.variations.filter((variation) => variation.id !== item.id), next];
      counts.variations += 1;
    }
    applied.push(item.name);
  }
  const leftAlone = plan.items.filter((item) => item.status !== 'same' && item.status !== 'new' && !wanted.has(item.key)).map((item) => item.name);
  settings.imports = [{ at: now(), folder, counts, skipped: leftAlone, warnings: bundle.warnings }, ...settings.imports].slice(0, 20);
  await store.saveSettings(settings);
  return { counts, applied, leftAlone };
};
