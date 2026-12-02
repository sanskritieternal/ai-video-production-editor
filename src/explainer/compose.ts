// Explainer videos (APP-157, plan 37, step 3): the composer. It draws a frame of the video at any time: the board, and on it the pictures of the scene
// that is on, each drawn on (src/explainer/drawOn.ts) from the moment the plan says it appears. The preview on the page and the export use this one
// function, so the video is what the preview showed. No model and no files in here: the pictures come in as pixels.
import { buildRevealMap, createRevealPainter, drawPen, drawSeconds, penAt, type DrawSpeed, type Pixels, type RevealMap, type RevealPainter } from './drawOn.ts';
import type { PlannedScene } from './scenePlan.ts';
import type { ExplainerStyle } from './styles.ts';

export type ExplainerAspect = '9:16' | '16:9';
export const EXPLAINER_SIZES: Record<ExplainerAspect, { width: number; height: number }> = {
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
};

export type Box = { x: number; y: number; w: number; h: number };

/** The key a picture is stored under: its scene and its place in the scene. */
export const pictureKey = (sceneIndex: number, pictureIndex: number): string => `${sceneIndex}-${pictureIndex}`;

/** The scene's drawings fade out over this long at its end, when another scene follows (seconds). */
export const SCENE_FADE = 0.25;
/** The time held after the last word, so the video does not stop on it (seconds). */
export const TAIL_SECONDS = 0.8;

/** How long the video is: until the last scene's narration ends, and a moment more. */
export const explainerSeconds = (plan: PlannedScene[]): number => (plan.length ? Math.round((plan[plan.length - 1].end + TAIL_SECONDS) * 1000) / 1000 : 0);

/** The board: the whole picture minus a margin for the frame, and below it the strip the captions use. */
export const boardBoxes = (aspect: ExplainerAspect, width: number, height: number): { board: Box; drawing: Box } => {
  const margin = Math.round(Math.min(width, height) * 0.035);
  const board: Box = { x: margin, y: margin, w: width - 2 * margin, h: height - 2 * margin };
  const captionShare = aspect === '9:16' ? 0.24 : 0.2;
  const pad = Math.round(Math.min(width, height) * 0.03);
  const drawing: Box = { x: board.x + pad, y: board.y + pad, w: board.w - 2 * pad, h: Math.round(board.h * (1 - captionShare)) - pad };
  return { board, drawing };
};

/** Where each of `count` pictures goes: one fills the drawing area; several stand in a column (9:16) or a row (16:9), each in an equal cell. */
export const pictureCells = (count: number, aspect: ExplainerAspect, drawing: Box): Box[] => {
  const n = Math.max(1, Math.min(3, count));
  const gap = Math.round(Math.min(drawing.w, drawing.h) * 0.03);
  if (aspect === '9:16') {
    const h = (drawing.h - gap * (n - 1)) / n;
    return Array.from({ length: n }, (_, i) => ({ x: drawing.x, y: drawing.y + i * (h + gap), w: drawing.w, h }));
  }
  const w = (drawing.w - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => ({ x: drawing.x + i * (w + gap), y: drawing.y, w, h: drawing.h }));
};

/** The largest box of the picture's own shape that fits in the cell, centred in it. */
export const fitBox = (cell: Box, pictureWidth: number, pictureHeight: number): Box => {
  const scale = Math.min(cell.w / pictureWidth, cell.h / pictureHeight);
  const w = pictureWidth * scale;
  const h = pictureHeight * scale;
  return { x: cell.x + (cell.w - w) / 2, y: cell.y + (cell.h - h) / 2, w, h };
};

type Drawn = { pixels: Pixels; map: RevealMap; painter: RevealPainter; scratch: any; seconds: number };

export type ExplainerPictures = Record<string, Pixels | undefined>;
export type MakeCanvas = (width: number, height: number) => any;

