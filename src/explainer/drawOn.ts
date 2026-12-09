// Explainer videos (APP-157, plan 37, step 2): the draw-on reveal. A picture of a drawing (dark or coloured lines on a plain light ground) is shown as if it
// were being drawn: its ink is found, put in an order that follows the strokes, and shown a little more at every frame, with a marker pen at the front.
// No model, no video: only the picture's own pixels, so it works offline and the same way for any picture. Plain functions on pixel arrays, tested on their own.

export type Pixels = { width: number; height: number; data: Uint8ClampedArray | Uint8Array };

export type InkOptions = {
  /** The colour of the ground; found from the picture's border when it is not given. */
  background?: [number, number, number];
  /** How far a pixel's colour must be from the ground (largest difference of one channel, 0 to 255) to count as ink. */
  tolerance?: number;
};

export type RevealMap = {
  width: number;
  height: number;
  background: [number, number, number];
  /** The ink pixels (index = y * width + x) in the order they are drawn: strokes that are near each other are drawn together, parts of a stroke from where it starts outwards. */
  order: Uint32Array;
  /** For every pixel, how far through the drawing it appears (0 to 1), or -1 for ground that is never drawn. */
  time: Float32Array;
  inkPixels: number;
  /** How many separate pieces the ink falls into (a piece is a set of ink pixels that touch). */
  pieces: number;
};

const DEFAULT_TOLERANCE = 28;
/** The most the tolerance is raised for a textured ground: strokes fainter than this are still lost, but a faint stroke is less harm than a speckled border. */
const MAX_TOLERANCE = 100;
/** The outer share of each side that is looked at to measure how rough the ground is. */
const MARGIN_SHARE = 0.06;
/** A piece of ink with fewer pixels than this share of the picture is a speck of the ground's texture, not a stroke (a full stop in a 1024 by 1024 picture is about 30 pixels, this is 10). */
const SPECK_SHARE = 0.00001;
const SPECK_MIN_PIXELS = 6;

/** The colour most of the picture's border has: the ground the drawing sits on. */
export const findBackground = (image: Pixels): [number, number, number] => {
  const { width, height, data } = image;
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  const add = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    if (data[i + 3] < 128) return;
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
    bucket.count += 1; bucket.r += data[i]; bucket.g += data[i + 1]; bucket.b += data[i + 2];
    buckets.set(key, bucket);
  };
  for (let x = 0; x < width; x += 1) { add(x, 0); add(x, height - 1); }
  for (let y = 1; y < height - 1; y += 1) { add(0, y); add(width - 1, y); }
  let best: { count: number; r: number; g: number; b: number } | null = null;
  for (const bucket of buckets.values()) if (!best || bucket.count > best.count) best = bucket;
  return best ? [Math.round(best.r / best.count), Math.round(best.g / best.count), Math.round(best.b / best.count)] : [255, 255, 255];
};

/**
 * How far from the ground colour the ground itself strays (APP-544). A chalkboard from an image model has a vignette and chalk dust: on a real one 4.3
 * percent of the outer margin was further than the default tolerance from the ground colour and became 2,633 specks. The margin of a drawing is
 * normally empty, so the value that 99.5 percent of its pixels stay within, plus a little, is the least a pixel must differ to count as ink. A clean
 * ground gives the default.
 */
export const groundTolerance = (image: Pixels, background: [number, number, number]): number => {
  const { width, height, data } = image;
  const mx = Math.max(1, Math.round(width * MARGIN_SHARE));
  const my = Math.max(1, Math.round(height * MARGIN_SHARE));
  const histogram = new Uint32Array(256);
  let total = 0;
  const add = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    if (data[i + 3] < 128) return;
    histogram[Math.max(Math.abs(data[i] - background[0]), Math.abs(data[i + 1] - background[1]), Math.abs(data[i + 2] - background[2]))] += 1;
    total += 1;
  };
  for (let y = 0; y < height; y += 1) {
    const edgeRow = y < my || y >= height - my;
    for (let x = 0; x < width; x += 1) if (edgeRow || x < mx || x >= width - mx) add(x, y);
  }
  if (!total) return DEFAULT_TOLERANCE;
  let seen = 0;
  let level = 0;
  for (; level < 255; level += 1) { seen += histogram[level]; if (seen >= total * 0.995) break; }
  return Math.max(DEFAULT_TOLERANCE, Math.min(MAX_TOLERANCE, Math.ceil(level * 1.15) + 1));
};

