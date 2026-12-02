// Sample pictures for visual styles and their variations. Plain functions only (the browser work is in the component folder),
// so all of this runs under node's test runner. A picture is a small data URL kept on the style record.

import type { VisualStyle } from './types.ts';

/** The long side of a stored picture, in pixels. */
export const MAX_PICTURE_SIDE = 640;

/** The size a picture is shrunk to: never larger than it is, long side at most 640. */
export const fitPictureSize = (width: number, height: number, maxSide: number = MAX_PICTURE_SIDE): { width: number; height: number } => {
  const w = Math.max(1, Math.round(width) || 1);
  const h = Math.max(1, Math.round(height) || 1);
  const scale = Math.min(1, maxSide / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
};

export const isPictureUrl = (value: unknown): value is string => typeof value === 'string' && /^data:image\/[a-z0-9.+-]+;base64,/i.test(value);

type PictureFields = Pick<VisualStyle, 'samplePicture' | 'variationPictures'>;

/** The picture of the style itself (variationId empty) or of one variation, or '' when there is none. */
export const pictureOf = (style: PictureFields, variationId = ''): string => {
  const found = variationId ? style.variationPictures?.[variationId] : style.samplePicture;
  return isPictureUrl(found) ? found : '';
};

/** The style with that picture set, or removed when the url is empty. The style given is not changed. */
export const withPicture = <T extends PictureFields>(style: T, variationId: string, url: string): T => {
  const next = { ...style };
  if (!variationId) {
    if (url) next.samplePicture = url; else delete next.samplePicture;
    return next;
  }
  const pictures = { ...(style.variationPictures ?? {}) };
  if (url) pictures[variationId] = url; else delete pictures[variationId];
  if (Object.keys(pictures).length) next.variationPictures = pictures; else delete next.variationPictures;
  return next;
};

/** The edited copy with the stored pictures put back (pictures are saved on their own, not with the text). */
export const keepStoredPictures = <T extends PictureFields>(edited: T, stored: PictureFields | null | undefined): T => {
  const next = { ...edited };
  delete next.samplePicture;
  delete next.variationPictures;
  if (stored?.samplePicture) next.samplePicture = stored.samplePicture;
  if (stored?.variationPictures && Object.keys(stored.variationPictures).length) next.variationPictures = stored.variationPictures;
  return next;
};

/** How many pictures a style has (its own plus its variations'). */
export const pictureCount = (style: PictureFields): number => (pictureOf(style) ? 1 : 0) + Object.values(style.variationPictures ?? {}).filter(isPictureUrl).length;

/** The picture route that follows the app's image model: the route whose id is the model id, or null when the model has no single-picture route here (then the Gemini picture call is used). */
export const routeForImageModel = (modelId: string, routeIds: string[]): string | null => {
  const wanted = String(modelId || '').trim().toLowerCase();
  return routeIds.find((id) => id.toLowerCase() === wanted) ?? null;
};

/** An image service error comes back as raw JSON text; this turns it into one plain sentence (and says where a wrong key is changed). */
export const friendlyImageError = (raw: unknown): string => {
  const text = raw instanceof Error ? raw.message : String(raw ?? '');
  let message = text;
  try { const parsed = JSON.parse(text) as { error?: { message?: string; status?: string; details?: Array<{ reason?: string }> } }; if (parsed?.error?.message) message = parsed.error.message; if (parsed?.error?.details?.some((d) => d.reason === 'API_KEY_INVALID')) return `The image service did not accept the saved Gemini key (${message.replace(/\.$/, '')}). Check the key in the app's Settings, then press Generate again.`; } catch { /* plain text */ }
  return `The picture could not be made: ${message.slice(0, 240)}`;
};

/** The words sent to the image model: the look line (the variation's own line for a variation) plus a simple scene. */
export const samplePrompt = (lookLine: string): string => {
  const line = lookLine.trim().replace(/[.\s]+$/, '');
  return `${line ? `${line}. ` : ''}A simple sample scene.`;
};
