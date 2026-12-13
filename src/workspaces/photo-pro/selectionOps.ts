/**
 * Local selection operations on plain pixel buffers (pure, no canvas): magic
 * wand, colour range, grow and shrink. A selection is one byte per document
 * pixel (0 = not selected, 255 = fully selected); pixels are RGBA as returned
 * by getImageData.
 */
import type { Rect, SelectionMode } from './selection.ts';

export type Alpha = Uint8ClampedArray;
type Pixels = ArrayLike<number>;

const assertSize = (length: number, expected: number) => {
  if (length !== expected) throw new Error(`Pixel buffer has ${length} bytes, expected ${expected}.`);
};

/**
 * Largest difference of one channel (alpha included) between the pixel at byte
 * offset `i` and a colour. Fully transparent pixels all count as the same.
 */
const channelDistance = (data: Pixels, i: number, r: number, g: number, b: number, a: number) => {
  if (data[i + 3] === 0 && a === 0) return 0;
  return Math.max(Math.abs(data[i] - r), Math.abs(data[i + 1] - g), Math.abs(data[i + 2] - b), Math.abs(data[i + 3] - a));
};

export type MagicWandOptions = {
  /** 0–255: how far a channel may differ from the clicked pixel. */
  tolerance: number;
  /** Only pixels connected (up, down, left, right) to the clicked one. Default true. */
  contiguous?: boolean;
};

/** Selects the pixels similar to the one at (x, y). Empty when the point is outside the image. */
export function magicWand(data: Pixels, width: number, height: number, x: number, y: number, opts: MagicWandOptions): Alpha {
  assertSize(data.length, width * height * 4);
  const out = new Uint8ClampedArray(width * height);
  const sx = Math.floor(x);
  const sy = Math.floor(y);
  if (!(sx >= 0 && sy >= 0 && sx < width && sy < height)) return out;
  const tolerance = Math.max(0, Math.min(255, opts.tolerance));
  const seed = sy * width + sx;
  const [r, g, b, a] = [data[seed * 4], data[seed * 4 + 1], data[seed * 4 + 2], data[seed * 4 + 3]];
  const similar = (p: number) => channelDistance(data, p * 4, r, g, b, a) <= tolerance;
  if (opts.contiguous === false) {
    for (let p = 0; p < out.length; p += 1) if (similar(p)) out[p] = 255;
    return out;
  }
  // Flood fill; every pixel enters the stack at most once.
  const stack = new Int32Array(width * height);
  let top = 0;
  const visit = (p: number) => {
    if (out[p] || !similar(p)) return;
    out[p] = 255;
    stack[top] = p;
    top += 1;
  };
  visit(seed);
  while (top > 0) {
    top -= 1;
    const p = stack[top];
    const px = p % width;
    if (px > 0) visit(p - 1);
    if (px < width - 1) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p < out.length - width) visit(p + width);
  }
  return out;
}