/** Which pixels are ink: those whose colour is not the ground's (or that are see-through, the other way round: see-through pixels are ground). */
export const findInk = (image: Pixels, options: InkOptions = {}): { ink: Uint8Array; background: [number, number, number]; count: number } => {
  const { width, height, data } = image;
  const background = options.background ?? findBackground(image);
  const tolerance = options.tolerance ?? groundTolerance(image, background);
  const ink = new Uint8Array(width * height);
  let count = 0;
  for (let p = 0; p < width * height; p += 1) {
    const i = p * 4;
    if (data[i + 3] < 128) continue;
    if (Math.max(Math.abs(data[i] - background[0]), Math.abs(data[i + 1] - background[1]), Math.abs(data[i + 2] - background[2])) > tolerance) { ink[p] = 1; count += 1; }
  }
  return { ink, background, count };
};

const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/**
 * The order the ink is drawn in. The ink is split into pieces of touching pixels; the pieces are drawn in reading order (top to bottom in bands, then
 * left to right); inside a piece the drawing starts at its top-left pixel and spreads along the strokes, so a line grows from its start and a filled
 * shape fills outwards. Every ink pixel gets the same share of the time: at time u, u of the ink is on screen.
 */
export const buildRevealMap = (image: Pixels, options: InkOptions = {}): RevealMap => {
  const { width, height } = image;
  const found = findInk(image, options);
  const { ink, background } = found;
  const count = found.count;
  const time = new Float32Array(width * height).fill(-1);
  if (count === 0) return { width, height, background, order: new Uint32Array(0), time, inkPixels: 0, pieces: 0 };

  // 1. The pieces: flood fill, each piece listed in the order it was reached from its top-left pixel (a breadth-first search, so by distance along the ink).
  const seen = new Uint8Array(width * height);
  const pieces: Array<{ start: number; pixels: Uint32Array }> = [];
  const queue = new Uint32Array(count);
  for (let start = 0; start < width * height; start += 1) {
    if (!ink[start] || seen[start]) continue;
    let head = 0; let tail = 0;
    queue[tail++] = start; seen[start] = 1;
    while (head < tail) {
      const p = queue[head++];
      const x = p % width; const y = (p - x) / width;
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = x + dx; const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const q = ny * width + nx;
        if (ink[q] && !seen[q]) { seen[q] = 1; queue[tail++] = q; }
      }
    }
    pieces.push({ start, pixels: queue.slice(0, tail) });
  }

  // 1b. Specks: a piece too small to be a stroke is the ground's texture and is dropped (APP-544). Unless nothing else is left (a picture of dots).
  const speck = Math.max(SPECK_MIN_PIXELS, Math.round(width * height * SPECK_SHARE));
  const strokes = pieces.filter((piece) => piece.pixels.length >= speck);
  if (strokes.length && strokes.length < pieces.length) { pieces.length = 0; pieces.push(...strokes); }
  const kept = pieces.reduce((sum, piece) => sum + piece.pixels.length, 0);
  const order = new Uint32Array(kept);

  // 2. Reading order of the pieces: bands from the top, then from the left. A piece is placed by its first pixel (its top-left one).
  const band = Math.max(8, Math.round(height / 10));
  pieces.sort((a, b) => {
    const ay = Math.floor(Math.floor(a.start / width) / band); const by = Math.floor(Math.floor(b.start / width) / band);
    return ay - by || (a.start % width) - (b.start % width) || a.start - b.start;
  });

  // 3. One list, and the time of every pixel in it.
  let at = 0;
  for (const piece of pieces) for (let k = 0; k < piece.pixels.length; k += 1) order[at++] = piece.pixels[k];
  for (let k = 0; k < kept; k += 1) time[order[k]] = (k + 1) / kept;
  return { width, height, background, order, time, inkPixels: kept, pieces: pieces.length };
};

/** How much of the ink is on screen at time u (0 to 1). */
export const revealedCount = (map: RevealMap, u: number): number => Math.max(0, Math.min(map.inkPixels, Math.floor(u * map.inkPixels + 1e-9)));

/**
 * Where the pen is at time u: the middle of the last few pixels drawn (about one four-hundredth of the ink, at least 20), so it sits at the front of the
 * stroke and does not jump between the pixels of a thick line. Null before anything is drawn.
 */
