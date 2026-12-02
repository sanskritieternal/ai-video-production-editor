// The one renderer for promo templates (APP-156, slice B1): a template, what the user typed and a time in, a picture out. The preview draws it on a
// canvas on the page, the export draws it on a canvas in the main process (electron/studio-render.js), so there is one path and no drift.
import type { PromoLayer, PromoScene, PromoShapeLayer, PromoTemplate, PromoTextLayer, PromoValues } from './promoTypes.ts';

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

export type PromoFrameOptions = { template: PromoTemplate; values: PromoValues; t: number; width: number; height: number };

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

/** Draws one frame. The canvas is cleared to the background first, so the same input always gives the same picture. */
export const drawPromoFrame = (ctx: CanvasRenderingContext2D, { template, values, t, width, height }: PromoFrameOptions): void => {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = fillFields(backgroundAt(template, t), values) || '#000000';
  ctx.fillRect(0, 0, width, height);
  for (const { layer, alpha } of activeLayers(template, t)) {
    ctx.save();
    ctx.globalAlpha = alpha;
    if (layer.kind === 'shape') drawShape(ctx, layer, values, width, height);
    else drawText(ctx, layer, values, width, height);
    ctx.restore();
  }
  ctx.restore();
};
