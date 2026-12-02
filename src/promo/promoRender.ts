// The one renderer for promo templates (APP-156, slice B1): a template, what the user typed and a time in, a picture out. The preview draws it on a
// canvas on the page, the export draws it on a canvas in the main process (electron/studio-render.js), so there is one path and no drift.
import type { PromoImageLayer, PromoLayer, PromoScene, PromoShapeLayer, PromoTemplate, PromoTextLayer, PromoValues } from './promoTypes.ts';

const FIELD = /\{\{\s*([A-Za-z0-9_-]+)\s*\}\}/g;

/** Puts what the user typed where a template says {{id}}. A field the user left empty, or that does not exist, gives nothing. */
export const fillFields = (text: string, values: PromoValues): string => text.replace(FIELD, (_all, id: string) => values[id] ?? '');

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

/** How visible a layer is at time t: 0 outside its scene, 1 in the middle, ramping over the fade times at the ends. */
export const layerAlpha = (layer: PromoLayer, scene: Pick<PromoScene, 'start' | 'end'>, t: number): number => {
  if (!(t >= scene.start && t < scene.end)) return 0;
  const fade = layer.animation;
  if (!fade || fade.type !== 'fade') return 1;
  const length = scene.end - scene.start;
  // The fades share the scene: together they never take more than the scene is long.
  const enter = Math.max(0, Math.min(fade.enter ?? 0, length));
  const exit = Math.max(0, Math.min(fade.exit ?? 0, length - enter));
  const inAlpha = enter > 0 ? clamp01((t - scene.start) / enter) : 1;
  const outAlpha = exit > 0 ? clamp01((scene.end - t) / exit) : 1;
  return Math.min(inAlpha, outAlpha);
};

/**
 * The moment a video that runs longer than its template (a long voice-over) is frozen at: the last moment of the template when its last scene is fully
 * visible, so the layers that fade out at the very end stay on screen instead of fading and popping back.
 */
export const holdTime = (template: Pick<PromoTemplate, 'durationSec' | 'scenes'>): number => {
  let longestExit = 0;
  for (const scene of template.scenes) {
    if (scene.end < template.durationSec - 0.001) continue;
    for (const layer of scene.layers) if (layer.animation && layer.animation.type === 'fade') longestExit = Math.max(longestExit, layer.animation.exit ?? 0);
  }
  return Math.max(0, template.durationSec - Math.min(longestExit, template.durationSec) - 0.001);
};

export type ActiveLayer = { layer: PromoLayer; alpha: number };

/** The layers on screen at time t, bottom to top, with how visible each is. Scenes may overlap; the later scene draws over the earlier one. */
export const activeLayers = (template: PromoTemplate, t: number): ActiveLayer[] => {
  const result: ActiveLayer[] = [];
  for (const scene of template.scenes) {
    for (const layer of scene.layers) {
      const alpha = layerAlpha(layer, scene, t);
      if (alpha > 0) result.push({ layer, alpha });
    }
  }
  return result;
};

/** The background at time t: the one of the latest scene that is on screen and has its own, else the template's. */
export const backgroundAt = (template: PromoTemplate, t: number): string => {
  let background = template.background;
  for (const scene of template.scenes) if (scene.background && t >= scene.start && t < scene.end) background = scene.background;
  return background;
};

/** A picture that is ready to draw (an image element on the page, a loaded image in the main process), with its size. */
export type PromoPicture = { width: number; height: number };
export type PromoImages = Record<string, PromoPicture | undefined>;

export type PromoFrameOptions = { template: PromoTemplate; values: PromoValues; t: number; width: number; height: number; /** The pictures the user added, by field id, already decoded. */ images?: PromoImages };

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

/** Greedy line breaking by the width the canvas measures; words are never cut, a line break in the text is kept. */
export const wrapText = (ctx: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, maxWidth: number): string[] => {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) { lines.push(''); continue; }
    let line = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const next = `${line} ${words[i]}`;
      if (ctx.measureText(next).width <= maxWidth) line = next;
      else { lines.push(line); line = words[i]; }
    }
    lines.push(line);
  }
  return lines;
};

const roundedRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) => {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
};

const drawShape = (ctx: CanvasRenderingContext2D, layer: PromoShapeLayer, values: PromoValues, width: number, height: number) => {
  const unit = Math.min(width, height) / 100;
  ctx.fillStyle = fillFields(layer.color, values) || 'transparent';
  roundedRect(ctx, (layer.x / 100) * width, (layer.y / 100) * height, (layer.w / 100) * width, (layer.h / 100) * height, (layer.radius ?? 0) * unit);
  ctx.fill();
};

const drawText = (ctx: CanvasRenderingContext2D, layer: PromoTextLayer, values: PromoValues, width: number, height: number) => {
  const text = fillFields(layer.text, values);
  if (!text.trim()) return;
  const unit = Math.min(width, height) / 100;
  const size = layer.size * unit;
  const boxX = (layer.x / 100) * width;
  const boxY = (layer.y / 100) * height;
  const boxW = (layer.w / 100) * width;
  const boxH = (layer.h / 100) * height;
  ctx.font = `${layer.weight ?? 700} ${size}px ${FONT}`;
  ctx.fillStyle = fillFields(layer.color, values) || '#000000';
  ctx.textBaseline = 'alphabetic';
  const align = layer.align ?? 'left';
  ctx.textAlign = align;
  const lines = wrapText(ctx, text, boxW);
  const step = size * (layer.lineHeight ?? 1.2);
  const block = step * lines.length;
  const valign = layer.valign ?? 'top';
  const top = valign === 'middle' ? boxY + (boxH - block) / 2 : valign === 'bottom' ? boxY + boxH - block : boxY;
  const x = align === 'center' ? boxX + boxW / 2 : align === 'right' ? boxX + boxW : boxX;
  lines.forEach((line, i) => ctx.fillText(line, x, top + step * i + size * 0.92));
};

const drawImage = (ctx: CanvasRenderingContext2D, layer: PromoImageLayer, images: PromoImages, width: number, height: number) => {
  const unit = Math.min(width, height) / 100;
  const x = (layer.x / 100) * width;
  const y = (layer.y / 100) * height;
  const w = (layer.w / 100) * width;
  const h = (layer.h / 100) * height;
  const id = (/\{\{\s*([A-Za-z0-9_-]+)\s*\}\}/.exec(layer.src) ?? [])[1];
  const picture = id ? images[id] : undefined;
  ctx.save();
  roundedRect(ctx, x, y, w, h, (layer.radius ?? 0) * unit);
  ctx.clip();
  if (!picture || !(picture.width > 0 && picture.height > 0)) {
    // No picture yet: a quiet stand-in, so the preview shows where it will go.
    ctx.fillStyle = '#3A4350';
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    return;
  }
  const scale = layer.fit === 'contain' ? Math.min(w / picture.width, h / picture.height) : Math.max(w / picture.width, h / picture.height);
  const dw = picture.width * scale;
  const dh = picture.height * scale;
  ctx.drawImage(picture as unknown as CanvasImageSource, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
};

/** Draws one frame. The canvas is cleared to the background first, so the same input always gives the same picture. */
export const drawPromoFrame = (ctx: CanvasRenderingContext2D, { template, values, t, width, height, images = {} }: PromoFrameOptions): void => {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = fillFields(backgroundAt(template, t), values) || '#000000';
  ctx.fillRect(0, 0, width, height);
  for (const { layer, alpha } of activeLayers(template, t)) {
    ctx.save();
    ctx.globalAlpha = alpha;
    if (layer.kind === 'shape') drawShape(ctx, layer, values, width, height);
    else if (layer.kind === 'image') drawImage(ctx, layer, images, width, height);
    else drawText(ctx, layer, values, width, height);
    ctx.restore();
  }
  ctx.restore();
};
