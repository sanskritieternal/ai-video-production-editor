/**
 * "Upscale" hand-off from the Create pages (plan 54 stage 6, APP-511).
 *
 * No generation engine makes 8K, so a finished picture or clip can be sent to the Upscale page with the output size already set.
 * The page's picture models reach 8192 px on the long edge, so a picture goes to 8K (7680 x 4320). Its video models stop at 3840 px,
 * so a clip goes to 4K; the page would cut an 8K clip to 4K anyway, and saying so here is more honest than a button that cannot deliver.
 */
export type UpscaleSeed = { mediaId: string; preset: '8k' | '4k' };

export type UpscaleOffer = { preset: UpscaleSeed['preset']; label: string; note: string };

export const upscaleOfferFor = (kind: 'image' | 'video'): UpscaleOffer =>
  kind === 'image'
    ? { preset: '8k', label: 'Upscale to 8K', note: 'Opens the Upscale page with this picture and the 8K UHD size (7680 x 4320). It runs there and has its own cost.' }
    : { preset: '4k', label: 'Upscale to 4K', note: 'Opens the Upscale page with this clip and the 4K UHD size. The video upscalers there stop at 4K, so 8K is not offered for clips. It runs there and has its own cost.' };

export const makeUpscaleSeed = (item: { id: string; type: string }): UpscaleSeed | null =>
  item.type === 'image' || item.type === 'video' ? { mediaId: item.id, preset: upscaleOfferFor(item.type).preset } : null;
