import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createCanvas } from '@napi-rs/canvas';
import { activeLayers, backgroundAt, drawPromoFrame, fillFields, holdTime, layerAlpha, wrapText } from './promoRender.ts';
import type { PromoTemplate } from './promoTypes.ts';

/**
 * Fonts differ from one computer to the next, so nothing here pins a hash to a stored value: a frame must be the same every time it is drawn,
 * must differ when the time or the typed content differs, and must have its colours where the template puts them.
 */

const W = 270;
const H = 480;

const TEMPLATE: PromoTemplate = {
  id: 'test', name: 'Test', category: 'ecommerce', aspect: '9:16', durationSec: 6, background: '#102030',
  fields: [{ id: 'headline', kind: 'text', label: 'Headline' }, { id: 'brand', kind: 'color', label: 'Brand colour' }],
  scenes: [
    { start: 0, end: 3, layers: [
      { kind: 'shape', x: 10, y: 10, w: 80, h: 20, color: '{{brand}}', animation: { type: 'fade', enter: 1, exit: 1 } },
      { kind: 'text', x: 10, y: 40, w: 80, h: 30, text: '{{headline}}', size: 9, color: '#FFFFFF', align: 'center', valign: 'middle', animation: { type: 'fade', enter: 0.5 } },
    ] },
    { start: 3, end: 6, background: '#304050', layers: [{ kind: 'shape', x: 0, y: 80, w: 100, h: 10, color: '#FFCC00' }] },
  ],
};
const VALUES = { headline: 'Big summer sale', brand: '#FF3366' };

