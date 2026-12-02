import { captionEdgeFraction } from '../captionStyles/captionStylesAss.ts';
import { PROMO_SIZES, type PromoCaptionPlacement, type PromoTemplate } from './promoTypes.ts';

// Where a promo's burned-in captions go (APP-233). The captions are the Reel Maker's, placed for a bare picture; a promo draws its own text on the same
// picture, so a template may say where its captions may go. This file holds the numbers, so the export, the schema and the tests read the same ones.

/** What a template without `captions` gets: the Reel Maker's own place, the bottom edge. */
export const DEFAULT_CAPTION_PLACEMENT: PromoCaptionPlacement = { position: 'bottom' };

/** How tall a caption is allowed to be when a template's text is kept clear of it: two lines of the biggest looks that sit at the bottom or the top. */
export const CAPTION_BAND_PERCENT = 12;

/** A caption must not touch the picture's edge: less than this (in percent of the height) from it is refused. */
export const MIN_CAPTION_EDGE_PERCENT = 2;

export const promoCaptionPlacement = (template: Pick<PromoTemplate, 'captions'>): PromoCaptionPlacement => template.captions ?? DEFAULT_CAPTION_PLACEMENT;

/** The distance from the picture's edge to a bottom or top caption, in percent of the picture's height. A caption in the middle has none. */
export const captionEdgePercent = (aspect: PromoTemplate['aspect'], placement: PromoCaptionPlacement): number => {
  if (placement.position === 'middle') return 50;
  const size = PROMO_SIZES[aspect];
  return captionEdgeFraction(placement.position, size.height > size.width, placement.offset ?? 0) * 100;
};

/** The strip of the picture a caption can fill, as percent of the height from the top: `top` is above `bottom`. */
export const captionBand = (aspect: PromoTemplate['aspect'], placement: PromoCaptionPlacement, bandPercent = CAPTION_BAND_PERCENT): { top: number; bottom: number } => {
  if (placement.position === 'middle') return { top: 50 - bandPercent / 2, bottom: 50 + bandPercent / 2 };
  const edge = captionEdgePercent(aspect, placement);
  return placement.position === 'top' ? { top: edge, bottom: edge + bandPercent } : { top: 100 - edge - bandPercent, bottom: 100 - edge };
};
