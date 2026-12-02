// What the Library detail pages say about an item: which runs use it and which look lines a style offers.
// Plain functions only (they run under node's test runner).

import { combineLookLine } from './beatChecks.ts';
import type { Run, StyleVariation, VisualStyle } from './types.ts';

export type RunUse = { id: string; name: string };
export type UseKind = 'niche' | 'structure' | 'style';

const same = (a: string | undefined | null, b: string): boolean => (a ?? '').trim().toLowerCase() === b.trim().toLowerCase();

/** Runs that use a Library item: by what the brief names, or by the copy the run took when it started. Newest first. */
export const runsUsing = (runs: Run[], kind: UseKind, id: string): RunUse[] =>
  runs
    .filter((run) => {
      if (kind === 'niche') return same(run.brief?.niche, id) || same(run.snapshots?.niche?.id, id);
      if (kind === 'structure') return same(run.brief?.structure, id) || same(run.snapshots?.structure?.id, id);
      return same(run.styleId, id) || same(run.snapshots?.style?.id, id);
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((run) => ({ id: run.id, name: run.name }));

export type VariationOption = { id: string; name: string; changes: string; words: string; line: string; written: boolean };

/**
 * The variations a style offers, each with its look line. The line is the one the style file wrote for that style when
 * there is one; otherwise the style's own line with the variation's words added.
 */
export const variationOptions = (style: Pick<VisualStyle, 'line' | 'variationIds' | 'variationLines'>, variations: StyleVariation[]): VariationOption[] =>
  variations
    .filter((variation) => style.variationIds.includes(variation.id))
    .map((variation) => {
      const written = style.variationLines?.[variation.id]?.trim() || '';
      return { id: variation.id, name: variation.name, changes: variation.changes, words: variation.words, line: written || combineLookLine(style.line, variation.words), written: Boolean(written) };
    });
