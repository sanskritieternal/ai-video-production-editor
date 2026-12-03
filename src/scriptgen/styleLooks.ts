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
