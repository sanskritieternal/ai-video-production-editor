import type { ReelLookId, ReelTimedLine } from '../reelTypes.ts';

/**
 * Shared pieces of the two reel looks. Everything draws on a 2D context, so the same code serves the browser preview
 * and the @napi-rs/canvas export. A frame is a pure function of (lines, t): no state between frames, so any frame can be drawn alone.
 */

export type Ctx = CanvasRenderingContext2D;

export type ReelFrameInput = {
  width: number;
  height: number;
  look: ReelLookId;
  lines: ReelTimedLine[];
  /** Seconds from the start of the reel. */
  t: number;
  rtl: boolean;
  /** Brand colour (#RRGGBB) for the looks that use one; ignored by the others. */
  brand?: string;
  /** Fonts, tried in order. Callers may override; defaults suit Windows. */
  fonts?: { hand?: string; display?: string; body?: string };
};

export const DEFAULT_FONTS = {
  hand: "'Segoe Print','Segoe UI','Nirmala UI','Comic Sans MS',sans-serif",
  display: "Impact,'Segoe UI','Nirmala UI','Arial Black',sans-serif",
  body: "'Segoe UI','Nirmala UI',Arial,sans-serif",
};

/** The size every look scales by: the width of a 9:16 picture of the same height, so a 16:9 or 1:1 frame gets text sized for its height. */
export const unitOf = (width: number, height: number): number => Math.min(width, (height * 9) / 16);
/** The widest a line of text may run: the whole width on a vertical frame, a column on wide ones. */
export const spanOf = (width: number, height: number): number => Math.min(width, unitOf(width, height) * 1.6);

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const easeOut = (x: number) => 1 - (1 - clamp01(x)) ** 3;
/** Overshoots a little before settling at 1. */
export const easeBack = (x: number) => { const c = 1.9; const p = clamp01(x) - 1; return 1 + (c + 1) * p ** 3 + c * p ** 2; };

/** The same number every time for the same seed: used for the tilt of a card, never Math.random. */
export const seeded = (seed: number): number => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** The line on screen at time t: the last line that has started, kept until the next starts (and a little past its own end). */
export const currentLine = (lines: ReelTimedLine[], t: number): { line: ReelTimedLine; next?: ReelTimedLine } | null => {
  let found = -1;
  for (let i = 0; i < lines.length; i += 1) if (lines[i].start <= t + 0.18) found = i;
  if (found < 0) return null;
  const line = lines[found];
  const lingerUntil = (lines[found + 1]?.start ?? line.end + 0.6);
  if (t > Math.max(lingerUntil, line.end + 0.6)) return null;
  return { line, next: lines[found + 1] };
};

/** Start time of each word of a line, spread over the line by word length (the voice's own times are not on a line). */
export const wordStarts = (line: ReelTimedLine): number[] => {
  const words = line.text.split(/\s+/).filter(Boolean);
  const weights = words.map((word) => 1 + [...word].length);
  const total = weights.reduce((sum, w) => sum + w, 0) || 1;
  const span = Math.max(0.2, line.end - line.start);
  let at = line.start;
  return weights.map((w) => { const start = at; at += (w / total) * span; return start; });
};

export type Placed = { word: string; x: number; y: number; width: number; index: number; row: number };

/** Does this word carry one of the line's key words? Punctuation and case are ignored. */
export const isKey = (line: ReelTimedLine, word: string): boolean => {
  const clean = (text: string) => text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
  const target = clean(word);
  return !!target && line.keyWords.some((key) => clean(key).split(/\s+/).includes(target));
};

/**
 * Wraps the words into rows no wider than maxWidth and centres each row at cx. Right-to-left lines place the first word at the right.
 * Returns the words with their left edge and baseline, and the height used. `ctx.font` must be set by the caller.
 */
export const layoutWords = (ctx: Ctx, words: string[], maxWidth: number, cx: number, top: number, lineHeight: number, rtl: boolean, spacing: number) => {
  const widths = words.map((word) => ctx.measureText(word).width);
  const rows: number[][] = [];
  let row: number[] = [];
  let used = 0;
  words.forEach((_, i) => {
    const add = widths[i] + (row.length ? spacing : 0);
    if (row.length && used + add > maxWidth) { rows.push(row); row = []; used = 0; }
    used += widths[i] + (row.length ? spacing : 0);
    row.push(i);
  });
  if (row.length) rows.push(row);
  const placed: Placed[] = [];
  rows.forEach((indexes, r) => {
    const rowWidth = indexes.reduce((sum, i) => sum + widths[i], 0) + spacing * (indexes.length - 1);
    let x = rtl ? cx + rowWidth / 2 : cx - rowWidth / 2;
    for (const i of indexes) {
      if (rtl) { x -= widths[i]; placed.push({ word: words[i], x, y: top + r * lineHeight, width: widths[i], index: i, row: r }); x -= spacing; }
      else { placed.push({ word: words[i], x, y: top + r * lineHeight, width: widths[i], index: i, row: r }); x += widths[i] + spacing; }
    }
  });
  return { placed, height: rows.length * lineHeight };
};
