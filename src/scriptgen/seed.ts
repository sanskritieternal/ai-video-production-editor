// The Library the app ships with: a snapshot of the old generator folder (niches, structures, visual styles, extras),
// made by scripts/build-script-generator-seed.mjs. It is written once, the first time the Library is opened with nothing
// in it, so a fresh install is not blank. Later imports from the old folder still work and never undo edits.
import { applyImportBundle, type ImportBundle } from './importers.ts';
import type { ScriptGenStore } from './store.ts';

export const SEED_LABEL = 'Built into the app';

const running = new WeakMap<ScriptGenStore, Promise<boolean>>();

/** Loads the built-in Library if nothing was ever imported and the Library is empty. Returns true when it wrote anything. Several pages asking at once share one run. */
export const seedLibraryIfEmpty = (store: ScriptGenStore, loadSeed?: () => Promise<ImportBundle>): Promise<boolean> => {
  const existing = running.get(store);
  if (existing) return existing;
  const job = seedNow(store, loadSeed).finally(() => { running.delete(store); });
  running.set(store, job);
  return job;
};

const seedNow = async (store: ScriptGenStore, loadSeed?: () => Promise<ImportBundle>): Promise<boolean> => {
  const settings = await store.getSettings();
  if (settings.imports.length > 0) return false;
  const [niches, structures, styles, extras] = await Promise.all([store.niches.list(), store.structures.list(), store.styles.list(), store.extras.list()]);
  if (niches.length || structures.length || styles.length || extras.length) return false;
  const bundle = loadSeed ? await loadSeed() : ((await import('./seed/librarySeed.json')) as { default: ImportBundle }).default;
  const result = await applyImportBundle(store, bundle);
  const after = await store.getSettings();
  await store.saveSettings({ ...after, imports: [{ at: new Date().toISOString(), folder: SEED_LABEL, counts: result.counts, skipped: result.skipped, warnings: bundle.warnings }, ...after.imports].slice(0, 20) });
  return true;
};
