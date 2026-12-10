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

// ---- ruled lines -----------------------------------------------------------------------------------------------------------------
//
// The OCR takes a table with ruled borders for a picture and reads nothing inside it: on a generated page both tables were lost without a word
// (APP-141). Painting the long straight lines white first brings the cells back. Letters have no such long thin strokes.

/** A ruled line across the page is at least this share of its width, a line down the page this share of its height (at 200 dpi about 330 and 160 pixels). */
const RULE_ACROSS = 0.2;
const RULE_DOWN = 0.07;
/** A ruled line is at most this thick: a wider dark band is part of a picture and is left alone. */
const RULE_THICKNESS = 8;

/** A pixel is part of a line when it is this much darker than the paper around it, taken over a square this wide. */
const RULE_DARKER = 24;
const RULE_WINDOW = 41;

const grayOf = (page: PagePixels): Uint8Array => {
  const { data, width, height } = page;
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i += 1) gray[i] = (data[i * 4] * 299 + data[i * 4 + 1] * 587 + data[i * 4 + 2] * 114) / 1000 | 0;
  return gray;
};

/** Calls `each` for every pixel with its grey level and the average of the square around it. */
const withSurroundings = (gray: Uint8Array, width: number, height: number, window: number, each: (at: number, level: number, around: number) => void) => {
  // The sums of every rectangle from the top left, so that the average of a window is four look-ups.
  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let row = 0;
    for (let x = 0; x < width; x += 1) {
      row += gray[y * width + x];
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row;
    }
  }
  const half = window >> 1;
  for (let y = 0; y < height; y += 1) {
    const top = Math.max(0, y - half);
    const bottom = Math.min(height, y + half + 1);
    for (let x = 0; x < width; x += 1) {
      const left = Math.max(0, x - half);
      const right = Math.min(width, x + half + 1);
      const sum = sums[bottom * (width + 1) + right] - sums[top * (width + 1) + right] - sums[bottom * (width + 1) + left] + sums[top * (width + 1) + left];
      each(y * width + x, gray[y * width + x], sum / ((bottom - top) * (right - left)));
    }
  }
};

/** 1 for every pixel clearly darker than its surroundings: one level for the whole page fails on a brown page inside a white scanner margin. */
const localInkMask = (page: PagePixels): Uint8Array => {
  const mask = new Uint8Array(page.width * page.height);
  withSurroundings(grayOf(page), page.width, page.height, RULE_WINDOW, (at, level, around) => { if (level < around - RULE_DARKER) mask[at] = 1; });
  return mask;
};

/** The pixels of the long thin lines that run along `along` pixels (rows or columns), following a slightly tilted line a pixel up or down. */
const traceRules = (mask: Uint8Array, along: number, across: number, at: (a: number, c: number) => number, minimum: number): number[][] => {
  const used = new Uint8Array(mask.length);
  const rules: number[][] = [];
  const ink = (a: number, c: number) => c >= 0 && c < across && mask[at(a, c)] === 1;
  for (let c = 0; c < across; c += 1) {
    for (let a = 0; a < along; a += 1) {
      const start = at(a, c);
      // Most pixels are paper: they are passed over before anything else is looked at.
      if (!mask[start] || used[start] || (a > 0 && (ink(a - 1, c) || ink(a - 1, c - 1) || ink(a - 1, c + 1)))) continue;
      const path: number[] = [];
      let position = c;
      for (let next = a; next < along; next += 1) {
        const step = ink(next, position) ? position : ink(next, position + 1) ? position + 1 : ink(next, position - 1) ? position - 1 : -1;
        if (step < 0) break;
        position = step;
        path.push(position);
      }
      if (path.length < minimum) continue;
      const pixels: number[] = [];
      let thick = 0;
      path.forEach((middle, i) => {
        let low = middle;
        let high = middle;
        while (ink(a + i, low - 1) && middle - low <= RULE_THICKNESS) low -= 1;
        while (ink(a + i, high + 1) && high - middle <= RULE_THICKNESS) high += 1;
        // Where another line or a letter touches this one the dark run is long: that stretch is left as it is.
        if (high - low + 1 > RULE_THICKNESS) { thick += 1; return; }
        for (let v = low; v <= high; v += 1) pixels.push(at(a + i, v));
      });
      if (thick > path.length * 0.4) continue;
      for (const pixel of pixels) used[pixel] = 1;
      rules.push(pixels);
    }
  }
  return rules;
};

/**
 * On a page with a ruled grid or box (two or more long lines each way), paints those lines white, in place; says how many were removed. A page
 * without one is left exactly as it is.
 */
export const removeRules = (page: PagePixels): number => {
  const { data, width, height } = page;
  const mask = localInkMask(page);
  // The lines down the page first: a page of text has none, and then there is nothing more to look for.
  const columns = traceRules(mask, height, width, (y, x) => y * width + x, Math.round(height * RULE_DOWN));
  if (columns.length < 2) return 0;
  const rows = traceRules(mask, width, height, (x, y) => y * width + x, Math.round(width * RULE_ACROSS));
  if (rows.length < 2) return 0;
  for (const rule of [...rows, ...columns]) {
    for (const at of rule) {
      // The soft edge of the line is painted too.
      const x = at % width;
      const y = (at - x) / width;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny += 1) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx += 1) {
          const i = (ny * width + nx) * 4;
          data[i] = 255; data[i + 1] = 255; data[i + 2] = 255;
        }
      }
    }
  }
  return rows.length + columns.length;
};

// ---- dark paper ------------------------------------------------------------------------------------------------------------------
//
// The OCR splits a page into ink and paper with one level. On a yellowed page inside the white margin of a scanner that level falls between
// the margin and the paper, the whole page counts as ink and nothing is read: two real pages of a government yearbook gave no text at all.

/** A page of text is a few percent ink. When this share of a page counts as ink the paper itself is being taken for it. */
const DARK_PAPER_SHARE = 0.35;
/** A mark must be this much darker than its surroundings to be kept, and is then made this many times darker. */
const PAPER_GRAIN = 6;
const PAPER_CONTRAST = 4;

/** On a page whose paper reads as ink, makes the paper white and the marks on it dark, in place; says whether it did. */
export const flattenPaper = (page: PagePixels): boolean => {
  const { data, width, height } = page;
  const mask = inkMask(page);
  let ink = 0;
  for (const value of mask) ink += value;
  if (ink < width * height * DARK_PAPER_SHARE) return false;
  withSurroundings(grayOf(page), width, height, RULE_WINDOW, (at, level, around) => {
    const value = Math.max(0, Math.min(255, 255 - Math.max(0, around - level - PAPER_GRAIN) * PAPER_CONTRAST));
    data[at * 4] = value;
    data[at * 4 + 1] = value;
    data[at * 4 + 2] = value;
  });
  return true;
};