export const parseHexColour = (value: string): [number, number, number] | null => {
  const m = String(value ?? '').trim().replace(/^#/, '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
};

/**
 * Selects a colour anywhere in the image. Within half the fuzziness a pixel is
 * fully selected, from there the selection fades out and ends just past it.
 * Transparent pixels are never selected; half transparent ones only in part.
 */
export function colourRange(data: Pixels, width: number, height: number, colour: [number, number, number], fuzziness: number): Alpha {
  assertSize(data.length, width * height * 4);
  const out = new Uint8ClampedArray(width * height);
  const limit = Math.max(0, Math.min(255, fuzziness));
  const full = limit / 2;
  const [r, g, b] = colour;
  for (let p = 0; p < out.length; p += 1) {
    const i = p * 4;
    const alpha = data[i + 3];
    if (!alpha) continue;
    const distance = Math.max(Math.abs(data[i] - r), Math.abs(data[i + 1] - g), Math.abs(data[i + 2] - b));
    if (distance > limit) continue;
    const strength = distance <= full ? 1 : (limit + 1 - distance) / (limit + 1 - full);
    out[p] = Math.round(strength * alpha);
  }
  return out;
}

/**
 * Squared Euclidean distance from every pixel to the nearest pixel where
 * `isTarget` is true (Felzenszwalb & Huttenlocher), in linear time.
 */
function squaredDistance(width: number, height: number, isTarget: (p: number) => boolean): Float64Array {
  const FAR = (width + height) * (width + height);
  const dist = new Float64Array(width * height);
  // columns: distance along y
  for (let x = 0; x < width; x += 1) {
    let run = FAR;
    for (let y = 0; y < height; y += 1) {
      const p = y * width + x;
      run = isTarget(p) ? 0 : run + 1;
      dist[p] = run;
    }
    run = FAR;
    for (let y = height - 1; y >= 0; y -= 1) {
      const p = y * width + x;
      run = isTarget(p) ? 0 : run + 1;
      const d = Math.min(dist[p], run);
      dist[p] = d >= FAR ? FAR * FAR : d * d;
    }
  }
  // rows: lower envelope of the parabolas
  const f = new Float64Array(width);
  const v = new Int32Array(width);
  const z = new Float64Array(width + 1);
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) f[x] = dist[row + x];
    let k = 0;
    v[0] = 0;
    z[0] = -Infinity;
    z[1] = Infinity;
    for (let q = 1; q < width; q += 1) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k -= 1;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k += 1;
      v[k] = q;
      z[k] = s;
      z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < width; q += 1) {
      while (z[k + 1] < q) k += 1;
      dist[row + q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  }
  return dist;
}

/** A radius reaches pixels whose centre is within it, with half a pixel of slack so that corners stay round. */
const reach = (radius: number) => (radius + 0.5) * (radius + 0.5);
const SELECTED = 128;

/** Expands the selection by `radius` px (round corners). Existing soft values are kept. */
export function growSelectionAlpha(mask: Alpha, width: number, height: number, radius: number): Alpha {
  assertSize(mask.length, width * height);
  const out = new Uint8ClampedArray(mask);
  const r = Math.round(radius);
  if (r <= 0 || !mask.some((value) => value >= SELECTED)) return out;
  const dist = squaredDistance(width, height, (p) => mask[p] >= SELECTED);
  const limit = reach(r);
  for (let p = 0; p < out.length; p += 1) if (dist[p] <= limit) out[p] = 255;
  return out;
}

/**
 * Contracts the selection by `radius` px. The edge of the image does not count
 * as outside, so a selection touching it stays there.
 */
export function shrinkSelectionAlpha(mask: Alpha, width: number, height: number, radius: number): Alpha {
  assertSize(mask.length, width * height);
  const out = new Uint8ClampedArray(mask);
  const r = Math.round(radius);
  if (r <= 0 || !mask.some((value) => value < SELECTED)) return out;
  const dist = squaredDistance(width, height, (p) => mask[p] < SELECTED);
  const limit = reach(r);
  for (let p = 0; p < out.length; p += 1) if (dist[p] <= limit) out[p] = 0;
  return out;
}

/** Combines a new selection with the existing one, like the canvas composite modes do for shapes. */
export function combineAlpha(previous: Alpha | null, next: Alpha, mode: SelectionMode): Alpha {
  if (!previous || mode === 'new') return next;
  assertSize(previous.length, next.length);
  const out = new Uint8ClampedArray(next.length);
  for (let p = 0; p < out.length; p += 1) {
    const a = previous[p];
    const b = next[p];
    if (mode === 'add') out[p] = Math.round(b + (a * (255 - b)) / 255);
    else if (mode === 'subtract') out[p] = Math.round((a * (255 - b)) / 255);
    else out[p] = Math.round((a * b) / 255);
  }
  return out;
}

/** Exact bounds of everything selected at least faintly; null when nothing is. */
export function alphaBounds(mask: Alpha, width: number, height: number, threshold = 8): Rect | null {
  assertSize(mask.length, width * height);
  let minX = width; let minY = height; let maxX = -1; let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (mask[y * width + x] < threshold) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      maxY = y;
    }
  }
  return maxX < 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/**
 * Border: turns the selection into a ring of `ringWidth` px centred on its
 * edge (half outside, half inside, like Select > Modify > Border).
 */
