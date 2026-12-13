/**
 * Simple surface patterns for set design materials (APP-718). A texture here is a preset (checker,
 * stripes, bricks, planks, dots, grid, noise) drawn in two colours onto a small canvas, then
 * repeated over the surface. There is no picture file and no paid generation; the pattern is
 * made from the base colour, so it works offline and with any colour. The drawing is written
 * against a minimal 2D interface so it can be tested without a canvas.
 */
import type { SetDesignAsset } from '../types';

export type TextureSpec = NonNullable<NonNullable<SetDesignAsset['material']>['texture']>;
export type TexturePreset = TextureSpec['preset'];

export const TEXTURE_PRESETS: Array<{ id: TexturePreset; label: string; hint: string }> = [
  { id: 'checker', label: 'Checker', hint: 'Squares in two colours, like a tile floor' },
  { id: 'stripes', label: 'Stripes', hint: 'Straight stripes, like wallpaper or a flag' },
  { id: 'bricks', label: 'Bricks', hint: 'Rows of bricks with mortar lines' },
  { id: 'planks', label: 'Planks', hint: 'Long boards, like a wooden floor' },
  { id: 'dots', label: 'Dots', hint: 'Round dots on a plain ground' },
  { id: 'grid', label: 'Grid', hint: 'Thin lines in squares, like graph paper' },
  { id: 'noise', label: 'Noise', hint: 'Fine speckle, like concrete or stone' },
];

export const MIN_REPEAT = 1;
export const MAX_REPEAT = 32;
export const DEFAULT_REPEAT = 4;
export const TEXTURE_SIZE = 256;
/** The grey a mesh has when no colour is set. */
export const DEFAULT_SURFACE_COLOUR = '#b4b4b8';

/** The part of a 2D canvas context the patterns need. */
export type Draw2D = {
  fillStyle: string | CanvasGradient | CanvasPattern;
  fillRect: (x: number, y: number, w: number, h: number) => void;
  beginPath: () => void;
  arc: (x: number, y: number, r: number, a0: number, a1: number) => void;
  fill: () => void;
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const isTexturePreset = (value: unknown): value is TexturePreset => TEXTURE_PRESETS.some((p) => p.id === value);

/** Bring a stored or typed texture into shape; anything unusable gives undefined (no texture). */
export const normalizeTexture = (raw: unknown): TextureSpec | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const t = raw as Partial<TextureSpec>;
  if (!isTexturePreset(t.preset)) return undefined;
  const repeat = typeof t.repeat === 'number' && Number.isFinite(t.repeat) ? Math.round(clamp(t.repeat, MIN_REPEAT, MAX_REPEAT)) : DEFAULT_REPEAT;
  return { preset: t.preset, ...(typeof t.color2 === 'string' && HEX.test(t.color2) ? { color2: t.color2.toLowerCase() } : {}), repeat };
};

const channel = (hex: string, at: number) => parseInt(hex.slice(1 + at * 2, 3 + at * 2), 16);
const toHex = (r: number, g: number, b: number) => `#${[r, g, b].map((n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')).join('')}`;

/** Mix a colour toward black (amount < 0) or white (amount > 0), amount -1..1. */
export const shade = (hex: string, amount: number): string => {
  const base = HEX.test(hex) ? hex : '#b4b4b8';
  const target = amount < 0 ? 0 : 255;
  const k = Math.abs(clamp(amount, -1, 1));
  const mix = (i: number) => channel(base, i) + (target - channel(base, i)) * k;
  return toHex(mix(0), mix(1), mix(2));
};

/** The second colour of a pattern: the one given, or a darker (or, for dark bases, lighter) shade of the first. */
export const secondColour = (base: string, spec: TextureSpec): string => {
  if (spec.color2 && HEX.test(spec.color2)) return spec.color2;
  const b = HEX.test(base) ? base : '#b4b4b8';
  const luma = (channel(b, 0) * 0.3 + channel(b, 1) * 0.59 + channel(b, 2) * 0.11) / 255;
  return shade(b, luma > 0.35 ? -0.45 : 0.45);
};

/** Same pattern, same pixels: a small seeded generator for the noise preset. */
const seeded = (seed: number) => {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

/** Draw one tile of the pattern, size x size pixels. The tile repeats seamlessly. */
export const drawTexture = (ctx: Draw2D, size: number, base: string, spec: TextureSpec): void => {
  const a = HEX.test(base) ? base : '#b4b4b8';
  const b = secondColour(a, spec);
  const fill = (colour: string, x: number, y: number, w: number, h: number) => { ctx.fillStyle = colour; ctx.fillRect(x, y, w, h); };
  fill(a, 0, 0, size, size);
  switch (spec.preset) {
    case 'checker': {
      const cell = size / 2;
      fill(b, 0, 0, cell, cell);
      fill(b, cell, cell, cell, cell);
      break;
    }
    case 'stripes': {
      for (let i = 0; i < 4; i += 1) if (i % 2 === 1) fill(b, (i * size) / 4, 0, size / 4, size);
      break;
    }
    case 'bricks': {
      const rows = 4;
      const h = size / rows;
      const w = size / 2;
      const mortar = Math.max(2, Math.round(size / 64));
      fill(b, 0, 0, size, size);
      for (let row = 0; row < rows; row += 1) {
        const offset = row % 2 === 0 ? 0 : w / 2;
        for (let col = -1; col < 3; col += 1) {
          const x = col * w + offset;
          fill(a, x + mortar / 2, row * h + mortar / 2, w - mortar, h - mortar);
        }
      }
      break;
    }
    case 'planks': {
      const planks = 4;
      const h = size / planks;
      const gap = Math.max(2, Math.round(size / 64));
      for (let i = 0; i < planks; i += 1) {
        fill(i % 2 === 0 ? a : shade(a, -0.12), 0, i * h, size, h);
        fill(b, 0, i * h, size, gap);
        // a joint in each board, shifted from row to row
        fill(b, ((i * 0.37) % 1) * size, i * h, gap, h);
      }
      break;
    }
    case 'dots': {
      ctx.fillStyle = b;
      const n = 4;
      for (let row = 0; row < n; row += 1) {
        for (let col = 0; col < n; col += 1) {
          ctx.beginPath();
          ctx.arc(((col + 0.5) * size) / n, ((row + 0.5) * size) / n, size / (n * 4), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'grid': {
      const cells = 4;
      const line = Math.max(2, Math.round(size / 64));
      for (let i = 0; i < cells; i += 1) {
        fill(b, (i * size) / cells, 0, line, size);
        fill(b, 0, (i * size) / cells, size, line);
      }
      break;
    }
    case 'noise': {
      const rand = seeded(12345);
      const cell = Math.max(2, Math.round(size / 64));
      for (let y = 0; y < size; y += cell) {
        for (let x = 0; x < size; x += cell) {
          const r = rand();
          if (r < 0.35) fill(shade(a, (r - 0.175) * 0.8), x, y, cell, cell);
          else if (r > 0.85) fill(b, x, y, cell, cell);
        }
      }
      break;
    }
    default: break;
  }
};

/** Key for caching a drawn texture. */
export const textureKey = (base: string, spec: TextureSpec) => `${spec.preset}|${base}|${spec.color2 || ''}`;
