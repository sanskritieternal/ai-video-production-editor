import { DEFAULT_FONTS, clamp01, easeBack, easeOut, unitOf, type Ctx, type ReelFrameInput } from './sceneKit.ts';

/**
 * The stage: the top of the picture, where pictures and word cards appear above the words (plan 33, phase 2). One visual is on it at a time and it
 * stays until the next one replaces it. Every look draws its words below the stage once the first visual has appeared (pushDown), so the two never
 * overlap. Same code for the preview (browser canvas) and the export (@napi-rs/canvas).
 */

/** An image that can be drawn: a browser image or a @napi-rs/canvas Image, both with a size. */
export type StageImage = { width: number; height: number };

export type StageVisual = {
  kind: 'picture' | 'word';
  /** The decoded picture of a 'picture' visual. */
  image?: StageImage;
  /** The text of a 'word' visual. */
  text?: string;
  /** Seconds on the reel's clock. The visual stays until `end`. */
  start: number;
  end: number;
};

export type StageRect = { x: number; y: number; w: number; h: number };

/** How long a visual takes to arrive, and how long the one it replaces takes to fade out. */
export const STAGE_ENTER = 0.3;
export const STAGE_LEAVE = 0.18;

/** Where the stage sits: the top of a vertical frame, the top middle of a square one, the top middle of a wide one. Clear of the platform's top band. */
export const stageRect = (width: number, height: number): StageRect => {
  if (width > height * 1.2) return { x: width * 0.25, y: height * 0.06, w: width * 0.5, h: height * 0.5 };
  if (width >= height * 0.9) return { x: width * 0.1, y: height * 0.05, w: width * 0.8, h: height * 0.4 };
  return { x: width * 0.08, y: height * 0.075, w: width * 0.84, h: height * 0.275 };
};

/** How far the stage has opened at time t (0 before the first visual, 1 a moment after it arrived), and its place. null when there is no visual. */
export const stageOpen = (input: ReelFrameInput): { rect: StageRect; p: number } | null => {
  const visuals = input.visuals;
  if (!visuals || !visuals.length) return null;
  const first = Math.min(...visuals.map((visual) => visual.start));
  const p = easeOut((input.t - first) / STAGE_ENTER);
  return { rect: stageRect(input.width, input.height), p };
};

/**
 * The middle of a block of words, moved down so that it sits below the stage once the stage has opened (and eased down while it opens).
 * `centreY` is where the look would put the block with no stage; `blockHeight` its height.
 */
export const pushDown = (input: ReelFrameInput, centreY: number, blockHeight: number): number => {
  const open = stageOpen(input);
  if (!open || open.p <= 0) return centreY;
  const gap = unitOf(input.width, input.height) * 0.05;
  const lowest = open.rect.y + open.rect.h + gap + blockHeight / 2;
  return centreY + (Math.max(centreY, lowest) - centreY) * open.p;
};

const roundRect = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
};

/** Black or white, whichever reads on this #RRGGBB colour. */
export const inkOn = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#14141a' : '#ffffff';
};

const drawPicture = (ctx: Ctx, image: StageImage, rect: StageRect) => {
  const iw = image.width || 1; const ih = image.height || 1;
  const scale = Math.max(rect.w / iw, rect.h / ih);
  const sw = rect.w / scale; const sh = rect.h / scale;
  // Cover the card; keep the top of a tall picture (a page screenshot has its headline there).
  const sx = (iw - sw) / 2; const sy = (ih - sh) * 0.2;
  ctx.drawImage(image as unknown as CanvasImageSource, sx, sy, sw, sh, rect.x, rect.y, rect.w, rect.h);
};

const drawWordCard = (ctx: Ctx, text: string, rect: StageRect, fill: string, rtl: boolean, font: string) => {
  ctx.fillStyle = fill;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = inkOn(fill);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = rtl ? 'rtl' : 'ltr';
  let size = Math.round(rect.h * 0.46);
  ctx.font = `bold ${size}px ${font}`;
  const room = rect.w * 0.86;
  const measured = ctx.measureText(text).width;
  if (measured > room) { size = Math.max(12, Math.floor(size * (room / measured))); ctx.font = `bold ${size}px ${font}`; }
  ctx.fillText(rtl ? text : text.toUpperCase(), rect.x + rect.w / 2, rect.y + rect.h / 2 + size * 0.04);
};

/**
 * Draws the pictures and word cards that are on screen at time t: the newest arrives with a small pop, the one it replaces fades out under it.
 * `accent` is the look's highlight colour (#RRGGBB), the fill of a word card.
 */
export const drawStage = (ctx: Ctx, input: ReelFrameInput, accent: string): void => {
  const visuals = input.visuals;
  if (!visuals || !visuals.length) return;
  const { t, width, height, rtl } = input;
  const unit = unitOf(width, height);
  const rect = stageRect(width, height);
  const font = input.fonts?.display ?? DEFAULT_FONTS.display;
  const live = visuals.filter((visual) => t >= visual.start && t < visual.end + STAGE_LEAVE).sort((a, b) => a.start - b.start);
  for (const visual of live) {
    const age = (t - visual.start) / STAGE_ENTER;
    const leaving = t >= visual.end;
    const alpha = leaving ? 1 - clamp01((t - visual.end) / STAGE_LEAVE) : clamp01(age * 2.5);
    if (alpha <= 0) continue;
    const pop = leaving ? 1 : 0.88 + 0.12 * easeBack(age);
    const rise = leaving ? 0 : (1 - easeOut(age)) * unit * 0.025;
    const cx = rect.x + rect.w / 2; const cy = rect.y + rect.h / 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy + rise);
    ctx.scale(pop, pop);
    ctx.translate(-cx, -cy);
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = unit * 0.04;
    ctx.shadowOffsetY = unit * 0.012;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, unit * 0.035);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.save();
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, unit * 0.035);
    ctx.clip();
    if (visual.kind === 'picture' && visual.image) drawPicture(ctx, visual.image, rect);
    else if (visual.kind === 'word' && visual.text) drawWordCard(ctx, visual.text, rect, accent, rtl, font);
    ctx.restore();
    ctx.restore();
  }
};