const frame = (t: number, values = VALUES, width = W, height = H) => {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  drawPromoFrame(ctx as unknown as CanvasRenderingContext2D, { template: TEMPLATE, values, t, width, height });
  return { data: ctx.getImageData(0, 0, width, height).data, hash: createHash('sha1').update(canvas.toBuffer('image/png')).digest('hex') };
};
const pixel = (data: Uint8ClampedArray, x: number, y: number, width = W) => { const i = (y * width + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
const near = (a: number[], b: number[], tolerance = 3) => a.every((v, i) => Math.abs(v - b[i]) <= tolerance);

test('{{field}} takes what the user typed; an empty or unknown field gives nothing', () => {
  assert.equal(fillFields('Hello {{name}}!', { name: 'Ana' }), 'Hello Ana!');
  assert.equal(fillFields('{{ a }}-{{b}}-{{c}}', { a: '1', b: '' }), '1--');
  assert.equal(fillFields('no fields', {}), 'no fields');
});

test('a layer is invisible outside its scene, full in the middle, and fades over the times it is given', () => {
  const [shape, text] = TEMPLATE.scenes[0].layers;
  const scene = TEMPLATE.scenes[0];
  assert.equal(layerAlpha(shape, scene, -0.1), 0);
  assert.equal(layerAlpha(shape, scene, 0), 0);
  assert.ok(Math.abs(layerAlpha(shape, scene, 0.5) - 0.5) < 1e-9);
  assert.equal(layerAlpha(shape, scene, 1.5), 1);
  assert.ok(Math.abs(layerAlpha(shape, scene, 2.5) - 0.5) < 1e-9);
  assert.equal(layerAlpha(shape, scene, 3), 0, 'a scene ends at its end time');
  // enter only: no fade out
  assert.equal(layerAlpha(text, scene, 2.99), 1);
  assert.equal(layerAlpha(text, scene, 0.25), 0.5);
});

test('fades never take more than the scene is long, and no animation is a cut', () => {
  const scene = { start: 0, end: 1 };
  const layer = { kind: 'shape', x: 0, y: 0, w: 1, h: 1, color: '#000', animation: { type: 'fade', enter: 5, exit: 5 } } as const;
  assert.ok(layerAlpha(layer, scene, 0.5) <= 0.5 + 1e-9);
  const cut = { kind: 'shape', x: 0, y: 0, w: 1, h: 1, color: '#000' } as const;
  assert.equal(layerAlpha(cut, scene, 0), 1);
  assert.equal(layerAlpha(cut, scene, 0.99), 1);
});

test('the layers on screen, bottom to top, and the background of the scene that is on', () => {
  assert.equal(activeLayers(TEMPLATE, 1.5).length, 2);
  assert.equal(activeLayers(TEMPLATE, 4).length, 1);
  assert.equal(activeLayers(TEMPLATE, 7).length, 0);
  assert.equal(backgroundAt(TEMPLATE, 1), '#102030');
  assert.equal(backgroundAt(TEMPLATE, 4), '#304050');
});

test('a frame is drawn identically every time, and differs with time and with what the user typed', () => {
  assert.equal(frame(1.5).hash, frame(1.5).hash);
  assert.notEqual(frame(1.5).hash, frame(4).hash);
  assert.notEqual(frame(1.5).hash, frame(1.5, { ...VALUES, headline: 'Another line' }).hash);
  assert.notEqual(frame(1.5).hash, frame(1.5, { ...VALUES, brand: '#33CC66' }).hash);
});

test('the colours are where the template puts them: background, the brand shape, the next scene', () => {
  const settled = frame(1.5).data;
  assert.ok(near(pixel(settled, 5, 470), [0x10, 0x20, 0x30]), 'background');
  assert.ok(near(pixel(settled, W / 2, Math.round(H * 0.15)), [0xFF, 0x33, 0x66]), 'the shape takes the brand colour from the field');
  const second = frame(4).data;
  assert.ok(near(pixel(second, 5, 5), [0x30, 0x40, 0x50]), 'the second scene has its own background');
  assert.ok(near(pixel(second, W / 2, Math.round(H * 0.85)), [0xFF, 0xCC, 0x00]), 'its stripe');
  assert.ok(near(pixel(second, W / 2, Math.round(H * 0.15)), [0x30, 0x40, 0x50]), 'the first scene is gone');
});

test('half way through a fade a shape is half way between the background and its colour', () => {
  const mid = pixel(frame(0.5).data, W / 2, Math.round(H * 0.15));
  const bg = [0x10, 0x20, 0x30];
  const full = [0xFF, 0x33, 0x66];
  mid.forEach((v, i) => assert.ok(Math.abs(v - (bg[i] + full[i]) / 2) <= 3, `channel ${i}: ${v}`));
  assert.ok(near(pixel(frame(0).data, W / 2, Math.round(H * 0.15)), bg), 'nothing yet at the start of the scene');
});

test('text is drawn inside its box, centred, and nowhere else; an empty field draws no text', () => {
  const data = frame(2).data;
  const box = { x0: Math.round(W * 0.1), x1: Math.round(W * 0.9), y0: Math.round(H * 0.4), y1: Math.round(H * 0.7) };
  let inside = 0; let outside = 0; let minX = W; let maxX = 0;
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const [r, g, b] = pixel(data, x, y);
    if (r > 200 && g > 200 && b > 200) {
      if (x >= box.x0 - 1 && x <= box.x1 + 1 && y >= box.y0 - 1 && y <= box.y1 + 1) { inside += 1; minX = Math.min(minX, x); maxX = Math.max(maxX, x); } else outside += 1;
    }
  }
  assert.ok(inside > 50, `white letters inside the box: ${inside}`);
  assert.equal(outside, 0, 'no white outside the box');
  assert.ok(Math.abs((minX + maxX) / 2 - W / 2) < 12, `centred: ${minX}..${maxX}`);
  const empty = frame(2, { ...VALUES, headline: '' }).data;
  let white = 0;
  for (let i = 0; i < empty.length; i += 4) if (empty[i] > 200 && empty[i + 1] > 200 && empty[i + 2] > 200) white += 1;
  assert.equal(white, 0);
});

test('the same template draws at another size: the geometry is in percent of the picture', () => {
  const big = frame(1.5, VALUES, 540, 960);
  assert.ok(near(pixel(big.data, 270, Math.round(960 * 0.15), 540), [0xFF, 0x33, 0x66]));
  assert.ok(near(pixel(big.data, 5, 950, 540), [0x10, 0x20, 0x30]));
});

test('words are never cut, a line break is kept, and a long text wraps inside the width', () => {
  const ctx = createCanvas(10, 10).getContext('2d');
  ctx.font = '20px sans-serif';
  const lines = wrapText(ctx as unknown as CanvasRenderingContext2D, 'one two three four five six seven eight', 120);
  assert.ok(lines.length > 1);
  for (const line of lines) assert.ok(ctx.measureText(line).width <= 120 || !line.includes(' '), line);
  assert.equal(lines.join(' '), 'one two three four five six seven eight');
  assert.deepEqual(wrapText(ctx as unknown as CanvasRenderingContext2D, 'a\nb', 500), ['a', 'b']);
  assert.deepEqual(wrapText(ctx as unknown as CanvasRenderingContext2D, 'supercalifragilistic', 20), ['supercalifragilistic']);
});

const PHOTO_TEMPLATE: PromoTemplate = {
  id: 'photo', name: 'Photo', category: 'ecommerce', aspect: '9:16', durationSec: 2, background: '#102030',
  fields: [{ id: 'photo', kind: 'image', label: 'Photo' }],
  scenes: [{ start: 0, end: 2, layers: [{ kind: 'image', x: 10, y: 10, w: 80, h: 40, src: '{{photo}}', fit: 'cover', radius: 4 }] }],
};
const solid = (w: number, h: number, colour: string) => { const c = createCanvas(w, h); const x = c.getContext('2d'); x.fillStyle = colour; x.fillRect(0, 0, w, h); return c; };
const photoFrame = (template: PromoTemplate, images: Record<string, { width: number; height: number }>) => {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  drawPromoFrame(ctx as unknown as CanvasRenderingContext2D, { template, values: {}, t: 1, width: W, height: H, images });
  return ctx.getImageData(0, 0, W, H).data;
};

test('a picture the user added fills its box, cropped to fit, with the corners rounded', () => {
  const data = photoFrame(PHOTO_TEMPLATE, { photo: solid(400, 100, '#F57C00') as unknown as { width: number; height: number } });
  assert.ok(near(pixel(data, W / 2, Math.round(H * 0.3)), [0xF5, 0x7C, 0x00]), 'the middle of the box is the picture');
  assert.ok(near(pixel(data, Math.round(W * 0.11), Math.round(H * 0.31)), [0xF5, 0x7C, 0x00]), 'a wide picture still fills the box (cover)');
  assert.ok(near(pixel(data, Math.round(W * 0.1) + 1, Math.round(H * 0.1) + 1), [0x10, 0x20, 0x30]), 'the corner is rounded off');
  assert.ok(near(pixel(data, 5, 5), [0x10, 0x20, 0x30]), 'outside the box is the background');
});

test('contain shows the whole picture with the background on the sides; no picture yet shows a grey stand-in', () => {
  const contain: PromoTemplate = { ...PHOTO_TEMPLATE, scenes: [{ start: 0, end: 2, layers: [{ kind: 'image', x: 10, y: 10, w: 80, h: 40, src: '{{photo}}', fit: 'contain' }] }] };
  const data = photoFrame(contain, { photo: solid(100, 400, '#F57C00') as unknown as { width: number; height: number } });
  assert.ok(near(pixel(data, W / 2, Math.round(H * 0.3)), [0xF5, 0x7C, 0x00]), 'the tall picture sits in the middle');
  assert.ok(near(pixel(data, Math.round(W * 0.14), Math.round(H * 0.3)), [0x10, 0x20, 0x30]), 'the sides show the background');
  const empty = photoFrame(PHOTO_TEMPLATE, {});
  assert.ok(near(pixel(empty, W / 2, Math.round(H * 0.3)), [0x3A, 0x43, 0x50]), 'the stand-in');
});

test('a video that runs on past its template freezes before the last scene fades out, so nothing fades and pops back', () => {
  const faded: PromoTemplate = { ...TEMPLATE, scenes: [{ start: 0, end: 6, layers: [{ kind: 'shape', x: 0, y: 0, w: 10, h: 10, color: '#fff', animation: { type: 'fade', enter: 0.5, exit: 1.5 } }] }] };
  assert.ok(Math.abs(holdTime(faded) - 4.499) < 0.01, 'the fade-out of 1.5 s would start at 4.5 s');
  assert.ok(layerAlpha(faded.scenes[0].layers[0], faded.scenes[0], holdTime(faded)) >= 0.999, 'the layer is fully visible at the hold');
  assert.ok(Math.abs(holdTime(TEMPLATE) - 5.999) < 0.01, 'no exit fade in the last scene: the end');
  assert.equal(holdTime({ durationSec: 4, scenes: [] }), 3.999);
});