export type ExplainerOptions = {
  plan: PlannedScene[];
  style: ExplainerStyle;
  aspect: ExplainerAspect;
  width: number;
  height: number;
  pictures: ExplainerPictures;
  speed?: DrawSpeed;
  /** Gives a scratch canvas of a size; the page's and the main process's canvases differ. */
  makeCanvas: MakeCanvas;
  pen?: boolean;
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const drawBoard = (ctx: any, style: ExplainerStyle, board: Box, width: number, height: number) => {
  ctx.fillStyle = style.frameColour;
  ctx.fillRect(0, 0, width, height);
  const radius = Math.round(Math.min(board.w, board.h) * 0.02);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = Math.round(radius * 1.2); ctx.shadowOffsetY = Math.round(radius * 0.4);
  ctx.fillStyle = style.boardColour;
  ctx.beginPath(); ctx.roundRect(board.x, board.y, board.w, board.h, radius); ctx.fill();
  ctx.restore();
  drawBoardMarkings(ctx, style, board, radius, width, height);
  ctx.strokeStyle = style.rimColour; ctx.lineWidth = Math.max(2, Math.round(radius * 0.35));
  ctx.beginPath(); ctx.roundRect(board.x, board.y, board.w, board.h, radius); ctx.stroke();
};

/** What is printed or worn on the board itself, under the drawings: ruled lines, a vignette, a grid, a tray. The same at every frame. */
const drawBoardMarkings = (ctx: any, style: ExplainerStyle, board: Box, radius: number, width: number, height: number) => {
  const unit = Math.min(board.w, board.h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(board.x, board.y, board.w, board.h, radius); ctx.clip();
  if (style.board === 'notebook') {
    // ruled lines across the page, and a margin line a little in from the left
    const gap = board.h / 26;
    ctx.strokeStyle = style.lineColour; ctx.lineWidth = Math.max(1, unit * 0.0016);
    for (let y = board.y + gap * 2; y < board.y + board.h; y += gap) { ctx.beginPath(); ctx.moveTo(board.x, y); ctx.lineTo(board.x + board.w, y); ctx.stroke(); }
    const margin = board.x + board.w * (board.w > board.h ? 0.07 : 0.12);
    ctx.strokeStyle = style.accentColour; ctx.lineWidth = Math.max(1.5, unit * 0.0026);
    ctx.beginPath(); ctx.moveTo(margin, board.y); ctx.lineTo(margin, board.y + board.h); ctx.stroke();
  } else if (style.board === 'parchment') {
    // old paper: darker towards the edges, lighter in the middle
    const centre = { x: board.x + board.w / 2, y: board.y + board.h / 2 };
    const gradient = ctx.createRadialGradient(centre.x, centre.y, unit * 0.2, centre.x, centre.y, Math.max(board.w, board.h) * 0.72);
    gradient.addColorStop(0, 'rgba(255,248,225,0.35)'); gradient.addColorStop(1, 'rgba(110,70,25,0.34)');
    ctx.fillStyle = gradient; ctx.fillRect(board.x, board.y, board.w, board.h);
  } else if (style.board === 'blueprint') {
    // a fine grid, every fourth line heavier
    const cell = unit / 24;
    for (let i = 0, x = board.x; x <= board.x + board.w; i += 1, x += cell) { ctx.strokeStyle = style.lineColour; ctx.globalAlpha = i % 4 === 0 ? 0.55 : 0.22; ctx.lineWidth = Math.max(1, unit * (i % 4 === 0 ? 0.002 : 0.0012)); ctx.beginPath(); ctx.moveTo(x, board.y); ctx.lineTo(x, board.y + board.h); ctx.stroke(); }
    for (let i = 0, y = board.y; y <= board.y + board.h; i += 1, y += cell) { ctx.strokeStyle = style.lineColour; ctx.globalAlpha = i % 4 === 0 ? 0.55 : 0.22; ctx.lineWidth = Math.max(1, unit * (i % 4 === 0 ? 0.002 : 0.0012)); ctx.beginPath(); ctx.moveTo(board.x, y); ctx.lineTo(board.x + board.w, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (style.board === 'marker-board') {
    // the tray under the board, with two markers lying on it: drawn on the frame, below the board
    const trayH = Math.max(6, Math.round((height - board.y - board.h) * 0.55));
    const trayW = board.w * 0.5;
    const trayX = board.x + (board.w - trayW) / 2;
    const trayY = board.y + board.h - trayH * 0.15;
    ctx.fillStyle = style.rimColour; ctx.beginPath(); ctx.roundRect(trayX, trayY, trayW, trayH, trayH * 0.4); ctx.fill();
    ctx.fillStyle = style.penBody; ctx.beginPath(); ctx.roundRect(trayX + trayW * 0.12, trayY + trayH * 0.12, trayW * 0.2, trayH * 0.44, trayH * 0.22); ctx.fill();
    ctx.fillStyle = style.accentColour; ctx.beginPath(); ctx.roundRect(trayX + trayW * 0.36, trayY + trayH * 0.12, trayW * 0.2, trayH * 0.44, trayH * 0.22); ctx.fill();
  }
  void width;
};

/**
 * A video as a function of time. Pictures are mapped (their ink found and ordered) the first time they are needed and kept; each picture has a painter that
 * only adds the pixels that appear between two frames, so a frame costs about as much as the ink that is new in it.
 */
export const createExplainerComposer = (options: ExplainerOptions) => {
  const { plan, style, aspect, width, height } = options;
  const { board, drawing } = boardBoxes(aspect, width, height);
  const cache = new Map<string, Drawn>();

  const drawnFor = (key: string): Drawn | null => {
    const hit = cache.get(key);
    if (hit) return hit;
    const pixels = options.pictures[key];
    if (!pixels) return null;
    const map = buildRevealMap(pixels);
    const made: Drawn = { pixels, map, painter: createRevealPainter(pixels, map), scratch: options.makeCanvas(pixels.width, pixels.height), seconds: drawSeconds(map.inkPixels, options.speed ?? 'normal') };
    cache.set(key, made);
    return made;
  };

  /** How long picture k of a scene takes to draw: its normal time, but done before the next picture comes (or the scene ends). */
  const drawingSeconds = (scene: PlannedScene, k: number, normal: number): number => {
    const next = scene.pictures[k + 1];
    const until = (next ? next.appearAt : scene.end) - scene.pictures[k].appearAt - 0.15;
    return Math.max(0.6, Math.min(normal, until));
  };

  const sceneAt = (t: number): PlannedScene | undefined => {
    for (let i = plan.length - 1; i >= 0; i -= 1) if (t >= plan[i].start) return plan[i];
    return plan[0];
  };

  /** Draws the frame at time t (seconds from the start of the narration). */
  const drawFrame = (ctx: any, t: number): void => {
    drawBoard(ctx, style, board, width, height);
    const scene = sceneAt(t);
    if (!scene || t < scene.start) return;
    const cells = pictureCells(scene.pictures.length, aspect, drawing);
    const last = scene.index === plan.length - 1;
    const alpha = last ? 1 : clamp01((scene.end - t) / SCENE_FADE);
    ctx.save();
    ctx.globalAlpha = alpha;
    let penTarget: { x: number; y: number } | null = null;
    scene.pictures.forEach((picture, k) => {
      const entry = drawnFor(pictureKey(scene.index, picture.cue ?? k));
      if (!entry || t < picture.appearAt) { if (entry) entry.painter.advance(0); return; }
      const seconds = drawingSeconds(scene, k, entry.seconds);
      const u = clamp01((t - picture.appearAt) / seconds);
      entry.painter.advance(u);
      const box = fitBox(cells[k], entry.pixels.width, entry.pixels.height);
      const sctx = entry.scratch.getContext('2d');
      const image = sctx.createImageData(entry.pixels.width, entry.pixels.height);
      image.data.set(entry.painter.data);
      sctx.putImageData(image, 0, 0);
      ctx.drawImage(entry.scratch, box.x, box.y, box.w, box.h);
      if (u < 1 && options.pen !== false) {
        const at = penAt(entry.map, u);
        if (at) penTarget = { x: box.x + (at.x / entry.pixels.width) * box.w, y: box.y + (at.y / entry.pixels.height) * box.h };
      }
    });
    ctx.restore();
    if (penTarget) drawPen(ctx, (penTarget as { x: number; y: number }).x, (penTarget as { x: number; y: number }).y, { scale: Math.max(0.5, Math.min(width, height) / 1000), body: style.penBody, cap: style.penCap });
  };

  /** Puts every picture back to the start (before a render from time 0, or after a jump). */
  const reset = () => { for (const entry of cache.values()) entry.painter.advance(0); };

  return { drawFrame, reset, board, drawing, sceneAt, seconds: explainerSeconds(plan) };
};

/** What is wrong with a plan that came from outside (the page sends it to the main process): empty when it can be drawn. */
export const checkPlan = (plan: unknown): string[] => {
  if (!Array.isArray(plan) || plan.length === 0) return ['the plan has no scenes'];
  if (plan.length > 40) return ['the plan has more than 40 scenes'];
  const problems: string[] = [];
  let before = -1;
  plan.forEach((scene: any, i) => {
    const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
    if (!scene || !num(scene.start) || !num(scene.end) || scene.end < scene.start || scene.start < before) { problems.push(`scene ${i + 1} has wrong times`); return; }
    before = scene.start;
    if (!Array.isArray(scene.pictures) || scene.pictures.length > 3) { problems.push(`scene ${i + 1} must have 0 to 3 pictures`); return; }
    scene.pictures.forEach((p: any, k: number) => {
      if (!p || !num(p.appearAt) || p.appearAt < scene.start - 0.001 || p.appearAt > scene.end + 0.001) problems.push(`picture ${k + 1} of scene ${i + 1} appears outside its scene`);
      else if (p.cue !== undefined && !(Number.isInteger(p.cue) && p.cue >= 0 && p.cue < 10)) problems.push(`picture ${k + 1} of scene ${i + 1} has a wrong place`);
    });
    if (scene.index !== i) problems.push(`scene ${i + 1} has the wrong number`);
  });
  if (!problems.length && plan[plan.length - 1].end > 60 * 30) problems.push('the video would be longer than 30 minutes');
  return problems;
};
