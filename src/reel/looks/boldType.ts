import { DEFAULT_FONTS, clamp01, currentLine, easeBack, isKey, layoutWords, revealShift, spanOf, unitOf, wordStarts, type Ctx, type ReelFrameInput } from './sceneKit.ts';
import { pushDown } from './stage.ts';

/** Bold typography: a dark picture, one line of big words at a time, each word popping in on the moment it is said. */

const BG_TOP = '#0b0b12';
const BG_BOTTOM = '#17172a';
const WHITE = '#ffffff';
const ACCENT = '#ffd54a';
const ACCENT_CTA = '#7be0a8';

export const drawBoldType = (ctx: Ctx, input: ReelFrameInput): void => {
  const { width, height, lines, t, rtl } = input;
  const font = input.fonts?.display ?? DEFAULT_FONTS.display;
  ctx.save();
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, BG_TOP);
  gradient.addColorStop(1, BG_BOTTOM);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const shown = currentLine(lines, t);
  if (shown) {
    const { line, next } = shown;
    const leave = clamp01((t - ((next?.start ?? line.end + 0.6) - 0.15)) / 0.15);
    const fontPx = Math.round(unitOf(width, height) * (line.text.length > 40 ? 0.13 : 0.16));
    ctx.font = `${rtl ? 'bold ' : ''}${fontPx}px ${font}`;
    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textBaseline = 'alphabetic';
    const words = line.text.split(/\s+/).filter(Boolean).map((word) => (rtl ? word : word.toUpperCase()));
    const lineHeight = Math.round(fontPx * 1.08);
    const probe = layoutWords(ctx, words, spanOf(width, height) * 0.84, width / 2, 0, lineHeight, rtl, fontPx * 0.22);
    const top = pushDown(input, height * 0.5, probe.height) - probe.height / 2;
    const { placed } = layoutWords(ctx, words, spanOf(width, height) * 0.84, width / 2, top, lineHeight, rtl, fontPx * 0.22);
    const starts = wordStarts(line);
    // What is on screen stays centred while the line fills (a word slides over when the next one arrives).
    const shift = revealShift(placed, starts, t, width / 2, lineHeight, Math.round(probe.height / lineHeight));
    const accent = line.role === 'cta' ? ACCENT_CTA : ACCENT;
    ctx.globalAlpha = 1 - leave;
    for (const p of placed) {
      const age = (t - starts[p.index]) / 0.28;
      if (age <= 0) continue;
      const scale = 0.55 + 0.45 * easeBack(age);
      const speaking = t >= starts[p.index] && (p.index + 1 >= placed.length || t < starts[p.index + 1]);
      const key = isKey(line, line.text.split(/\s+/)[p.index] ?? p.word);
      ctx.save();
      ctx.translate(p.x + shift.dx(p.row) + p.width / 2, p.y + shift.dy + fontPx * 0.8);
      ctx.scale(scale, scale);
      ctx.lineJoin = 'round';
      ctx.lineWidth = fontPx * 0.09;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.fillStyle = key || speaking ? accent : WHITE;
      ctx.textAlign = 'center';
      ctx.strokeText(p.word, 0, 0);
      ctx.fillText(p.word, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
};