export function borderSelectionAlpha(mask: Alpha, width: number, height: number, ringWidth: number): Alpha {
  assertSize(mask.length, width * height);
  const total = Math.max(1, Math.round(ringWidth));
  const outside = Math.ceil(total / 2);
  const inside = total - outside;
  const outer = growSelectionAlpha(mask, width, height, outside);
  const inner = shrinkSelectionAlpha(mask, width, height, inside);
  const out = new Uint8ClampedArray(mask.length);
  for (let p = 0; p < out.length; p += 1) {
    const inOuter = outer[p] >= SELECTED;
    const inInner = inner[p] >= SELECTED;
    out[p] = inOuter && !inInner ? 255 : 0;
  }
  return out;
}

/**
 * Smooth: rounds corners and drops specks. Grows then shrinks by `radius` to
 * close small holes, then shrinks and grows to remove isolated bits.
 */
export function smoothSelectionAlpha(mask: Alpha, width: number, height: number, radius: number): Alpha {
  assertSize(mask.length, width * height);
  const r = Math.round(radius);
  const solid = new Uint8ClampedArray(mask.length);
  for (let p = 0; p < solid.length; p += 1) solid[p] = mask[p] >= SELECTED ? 255 : 0;
  if (r <= 0) return solid;
  const closed = shrinkSelectionAlpha(growSelectionAlpha(solid, width, height, r), width, height, r);
  return growSelectionAlpha(shrinkSelectionAlpha(closed, width, height, r), width, height, r);
}

export type TonalRange = 'shadows' | 'midtones' | 'highlights' | 'custom';
export const TONAL_RANGES: Record<Exclude<TonalRange, 'custom'>, [number, number]> = {
  shadows: [0, 85],
  midtones: [86, 170],
  highlights: [171, 255],
};

/** Rec. 709 luma of an RGB pixel, 0..255. */
const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * Selects by brightness (shadows, midtones, highlights or a custom low..high).
 * Inside the range a pixel is fully selected; `softness` (0..255) fades it out
 * over that many brightness levels on each side. Transparent pixels are never
 * selected, half transparent ones only in part.
 */
export function luminosityRange(data: Pixels, width: number, height: number, low: number, high: number, softness = 0): Alpha {
  assertSize(data.length, width * height * 4);
  const out = new Uint8ClampedArray(width * height);
  const lo = Math.max(0, Math.min(255, Math.min(low, high)));
  const hi = Math.max(0, Math.min(255, Math.max(low, high)));
  const soft = Math.max(0, Math.min(255, softness));
  for (let p = 0; p < out.length; p += 1) {
    const i = p * 4;
    const alpha = data[i + 3];
    if (!alpha) continue;
    const l = luma(data[i], data[i + 1], data[i + 2]);
    let strength = 1;
    if (l < lo) strength = soft > 0 ? 1 - (lo - l) / soft : 0;
    else if (l > hi) strength = soft > 0 ? 1 - (l - hi) / soft : 0;
    if (strength > 0) out[p] = Math.round(strength * alpha);
  }
  return out;
}

/**
 * Grow (radius > 0) or shrink (radius < 0) a 0..255 alpha mask by |radius| px
 * (square structuring element, separable min/max filter). Used by layer masks.
 */
export function morphMask(alpha: Uint8ClampedArray, width: number, height: number, radius: number): Uint8ClampedArray {
  const r = Math.round(Math.abs(radius));
  if (!r) return alpha.slice();
  const grow = radius > 0;
  const pick = grow ? Math.max : Math.min;
  const tmp = new Uint8ClampedArray(alpha.length);
  const out = new Uint8ClampedArray(alpha.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let v = grow ? 0 : 255;
      for (let k = Math.max(0, x - r); k <= Math.min(width - 1, x + r); k += 1) v = pick(v, alpha[y * width + k]);
      tmp[y * width + x] = v;
    }
  }
  for (let x = 0; x < width; x += 1) {
    for (let y = 0; y < height; y += 1) {
      let v = grow ? 0 : 255;
      for (let k = Math.max(0, y - r); k <= Math.min(height - 1, y + r); k += 1) v = pick(v, tmp[k * width + x]);
      out[y * width + x] = v;
    }
  }
  return out;
}
