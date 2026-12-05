/** Pure helpers for the Changelog page (no Vite imports, so the tests run in plain Node). */
import type { ChangelogEntry } from './guideDocs';

export const CHANGE_KINDS = ['Added', 'Changed', 'Fixed', 'Removed', 'Other'] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];

export const changeKind = (heading: string): ChangeKind =>
  CHANGE_KINDS.find((kind) => kind.toLowerCase() === heading.trim().toLowerCase()) ?? 'Other';

/** Releases that still have something to show after the kind filter and the search words (all must match). */
export function filterChangelog(entries: ChangelogEntry[], query: string, kind: ChangeKind | 'All' = 'All'): ChangelogEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const out: ChangelogEntry[] = [];
  for (const entry of entries) {
    const release = `${entry.version} ${entry.date}`.toLowerCase();
    const groups = entry.groups
      .filter((group) => kind === 'All' || changeKind(group.heading) === kind)
      .map((group) => ({
        heading: group.heading,
        items: group.items.filter((item) => {
          const text = `${release} ${group.heading} ${item}`.toLowerCase();
          return words.every((word) => text.includes(word));
        }),
      }))
      .filter((group) => group.items.length > 0);
    if (groups.length) out.push({ ...entry, groups });
  }
  return out;
}
