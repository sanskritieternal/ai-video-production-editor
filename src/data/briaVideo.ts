/** Bria Video Increase Resolution (Replicate) takes a scale factor of 2 or 4 and stops at 8K (7680 x 4320). Pure, so it can be tested. */
export const BRIA_VIDEO_MODEL = 'bria/video-increase-resolution';

/** The smallest factor of the two that reaches the asked scale. */
export const briaScaleFactor = (scale?: number): 2 | 4 => ((scale ?? 2) > 2 ? 4 : 2);
