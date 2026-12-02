import type { CueOverride, PictureRef, PlacedVisual, ReelVisual } from './visuals.ts';

/**
 * The pictures a reel can show (plan 33, phase 2): files the user adds, and photographs of a website page taken by the desktop app
 * (electron/site-capture.js). Pure code: the page keeps the list; this module checks what comes in and turns it into what the render needs.
 */

export type ReelPicture = {
  id: string;
  name: string;
  mime: string;
  bytes: Uint8Array;
  /** A data address for the preview and the thumbnail. */
  url: string;
  source: 'file' | 'site';
  /** Whether the reel uses it. A picture the user added starts ticked; a photograph of a site starts unticked, the user ticks what they may use. */
  on: boolean;
  width?: number;
  height?: number;
};

export const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const MAX_PICTURES = 12;
export const MAX_PICTURE_BYTES = 12 * 1024 * 1024;

export const SITE_PICTURE_RIGHTS_NOTICE = 'The pictures on a website belong to its owner. Photograph a page, and use its pictures in an ad, only if you own the site or have permission to use what is on it.';

/** A sentence for the first problem with a file the user picked, or null when it can be used. */
export const checkPictureFile = (file: { name: string; type: string; size: number }, already: number): string | null => {
  if (already >= MAX_PICTURES) return `A reel can use at most ${MAX_PICTURES} pictures. Remove one first.`;
  if (!(PICTURE_TYPES as readonly string[]).includes(file.type)) return `“${file.name}” is not a PNG, JPEG or WebP picture.`;
  if (file.size <= 0) return `“${file.name}” is empty.`;
  if (file.size > MAX_PICTURE_BYTES) return `“${file.name}” is too big (over ${MAX_PICTURE_BYTES / 1024 / 1024} MB).`;
  return null;
};

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};
export const base64ToBytes = (base64: string): Uint8Array => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

let counter = 0;
const nextId = (prefix: string) => { counter += 1; return `${prefix}-${Date.now().toString(36)}-${counter}`; };

export const pictureFromBytes = (name: string, mime: string, bytes: Uint8Array, source: ReelPicture['source'], size?: { width?: number; height?: number }): ReelPicture => ({
  id: nextId(source), name, mime, bytes, url: `data:${mime};base64,${bytesToBase64(bytes)}`, source, on: source === 'file', ...(size?.width ? { width: size.width } : {}), ...(size?.height ? { height: size.height } : {}),
});

type Captured = { name: string; mime: string; base64: string; width?: number; height?: number };

/** The photographs the main process took, as unticked pictures (room is left for the pictures already in the list). */
export const sitePicturesFromCapture = (captured: Captured[], already: number): ReelPicture[] =>
  captured.slice(0, Math.max(0, MAX_PICTURES - already)).filter((c) => (PICTURE_TYPES as readonly string[]).includes(c.mime) && c.base64)
    .map((c) => pictureFromBytes(c.name, c.mime, base64ToBytes(c.base64), 'site', c));

/** The ticked pictures, as the planner wants them. */
export const pictureRefs = (pictures: ReelPicture[]): PictureRef[] => pictures.filter((picture) => picture.on).map((picture) => ({ id: picture.id, label: picture.name }));

/** The visuals with the bytes of their pictures, for the render request. */
export const visualsForRender = (visuals: ReelVisual[], pictures: ReelPicture[]): Array<ReelVisual & { bytes?: Uint8Array }> =>
  visuals.map((visual) => (visual.kind === 'picture' ? { ...visual, bytes: pictures.find((picture) => picture.id === visual.id)?.bytes } : visual));

/** Drops cue choices for pictures that are gone or unticked. */
export const prunedOverrides = (overrides: Record<string, CueOverride>, pictures: ReelPicture[]): Record<string, CueOverride> =>
  Object.fromEntries(Object.entries(overrides).filter(([id]) => pictures.some((picture) => picture.id === id && picture.on)));

/** The picture a placed visual shows, if any. */
export const pictureOf = (placed: PlacedVisual, pictures: ReelPicture[]): ReelPicture | undefined => pictures.find((picture) => picture.id === placed.visual.id);
