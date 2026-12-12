/**
 * The live update of the Guide. A release publishes one file, guide-bundle.json, to the public site:
 * the Guide documents (the ones with the marker) and the release notes as raw text. The editor can
 * fetch it and offer a newer Guide than the one built into the installed version. Pure functions:
 * the page does the fetching, so tests run in plain Node.
 */
import { buildGuideDocs, parseChangelog, type ChangelogEntry, type GuideDoc } from './guideDocs.ts';

export const GUIDE_BUNDLE_SCHEMA = 1;
const MAX_FILES = 200;
const MAX_TOTAL_CHARS = 6_000_000; // the generated Reference pages (docs/reference) are about 1.3 MB on their own

export type GuideBundle = {
  schema: number;
  /** The app version whose release notes are newest in this bundle. */
  version: string;
  generatedAt: string;
  /** Hash of every file and the changelog; a different hash means different words. */
  hash: string;
  files: Record<string, string>;
  changelog: string;
};

/** A small stable hash (FNV-1a, 32 bit) over names and text, in sorted order. Not a security measure. */
export function hashGuideContent(files: Record<string, string>, changelog: string): string {
  let h = 0x811c9dc5;
  const feed = (text: string) => {
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    h ^= 0xff; h = Math.imul(h, 0x01000193) >>> 0;
  };
  for (const name of Object.keys(files).sort()) { feed(name); feed(files[name].replace(/\r\n/g, '\n')); }
  feed(changelog.replace(/\r\n/g, '\n'));
  return h.toString(16).padStart(8, '0');
}

/** Only the files that opted in (marker) go into a bundle; internal documents never leave the repository. */
export function makeGuideBundle(allFiles: Record<string, string>, changelog: string, generatedAt: string): GuideBundle {
  const files: Record<string, string> = {};
  for (const doc of buildGuideDocs(allFiles)) {
    const key = Object.keys(allFiles).find((path) => (path.split('/').pop() || path) === doc.file);
    if (key) files[doc.file] = allFiles[key];
  }
  const entries = parseChangelog(changelog);
  return { schema: GUIDE_BUNDLE_SCHEMA, version: entries[0]?.version ?? '0.0.0', generatedAt, hash: hashGuideContent(files, changelog), files, changelog };
}

/** Check what came over the network. Returns null for anything that is not a bundle this version understands. */
export function parseGuideBundle(raw: unknown): GuideBundle | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Partial<GuideBundle>;
  if (b.schema !== GUIDE_BUNDLE_SCHEMA) return null;
  if (typeof b.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(b.version)) return null;
  if (typeof b.generatedAt !== 'string' || typeof b.hash !== 'string' || typeof b.changelog !== 'string') return null;
  if (!b.files || typeof b.files !== 'object') return null;
  const names = Object.keys(b.files);
  if (names.length > MAX_FILES) return null;
  let total = b.changelog.length;
  for (const name of names) {
    const text = (b.files as Record<string, unknown>)[name];
    if (typeof text !== 'string' || !/^[\w.-]+\.md$/i.test(name)) return null;
    total += text.length;
  }
  if (total > MAX_TOTAL_CHARS) return null;
  // The hash is recomputed so a damaged or edited file is not shown as a newer guide.
  if (hashGuideContent(b.files as Record<string, string>, b.changelog) !== b.hash) return null;
  return b as GuideBundle;
}

export type BuiltInGuide = { version: string; hash: string };

/** A published guide is offered only when its words differ and it is not from an older release. */
export function isNewerGuide(published: GuideBundle, builtIn: BuiltInGuide): boolean {
  if (published.hash === builtIn.hash) return false;
  const a = published.version.split('.').map(Number);
  const b = builtIn.version.split('.').map(Number);
  for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] > b[i]; }
  return true;
}

export function guideFromBundle(bundle: GuideBundle): { docs: GuideDoc[]; changelog: ChangelogEntry[] } {
  return { docs: buildGuideDocs(bundle.files), changelog: parseChangelog(bundle.changelog) };
}
