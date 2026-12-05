// Cleaning a scanned page before the OCR reads it (APP-141): the specks of dirt on it. Works on the pixels of a page picture (RGBA, as a
// canvas gives them), with nothing but arithmetic, so it runs under node's test runner.
//
// Measured with the app's OCR on generated pages (2026-12-06): specks took the share of wrong characters from 0.01-0.03 up to 0.6-1.3, and
// removing them brought it back to 0.01-0.2. On a page without them the same removal sometimes made the reading a little worse, so only a page
// that is clearly speckled is touched. Straightening a turned page was tried too and is left out: the OCR already copes with turns of a few
// degrees, and straightening did not read better.

export type PagePixels = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };

/** A dark patch of at most this many pixels, on its own, is a speck: at the resolution the OCR reads, a full stop or a vowel dot is larger. */
export const SPECK_PIXELS = 6;
/** A page with fewer lone specks than this for each million pixels is not speckled (a clean page of text showed about 15, a dirty one 1,200). */
export const SPECKLED_PER_MEGAPIXEL = 100;
/** A speck has no other ink within this many pixels. */
const SPECK_REACH = 3;

/** 1 for every pixel that is ink: darker than the level that best splits the page into ink and paper (Otsu's method). */
export const inkMask = (page: PagePixels): Uint8Array => {
  const { data, width, height } = page;
  const gray = new Uint8Array(width * height);
  const counts = new Array<number>(256).fill(0);
  for (let i = 0; i < gray.length; i += 1) {
    const value = (data[i * 4] * 299 + data[i * 4 + 1] * 587 + data[i * 4 + 2] * 114) / 1000 | 0;
    gray[i] = value;
    counts[value] += 1;
  }
  let total = 0;
  for (let value = 0; value < 256; value += 1) total += value * counts[value];
  let below = 0;
  let sum = 0;
  let best = 0;
  let level = 0;
  for (let value = 0; value < 256; value += 1) {
    below += counts[value];
    sum += value * counts[value];
    const above = gray.length - below;
    if (!below || !above) continue;
    const spread = below * above * (sum / below - (total - sum) / above) ** 2;
    if (spread > best) { best = spread; level = value; }
  }
  const mask = new Uint8Array(gray.length);
  if (best) for (let i = 0; i < gray.length; i += 1) mask[i] = gray[i] <= level ? 1 : 0;
  return mask;
};

/**
 * On a speckled page, paints the small patches of ink that stand alone white, in place; says how many were removed. A page with only a few
 * such patches is left exactly as it is.
 */
export const removeSpecks = (page: PagePixels, maxPixels: number = SPECK_PIXELS): number => {
  const { data, width, height } = page;
  const mask = inkMask(page);
  const seen = new Uint8Array(mask.length);
  const specks: number[][] = [];
  const small = new Uint8Array(mask.length);
  const stack: number[] = [];
  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || seen[start]) continue;
    const patch: number[] = [];
    let size = 0;
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const at = stack.pop()!;
      size += 1;
      if (size <= maxPixels) patch.push(at);
      const x = at % width;
      const y = (at - x) / width;
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (mask[next] && !seen[next]) { seen[next] = 1; stack.push(next); }
      }
    }
    if (size <= maxPixels) { specks.push(patch); for (const at of patch) small[at] = 1; }
  }
  // Ink of a letter close by means a patch may belong to it (a broken stroke, a dot): it stays.
  const lone = specks.filter((patch) => !patch.some((at) => {
    const x = at % width;
    const y = (at - x) / width;
    for (let ny = Math.max(0, y - SPECK_REACH); ny <= Math.min(height - 1, y + SPECK_REACH); ny += 1) {
      for (let nx = Math.max(0, x - SPECK_REACH); nx <= Math.min(width - 1, x + SPECK_REACH); nx += 1) if (mask[ny * width + nx] && !small[ny * width + nx]) return true;
    }
    return false;
  }));
  if (lone.length < SPECKLED_PER_MEGAPIXEL * (width * height) / 1_000_000) return 0;
  for (const patch of lone) {
    for (const at of patch) {
      // The soft edge around the speck is painted too.
      const x = at % width;
      const y = (at - x) / width;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny += 1) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx += 1) {
          const i = (ny * width + nx) * 4;
          if (mask[ny * width + nx] && !small[ny * width + nx]) continue;
          data[i] = 255; data[i + 1] = 255; data[i + 2] = 255;
        }
      }
    }
  }
  return lone.length;
};
