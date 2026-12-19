/**
 * "Upscale" hand-off from the Create pages (plan 54, APP-510 and APP-514).
 *
 * No generation engine makes 8K, so a finished picture or clip can be sent to the Upscale page with the output size already set.
 * Pictures go to 8K (7680 x 4320). Clips go to 8K with Bria Video (up to 8K), the one video model on the Upscale page that reaches it;
 * the other video models there stop at 4K. The hand-off picks that model, and the page shows its cost before anything runs.
 */
export type UpscaleSeed = { mediaId: string; preset: '8k' | '4k'; /** Several pictures at once (Project Setup, "Send all pictures"): each is added to the queue; none runs until the user starts it. */ pictures?: Array<{ name: string; url: string }>; /** The video model to select on the Upscale page (clips only). */ videoModel?: 'bria-video' };

export type UpscaleOffer = { preset: UpscaleSeed['preset']; label: string; note: string; videoModel?: UpscaleSeed['videoModel'] };

export const upscaleOfferFor = (kind: 'image' | 'video'): UpscaleOffer =>
  kind === 'image'
    ? { preset: '8k', label: 'Upscale to 8K', note: 'Opens the Upscale page with this picture and the 8K UHD size (7680 x 4320). It runs there and has its own cost.' }
    : { preset: '8k', label: 'Upscale to 8K', videoModel: 'bria-video', note: 'Opens the Upscale page with this clip, the 8K UHD size and the Bria Video model (the one video model there that reaches 8K). It runs there, about $0.05 per second of output before any margin, and the page shows the cost first.' };

export const makeUpscaleBatchSeed = (pictures: Array<{ name: string; url: string }>): UpscaleSeed | null =>
  pictures.length === 0 ? null : { mediaId: `batch-${pictures.length}-${Date.now()}`, preset: '8k', pictures };

export const makeUpscaleSeed = (item: { id: string; type: string }): UpscaleSeed | null => {
  if (item.type !== 'image' && item.type !== 'video') return null;
  const offer = upscaleOfferFor(item.type);
  return { mediaId: item.id, preset: offer.preset, ...(offer.videoModel ? { videoModel: offer.videoModel } : {}) };
};
