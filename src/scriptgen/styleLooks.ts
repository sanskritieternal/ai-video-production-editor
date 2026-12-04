/**
 * The Script Generator Library's styles as looks of a project's World page (APP-246, first step). A style of the Library is picked on the Look
 * page like a look of your own: it is copied into the project as a custom look (so the project keeps it even if the Library changes), with the
 * look line as its prompt, the style's "Keep out of the picture" as its avoid line and its sample picture as the tile, when the picture is small.
 */
import { pictureOf } from './stylePictures.ts';
import type { VisualStyle } from './types.ts';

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
