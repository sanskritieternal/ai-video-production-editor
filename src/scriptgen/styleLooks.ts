/**
 * The Script Generator Library's styles as looks of a project's World page (APP-246, first step). A style of the Library is picked on the Look
 * page like a look of your own: it is copied into the project as a custom look (so the project keeps it even if the Library changes), with the
 * look line as its prompt, the style's "Keep out of the picture" as its avoid line and its sample picture as the tile, when the picture is small.
 */
import { variationOptions } from './libraryUse.ts';
import { pictureOf } from './stylePictures.ts';
import type { StyleVariation, VisualStyle } from './types.ts';

export type LibraryLook = { id: string; label: string; prompt: string; avoid?: string; imageUrl?: string };

/** A custom look id that stands for one Library style; stable, so picking the same style twice finds the copy already in the project. */
export const lookIdOfStyle = (styleId: string): string => `sg-${styleId.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

/** A sample picture this long (as a data URL) is kept on the tile; a bigger one would make the project file heavy, so the tile is plain. */
export const MAX_TILE_PICTURE_CHARS = 200_000;

export const lookFromStyle = (style: Pick<VisualStyle, 'id' | 'name' | 'line' | 'avoid' | 'samplePicture' | 'variationPictures'>): LibraryLook => {
  const picture = pictureOf(style);
  return {
    id: lookIdOfStyle(style.id),
    label: style.name,
    prompt: style.line.trim(),
    ...(style.avoid?.trim() ? { avoid: style.avoid.trim() } : {}),
    ...(picture && picture.length <= MAX_TILE_PICTURE_CHARS ? { imageUrl: picture } : {}),
  };
};

/** The styles that match the search text (name, group, summary or look line), in the Library's own order (VS-01, VS-02 ...). A style with no look line cannot be a look and is left out. */
export const searchStyles = <T extends Pick<VisualStyle, 'id' | 'name' | 'group' | 'summary' | 'line'>>(styles: T[], query: string): T[] => {
  const needle = query.trim().toLowerCase();
  return [...styles]
    .filter((style) => style.line.trim() && (!needle || `${style.id} ${style.name} ${style.group} ${style.summary} ${style.line}`.toLowerCase().includes(needle)))
    .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' }));
};

// ---- the Library's styles as presets of the image page's style picker (APP-246, second step) -----------------------------------------

export const LIBRARY_STYLE_GROUP = 'Script Generator';

export type LibraryPreset = { id: string; label: string; prompt: string; image: string; avoid?: string; group: string };

/** A soft tile with the first letters of the name, for a style that has no sample picture (an SVG as a data URL). */
export const placeholderPicture = (name: string): string => {
  const letters = (name.match(/[A-Za-z0-9]+/g) ?? []).slice(0, 2).map((word) => word[0].toUpperCase()).join('') || 'S';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><rect width="320" height="180" fill="#3b3f5c"/><text x="160" y="104" font-family="sans-serif" font-size="64" fill="#c9cdf2" text-anchor="middle">${letters}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

/** A Library style as a preset of the style picker: the same id as the custom look of the World page, its look line as the prompt. A style with no look line is not a preset. */
export const presetFromStyle = (style: Pick<VisualStyle, 'id' | 'name' | 'line' | 'avoid' | 'samplePicture' | 'variationPictures'>): LibraryPreset | null => {
  const prompt = style.line.trim();
  if (!prompt) return null;
  return {
    id: lookIdOfStyle(style.id),
    label: style.name,
    prompt,
    image: pictureOf(style) || placeholderPicture(style.name),
    ...(style.avoid?.trim() ? { avoid: style.avoid.trim() } : {}),
    group: LIBRARY_STYLE_GROUP,
  };
};

/** Every Library style that can be a preset, in the Library's order. */
export const presetsFromStyles = (styles: Array<Pick<VisualStyle, 'id' | 'name' | 'line' | 'avoid' | 'samplePicture' | 'variationPictures'>>): LibraryPreset[] =>
  [...styles].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' })).map(presetFromStyle).filter((preset): preset is LibraryPreset => Boolean(preset));

// ---- variations of a Library style, and the agent's way to name a Library look (APP-246, third step) ---------------------------------

export const LIBRARY_VARIATION_GROUP = 'Script Generator variations';

const slug = (text: string): string => text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * The id of one variation of one Library style as a look: the style's own look id, two dashes, the variation's id ("sg-vs-01--dawn-pastel").
 * A style's look id never holds two dashes in a row, so a variation id can never be the id of a style.
 */
export const variationLookId = (styleId: string, variationId: string): string => `${lookIdOfStyle(styleId)}--${slug(variationId)}`;

type VariedStyle = Pick<VisualStyle, 'id' | 'name' | 'line' | 'avoid' | 'samplePicture' | 'variationPictures' | 'variationIds' | 'variationLines'>;

export type LibraryVariationLook = LibraryLook & { styleId: string; variationId: string; variationName: string; changes: string };

/**
 * The variations a Library style offers, each as a look: the look line the style file wrote for that style and variation (else the style's own line
 * with the variation's words added, the same line the Library shows), the style's "Keep out of the picture" line, and the variation's own sample
 * picture or, when it has none, the style's. A variation with no look line is left out.
 */
export const variationLooksOf = (style: VariedStyle, variations: StyleVariation[]): LibraryVariationLook[] =>
  variationOptions(style, variations)
    .filter((option) => option.line.trim())
    .map((option) => {
      const picture = pictureOf(style, option.id) || pictureOf(style);
      return {
        id: variationLookId(style.id, option.id),
        label: `${style.name} - ${option.name}`,
        prompt: option.line.trim(),
        ...(style.avoid?.trim() ? { avoid: style.avoid.trim() } : {}),
        ...(picture && picture.length <= MAX_TILE_PICTURE_CHARS ? { imageUrl: picture } : {}),
        styleId: style.id,
        variationId: option.id,
        variationName: option.name,
        changes: option.changes,
      };
    });

/** A variation of a Library style as a preset of the image page's style picker (its own group; the same id as its look on the World page). */
export const presetFromVariation = (look: LibraryVariationLook): LibraryPreset => ({
  id: look.id,
  label: look.label,
  prompt: look.prompt,
  image: look.imageUrl || placeholderPicture(look.variationName),
  ...(look.avoid ? { avoid: look.avoid } : {}),
  group: LIBRARY_VARIATION_GROUP,
});

/**
 * Joins what the picture must not show: the text typed in "What should it avoid?" first and unchanged, then the terms of a picked style's
 * "Keep out of the picture" line that the typed text does not already say. Nothing typed and no style line gives an empty string.
 */
export const mergeAvoid = (typed: string | null | undefined, styleLine: string | null | undefined): string => {
  const own = (typed ?? '').trim();
  const fromStyle = (styleLine ?? '').split(/\s*[,;\n]\s*/).map((term) => term.trim().replace(/[.\s]+$/, '')).filter(Boolean);
  const kept: string[] = [];
  for (const term of fromStyle) {
    const lower = term.toLowerCase();
    if (own.toLowerCase().includes(lower) || kept.some((entry) => entry.toLowerCase() === lower)) continue;
    kept.push(term);
  }
  return [own, ...kept].filter(Boolean).join(', ');
};

export type LibraryLookSource = { styles: VariedStyle[]; variations: StyleVariation[] };

/** The look of the project (id, label, prompt, avoid, tile) without the variation's own bookkeeping. */
const plainLook = (look: LibraryVariationLook): LibraryLook => ({ id: look.id, label: look.label, prompt: look.prompt, ...(look.avoid ? { avoid: look.avoid } : {}), ...(look.imageUrl ? { imageUrl: look.imageUrl } : {}) });

/**
 * The Library look a reference names, or null. A reference is the look id ("sg-vs-12", a variation "sg-vs-12--dawn-pastel"), the Library's own id
 * ("VS-12", a variation "VS-12/dawn-pastel") or the exact name of a style or of a variation as the picker shows it ("Indian Miniature - Dawn Pastel"),
 * in any case. Ids are tried before names, and styles in the Library's order.
 */
export const findLibraryLook = (reference: string, source: LibraryLookSource): LibraryLook | null => {
  const key = reference.trim().toLowerCase();
  if (!key) return null;
  const ordered = [...source.styles].filter((style) => style.line.trim()).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' }));
  const wantsVariation = key.includes('--') || key.includes('/') || / - /.test(key);
  const byId = (style: VariedStyle): LibraryLook | null => {
    if (key === lookIdOfStyle(style.id) || key === style.id.trim().toLowerCase()) return lookFromStyle(style);
    return null;
  };
  const variationOf = (style: VariedStyle, byName: boolean): LibraryLook | null => {
    for (const look of variationLooksOf(style, source.variations)) {
      if (byName ? key === look.label.toLowerCase() : key === look.id || key === `${style.id}/${look.variationId}`.toLowerCase()) return plainLook(look);
    }
    return null;
  };
  for (const style of ordered) { const found = byId(style) ?? (wantsVariation ? variationOf(style, false) : null); if (found) return found; }
  for (const style of ordered) {
    if (key === style.name.trim().toLowerCase()) return lookFromStyle(style);
    const found = wantsVariation ? variationOf(style, true) : null;
    if (found) return found;
  }
  return null;
};

export type LibraryLookResolution = { lookStyleIds: string[]; customLooks: LibraryLook[]; added: string[] };

/**
 * Turns the Library looks named in a project's selected looks into looks of the project, the way the Look page does when you pick one: the look is
 * copied into customLooks under its stable id (a copy already in the project is kept as it is) and the selection names that id. An entry that is a
 * built-in look id (`builtIn`), the id of a look of the project, or no Library look at all is left alone, so the caller can still report it.
 */
export const resolveLibraryLooks = (
  world: { lookStyleIds?: string[]; customLooks?: LibraryLook[] },
  source: LibraryLookSource,
  builtIn: Iterable<string> = [],
): LibraryLookResolution => {
  const known = new Set(builtIn);
  const customLooks = [...(world.customLooks ?? [])];
  const added: string[] = [];
  const ids: string[] = [];
  for (const entry of world.lookStyleIds ?? []) {
    if (known.has(entry) || customLooks.some((look) => look.id === entry)) { ids.push(entry); continue; }
    const look = findLibraryLook(entry, source);
    if (!look) { ids.push(entry); continue; }
    if (!customLooks.some((existing) => existing.id === look.id)) { customLooks.push(look); added.push(look.label); }
    ids.push(look.id);
  }
  return { lookStyleIds: Array.from(new Set(ids)), customLooks, added };
};

export type LibraryLookListing = {
  scriptGenerator: Array<{ id: string; libraryId: string; name: string; group: string; summary: string; variations: number }>;
  scriptGeneratorTotal: number;
  variationsOf?: { style: string; id: string; variations: Array<{ id: string; name: string; changes: string }> };
};

/** What the agent sees when it asks for the Library's looks: the styles that match the search and the group (at most `limit`), and, for one style named in `style`, its variations. */
export const listLibraryLooks = (source: LibraryLookSource & { styles: Array<VariedStyle & Pick<VisualStyle, 'group' | 'summary'>> }, options: { query?: string; group?: string; style?: string; limit?: number } = {}): LibraryLookListing => {
  const group = (options.group ?? '').trim().toLowerCase();
  const matched = searchStyles(source.styles, options.query ?? '').filter((style) => !group || style.group.trim().toLowerCase() === group);
  const limit = Math.max(1, Math.min(200, Math.round(options.limit ?? 40) || 40));
  const listing: LibraryLookListing = {
    scriptGenerator: matched.slice(0, limit).map((style) => ({ id: lookIdOfStyle(style.id), libraryId: style.id, name: style.name, group: style.group, summary: style.summary, variations: style.variationIds.length })),
    scriptGeneratorTotal: matched.length,
  };
  const named = (options.style ?? '').trim().toLowerCase();
  if (named) {
    const style = source.styles.find((entry) => lookIdOfStyle(entry.id) === named || entry.id.trim().toLowerCase() === named || entry.name.trim().toLowerCase() === named);
    if (style) listing.variationsOf = { style: style.name, id: lookIdOfStyle(style.id), variations: variationLooksOf(style, source.variations).map((look) => ({ id: look.id, name: look.variationName, changes: look.changes })) };
  }
  return listing;
};
