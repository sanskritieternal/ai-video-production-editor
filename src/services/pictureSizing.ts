// SD and HD pictures, and the list of pictures sent to the Upscale page for 8K (Project Setup, "Final picture size").
// No picture model makes SD or 8K, so the pictures are made at the model's size and changed afterwards: SD and HD shrink the
// picture here (free, on this computer); 8K goes to the Upscale page, which shows the cost before anything runs.

export type FinalPictureSize = 'asMade' | 'SD' | 'HD' | '8K';

export const isFinalPictureSize = (value: unknown): value is FinalPictureSize => value === 'asMade' || value === 'SD' || value === 'HD' || value === '8K';

/** The longest side of a picture, in pixels. SD is 854 x 480 for a 16:9 picture, HD is 1280 x 720. */
export const LONG_EDGE: Readonly<Record<'SD' | 'HD', number>> = { SD: 854, HD: 1280 };

export type PictureSize = { width: number; height: number };

/** The size a picture shrinks to. A picture that is already that small or smaller keeps its size (it is never made larger). */
export const shrunkSize = (source: PictureSize, target: 'SD' | 'HD'): PictureSize => {
  const width = Math.max(1, Math.round(source.width));
  const height = Math.max(1, Math.round(source.height));
  const longest = Math.max(width, height);
  const limit = LONG_EDGE[target];
  if (longest <= limit) return { width, height };
  const scale = limit / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
};

export type ProjectPicture = { name: string; url: string };

/** Every picture of the project once: the reference pictures and the storyboard pictures (shot picture, start and end frames). */
export const projectPictures = (
  references: Array<{ name?: string; imageUrl?: string | null }>,
  shots: Array<{ shot: number; imageUrl?: string | null; startFrameUrl?: string | null; endFrameUrl?: string | null }>,
): ProjectPicture[] => {
  const seen = new Set<string>();
  const out: ProjectPicture[] = [];
  const add = (name: string, url?: string | null) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    out.push({ name, url });
  };
  references.forEach((reference, index) => add(reference.name || `Reference ${index + 1}`, reference.imageUrl));
  shots.forEach((shot) => {
    add(`Shot ${shot.shot} picture`, shot.imageUrl);
    add(`Shot ${shot.shot} start frame`, shot.startFrameUrl);
    add(`Shot ${shot.shot} end frame`, shot.endFrameUrl);
  });
  return out;
};

export const describeFinalSize = (size: FinalPictureSize): string => {
  switch (size) {
    case 'SD': return 'SD: the longest side is 854 pixels';
    case 'HD': return 'HD: the longest side is 1280 pixels';
    case '8K': return '8K: the pictures go to the Upscale page, which shows the cost first';
    default: return 'as the picture model made them';
  }
};
