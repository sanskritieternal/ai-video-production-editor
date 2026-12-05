/** The edge softness the HQ export passes to FFmpeg's colorkey filter (electron/ffmpeg-handler.js). */
export const COLOR_KEY_BLEND = 0.08;

export type ColorKey = { color: string; tolerance: number };

const HEX = /^#[0-9a-f]{6}$/i;

export const isUsableColorKey = (key: ColorKey | null | undefined): key is ColorKey => Boolean(key && HEX.test(String(key.color || '')));

/**
 * Makes the key colour transparent in place, the way the export does it: the distance in RGB (0 to 1) below the tolerance is clear,
 * and it fades back in over the blend width.
 */
export const applyColorKeyToImageData = (imageData: { data: Uint8ClampedArray }, key: ColorKey) => {
  if (!isUsableColorKey(key)) return;
  const value = Number.parseInt(key.color.slice(1), 16);
  const kr = (value >> 16) & 255;
  const kg = (value >> 8) & 255;
  const kb = value & 255;
  const wanted = Number(key.tolerance);
  const similarity = Number.isFinite(wanted) ? Math.min(1, Math.max(0.01, wanted)) : 0.28;
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - kr;
    const dg = data[i + 1] - kg;
    const db = data[i + 2] - kb;
    const distance = Math.sqrt((dr * dr + dg * dg + db * db) / (3 * 255 * 255));
    const alpha = Math.min(1, Math.max(0, (distance - similarity) / COLOR_KEY_BLEND));
    if (alpha < 1) data[i + 3] = Math.round(data[i + 3] * alpha);
  }
};
