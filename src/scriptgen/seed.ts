// The Library the app ships with: a snapshot of the old generator folder (niches, structures, visual styles, extras),
// made by scripts/build-script-generator-seed.mjs. It is written once, the first time the Library is opened and nothing was
// ever imported, so a fresh install is not blank. Items the user already made stay as they are (the import never overwrites
// an item that was edited or made by hand). Later imports from the old folder still work and never undo edits.
import { applyImportBundle, type ImportBundle } from './importers.ts';
import type { ScriptGenStore } from './store.ts';

export const SEED_LABEL = 'Built into the app';

const running = new WeakMap<ScriptGenStore, Promise<boolean>>();

/** Loads the built-in Library if nothing was ever imported. Returns true when it wrote anything. Several pages asking at once share one run. */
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
  const bundle = loadSeed ? await loadSeed() : ((await import('./seed/librarySeed.json')) as { default: ImportBundle }).default;
  const result = await applyImportBundle(store, bundle);
  const after = await store.getSettings();
  await store.saveSettings({ ...after, imports: [{ at: new Date().toISOString(), folder: SEED_LABEL, counts: result.counts, skipped: result.skipped, warnings: bundle.warnings }, ...after.imports].slice(0, 20) });
  return true;
};
