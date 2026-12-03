import { DEFAULT_FONTS, clamp01, currentLine, easeBack, easeOut, isKey, layoutWords, revealShift, spanOf, unitOf, wordStarts, type Ctx, type ReelFrameInput } from './sceneKit.ts';
import { pushDown } from './stage.ts';
import type { AdLookId } from '../reelTypes.ts';

/**
 * The ad looks as data: one drawing routine, eleven specs (our own names and palettes). A spec says what the background is, which colours
 * the words and the highlight take, which font, where the words sit, whether they sit on a bar or a box, and how each word arrives.
 * The brand colour from the website, when there is one, replaces the highlight (and is the background of "Brand colour").
 */

type Background =
  | { kind: 'solid'; a: string }
  | { kind: 'gradient'; a: string; b: string }
  | { kind: 'radial'; a: string; b: string }
  | { kind: 'grid'; a: string; line: string };

export type DataLook = {
  id: AdLookId;
  name: string;
  blurb: string;
  bg: Background;
  text: string;
  accent: string;
  font: 'display' | 'body' | 'hand';
  upper: boolean;
  /** Where the words sit: share of the frame height for the middle of the text block. */
  at: number;
  /** Words sit on a translucent bar across the frame, or on a solid box in the highlight colour. */
  plate: 'none' | 'bar' | 'box';
  /** Text colour on a box plate. */
  plateText?: string;
  anim: 'pop' | 'fade' | 'slide' | 'type';
  size: number;
  /** Caption look to start with (plan 35 ids). */
  captionStyle: 'dark-box' | 'clean-white';
};

export const DATA_LOOKS: DataLook[] = [
  { id: 'clean-light', name: 'Clean light', blurb: 'White, dark words, one blue highlight', bg: { kind: 'solid', a: '#ffffff' }, text: '#16181d', accent: '#2f6df6', font: 'body', upper: false, at: 0.5, plate: 'none', anim: 'fade', size: 0.1, captionStyle: 'dark-box' },
  { id: 'midnight', name: 'Midnight', blurb: 'Deep navy, white words that slide up', bg: { kind: 'gradient', a: '#0a1230', b: '#1b2a5e' }, text: '#ffffff', accent: '#5fd4ff', font: 'body', upper: false, at: 0.5, plate: 'none', anim: 'slide', size: 0.11, captionStyle: 'clean-white' },
  { id: 'sunset', name: 'Sunset', blurb: 'Orange to magenta, big popping capitals', bg: { kind: 'gradient', a: '#ff8a3d', b: '#c2185b' }, text: '#ffffff', accent: '#fff3a6', font: 'display', upper: true, at: 0.5, plate: 'none', anim: 'pop', size: 0.14, captionStyle: 'clean-white' },
  { id: 'fresh-mint', name: 'Fresh mint', blurb: 'Light green, words low on a soft bar', bg: { kind: 'solid', a: '#dff7ec' }, text: '#0f3d2c', accent: '#14a36b', font: 'body', upper: false, at: 0.7, plate: 'bar', anim: 'fade', size: 0.1, captionStyle: 'dark-box' },
  { id: 'black-gold', name: 'Black and gold', blurb: 'Black, gold highlight, typed word by word', bg: { kind: 'solid', a: '#08080a' }, text: '#f5f1e6', accent: '#e2b44b', font: 'display', upper: true, at: 0.5, plate: 'none', anim: 'type', size: 0.13, captionStyle: 'clean-white' },
  { id: 'candy-pop', name: 'Candy pop', blurb: 'Pink, purple words on a yellow box', bg: { kind: 'solid', a: '#ff8fc7' }, text: '#2b1055', accent: '#ffe14d', font: 'display', upper: true, at: 0.5, plate: 'box', plateText: '#2b1055', anim: 'pop', size: 0.12, captionStyle: 'clean-white' },
  { id: 'ocean', name: 'Ocean', blurb: 'Teal water, words low and rising', bg: { kind: 'gradient', a: '#0b7285', b: '#06303d' }, text: '#ffffff', accent: '#ffd166', font: 'body', upper: false, at: 0.68, plate: 'none', anim: 'slide', size: 0.105, captionStyle: 'clean-white' },
  { id: 'ink-cream', name: 'Ink on cream', blurb: 'Cream paper, hand writing, a red mark', bg: { kind: 'solid', a: '#f7f0e0' }, text: '#1d1a16', accent: '#d64533', font: 'hand', upper: false, at: 0.5, plate: 'none', anim: 'fade', size: 0.105, captionStyle: 'dark-box' },
  { id: 'blueprint', name: 'Blueprint', blurb: 'Blue grid, white words typed in', bg: { kind: 'grid', a: '#12419b', line: 'rgba(255,255,255,0.12)' }, text: '#ffffff', accent: '#ffe066', font: 'body', upper: false, at: 0.5, plate: 'none', anim: 'type', size: 0.1, captionStyle: 'clean-white' },
  { id: 'spotlight', name: 'Spotlight', blurb: 'Dark stage with a glow, words pop in', bg: { kind: 'radial', a: '#3a3f66', b: '#07070d' }, text: '#ffffff', accent: '#ff7ab6', font: 'display', upper: true, at: 0.4, plate: 'none', anim: 'pop', size: 0.13, captionStyle: 'clean-white' },
  { id: 'brand-bar', name: 'Brand colour', blurb: 'Your brand colour behind white words', bg: { kind: 'solid', a: '#3366ff' }, text: '#ffffff', accent: '#ffffff', font: 'body', upper: false, at: 0.62, plate: 'bar', anim: 'fade', size: 0.11, captionStyle: 'clean-white' },
];