export const penAt = (map: RevealMap, u: number): { x: number; y: number } | null => {
  const shown = revealedCount(map, u);
  if (shown === 0) return null;
  const span = Math.min(shown, Math.max(20, Math.round(map.inkPixels / 400)));
  let sx = 0; let sy = 0;
  for (let k = shown - span; k < shown; k += 1) { const p = map.order[k]; const x = p % map.width; sx += x; sy += (p - x) / map.width; }
  return { x: sx / span, y: sy / span };
};

export type DrawSpeed = 'slow' | 'normal' | 'fast';
const SPEED_FACTOR: Record<DrawSpeed, number> = { slow: 1.6, normal: 1, fast: 0.6 };

/** How long a picture takes to draw: longer for a busier picture, between 1.5 and 9 seconds, scaled by the speed the user chose. */
export const drawSeconds = (inkPixels: number, speed: DrawSpeed = 'normal'): number => {
  const base = 2 + inkPixels / 150000;
  return Math.round(Math.max(1.5, Math.min(9, base * SPEED_FACTOR[speed])) * 100) / 100;
};

export type RevealPainter = {
  width: number;
  height: number;
  /** RGBA of what is drawn so far: the ink pixels shown so far with their own colours, everything else see-through. */
  data: Uint8ClampedArray;
  /** Shows the ink up to time u. Going forward adds pixels; going back clears and starts again (so it also works for a jump). Returns how many ink pixels are shown. */
  advance: (u: number) => number;
};

/** The picture's own ink, shown a little at a time. Each call to advance only touches the pixels that appear since the one before. */
export const createRevealPainter = (image: Pixels, map: RevealMap): RevealPainter => {
  const data = new Uint8ClampedArray(image.width * image.height * 4);
  let shown = 0;
  const advance = (u: number): number => {
    const target = revealedCount(map, u);
    if (target < shown) { data.fill(0); shown = 0; }
    for (; shown < target; shown += 1) {
      const i = map.order[shown] * 4;
      data[i] = image.data[i]; data[i + 1] = image.data[i + 1]; data[i + 2] = image.data[i + 2]; data[i + 3] = 255;
    }
    return shown;
  };
  return { width: image.width, height: image.height, data, advance };
};

export type CanvasLike = { getContext: (kind: '2d') => any; width: number; height: number };

export type PenOptions = { scale?: number; body?: string; cap?: string };

/** A marker pen, its tip at (x, y), held at an angle like a hand would: drawn with vector shapes, so it is sharp at any size. */
export const drawPen = (ctx: any, x: number, y: number, options: PenOptions = {}): void => {
  const s = options.scale ?? 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-38 * Math.PI) / 180);
  ctx.scale(s, s);
  // a soft shadow under the pen
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.ellipse(8, 10, 46, 7, 0, 0, Math.PI * 2); ctx.fill();
  // the nib
  ctx.fillStyle = '#222222';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18, -6); ctx.lineTo(18, 6); ctx.closePath(); ctx.fill();
  // the body and the cap
  ctx.fillStyle = options.body ?? '#F2F2F2';
  ctx.beginPath(); ctx.roundRect(18, -8, 86, 16, 5); ctx.fill();
  ctx.fillStyle = options.cap ?? '#2563EB';
  ctx.beginPath(); ctx.roundRect(88, -9, 46, 18, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(18, -8, 116, 16, 5); ctx.stroke();
  ctx.restore();
};

/**
 * Draws one frame of the reveal into a box of the destination canvas: the ink drawn so far, scaled to the box, and the pen at its front when asked.
 * `makeCanvas` gives a scratch canvas of the picture's size (the page's and the main process's canvases differ), kept by the caller between frames.
 */
export const drawRevealFrame = (
  ctx: any,
  painter: RevealPainter,
  map: RevealMap,
  u: number,
  box: { x: number; y: number; w: number; h: number },
  scratch: CanvasLike,
  options: { pen?: boolean; penScale?: number } = {},
): void => {
  painter.advance(u);
  const sctx = scratch.getContext('2d');
  const image = sctx.createImageData(painter.width, painter.height);
  image.data.set(painter.data);
  sctx.putImageData(image, 0, 0);
  ctx.drawImage(scratch, box.x, box.y, box.w, box.h);
  if (options.pen === false || u >= 1) return;
  const pen = penAt(map, u);
  if (pen) drawPen(ctx, box.x + (pen.x / painter.width) * box.w, box.y + (pen.y / painter.height) * box.h, { scale: options.penScale ?? Math.max(0.4, box.w / 900) });
};