export const getDataLook = (id: string): DataLook | undefined => DATA_LOOKS.find((look) => look.id === id);

const hexOk = (value: string | undefined): value is string => !!value && /^#[0-9a-f]{6}$/i.test(value);

const paintBackground = (ctx: Ctx, bg: Background, width: number, height: number, unit: number) => {
  if (bg.kind === 'gradient') { const g = ctx.createLinearGradient(0, 0, 0, height); g.addColorStop(0, bg.a); g.addColorStop(1, bg.b); ctx.fillStyle = g; }
  else if (bg.kind === 'radial') { const g = ctx.createRadialGradient(width / 2, height * 0.4, 0, width / 2, height * 0.4, Math.max(width, height) * 0.7); g.addColorStop(0, bg.a); g.addColorStop(1, bg.b); ctx.fillStyle = g; }
  else ctx.fillStyle = bg.a;
  ctx.fillRect(0, 0, width, height);
  if (bg.kind === 'grid') {
    ctx.strokeStyle = bg.line; ctx.lineWidth = Math.max(1, unit / 540);
    const gap = Math.round(unit / 12);
    for (let x = 0; x <= width; x += gap) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
    for (let y = 0; y <= height; y += gap) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
  }
};

export const drawDataLook = (ctx: Ctx, input: ReelFrameInput, spec: DataLook): void => {
  const { width, height, lines, t, rtl } = input;
  const unit = unitOf(width, height);
  const span = spanOf(width, height);
  const brand = hexOk(input.brand) ? input.brand : undefined;
  const isBrandLook = spec.id === 'brand-bar';
  const bg: Background = isBrandLook && brand ? { kind: 'solid', a: brand } : spec.bg;
  const accent = isBrandLook ? spec.accent : (brand ?? spec.accent);
  const font = input.fonts?.[spec.font] ?? DEFAULT_FONTS[spec.font];
  ctx.save();
  paintBackground(ctx, bg, width, height, unit);

  const shown = currentLine(lines, t);
  if (shown) {
    const { line, next } = shown;
    const leave = clamp01((t - ((next?.start ?? line.end + 0.6) - 0.15)) / 0.15);
    const fontPx = Math.round(unit * spec.size * (line.text.length > 40 ? 0.82 : 1));
    ctx.font = `${rtl || spec.font === 'display' ? 'bold ' : ''}${fontPx}px ${font}`;
    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textBaseline = 'alphabetic';
    const words = line.text.split(/\s+/).filter(Boolean).map((word) => (spec.upper && !rtl ? word.toUpperCase() : word));
    const lineHeight = Math.round(fontPx * 1.2);
    const maxWidth = span * 0.84;
    const spacing = fontPx * 0.26;
    const probe = layoutWords(ctx, words, maxWidth, width / 2, 0, lineHeight, rtl, spacing);
    const top = pushDown(input, height * spec.at, probe.height) - probe.height / 2;
    const { placed } = layoutWords(ctx, words, maxWidth, width / 2, top, lineHeight, rtl, spacing);
    const starts = wordStarts(line);
    // Without a plate behind the words, what is on screen stays centred while the line fills; with a plate the words fill a plate that is already there.
    const shift = spec.plate === 'none' ? revealShift(placed, starts, t, width / 2, lineHeight, Math.round(probe.height / lineHeight)) : { dx: () => 0, dy: 0 };
    ctx.globalAlpha = 1 - leave;
    if (spec.plate !== 'none' && placed.length) {
      const pad = fontPx * 0.5;
      if (spec.plate === 'bar') {
        ctx.fillStyle = isBrandLook ? 'rgba(0,0,0,0.22)' : `${accent}33`;
        ctx.fillRect(0, top - pad, width, probe.height + pad * 2 - fontPx * 0.1);
      } else {
        const left = Math.min(...placed.map((p) => p.x)) - pad;
        const right = Math.max(...placed.map((p) => p.x + p.width)) + pad;
        ctx.fillStyle = accent;
        ctx.fillRect(left, top - pad * 0.6, right - left, probe.height + pad * 1.2 - fontPx * 0.1);
      }
    }
    for (const p of placed) {
      const age = (t - starts[p.index]) / (spec.anim === 'fade' ? 0.35 : 0.28);
      if (age <= 0) continue;
      const speaking = t >= starts[p.index] && (p.index + 1 >= placed.length || t < starts[p.index + 1]);
      const key = isKey(line, line.text.split(/\s+/)[p.index] ?? p.word);
      let scale = 1; let lift = 0; let alpha = 1;
      if (spec.anim === 'pop') scale = 0.55 + 0.45 * easeBack(age);
      else if (spec.anim === 'slide') { lift = (1 - easeOut(age)) * fontPx * 0.6; alpha = clamp01(age * 2); }
      else if (spec.anim === 'fade') alpha = clamp01(age);
      ctx.save();
      ctx.globalAlpha = (1 - leave) * alpha;
      ctx.translate(p.x + shift.dx(p.row) + p.width / 2, p.y + shift.dy + fontPx * 0.85 + lift);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';
      if (spec.plate === 'box') ctx.fillStyle = spec.plateText ?? spec.text;
      else if (isBrandLook) ctx.fillStyle = key ? '#ffe58a' : spec.text;
      else ctx.fillStyle = key || speaking ? accent : spec.text;
      ctx.fillText(p.word, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
};
