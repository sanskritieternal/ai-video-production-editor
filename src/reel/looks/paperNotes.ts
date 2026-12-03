import { DEFAULT_FONTS, clamp01, currentLine, easeOut, isKey, layoutWords, seeded, spanOf, unitOf, wordStarts, type Ctx, type ReelFrameInput } from './sceneKit.ts';
import { pushDown } from './stage.ts';

/** Paper notes: warm ruled paper, a taped note card per line, and a marker stroke over the key words. */

const PAPER = '#f4ecd8';
const RULE = 'rgba(70,90,140,0.14)';
const CARD = '#fffdf6';
const INK = '#2a2833';
const MARKER = '#ffd54a';
const CTA_MARKER = '#8fe0b0';

export const drawPaperNotes = (ctx: Ctx, input: ReelFrameInput): void => {
  const { width, height, lines, t, rtl } = input;
  const font = input.fonts?.hand ?? DEFAULT_FONTS.hand;
  const unit = unitOf(width, height);
  const span = spanOf(width, height);
  ctx.save();
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = RULE;
  ctx.lineWidth = Math.max(1, unit / 540);
  const gap = Math.round(unit / 15);
  for (let y = gap * 2; y < height; y += gap) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(210,80,80,0.25)';
  ctx.beginPath(); ctx.moveTo(width * (rtl ? 0.92 : 0.08), 0); ctx.lineTo(width * (rtl ? 0.92 : 0.08), height); ctx.stroke();

  const shown = currentLine(lines, t);
  if (shown) {
    const { line, next } = shown;
    const enter = easeOut((t - (line.start - 0.18)) / 0.32);
    const leaveStart = (next?.start ?? line.end + 0.6) - 0.18;
    const leave = clamp01((t - leaveStart) / 0.2);
    const alpha = enter * (1 - leave);
    const tilt = (seeded(line.index + 3) - 0.5) * 0.05;
    const fontPx = Math.round(unit * (line.text.length > 40 ? 0.08 : 0.095));
    const maxText = span * 0.7;
    ctx.font = `${fontPx}px ${font}`;
    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left'; // physical left: right-to-left text would otherwise end at x instead of starting there
    const words = line.text.split(/\s+/).filter(Boolean);
    const lineHeight = Math.round(fontPx * 1.45);
    const probe = layoutWords(ctx, words, maxText, 0, 0, lineHeight, rtl, fontPx * 0.28);
    const padX = unit * 0.07;
    const padY = fontPx * 0.9;
    const cardW = Math.min(span * 0.86, maxText + padX * 2);
    const cardH = probe.height + padY * 2 - fontPx * 0.3;
    const rise = (1 - enter) * height * 0.04;
    ctx.translate(width / 2, pushDown(input, height * 0.46, cardH) + rise);
    ctx.rotate(tilt);
    ctx.globalAlpha = alpha;

    ctx.shadowColor = 'rgba(40,30,10,0.28)';
    ctx.shadowBlur = unit * 0.03;
    ctx.shadowOffsetY = unit * 0.012;
    ctx.fillStyle = line.role === 'cta' ? '#f1fbf4' : CARD;
    ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(255,214,120,0.75)';
    ctx.save();
    ctx.translate(0, -cardH / 2);
    ctx.rotate(-0.04);
    ctx.fillRect(-unit * 0.09, -unit * 0.025, unit * 0.18, unit * 0.05);
    ctx.restore();

    const placed = layoutWords(ctx, words, maxText, 0, -cardH / 2 + padY + fontPx * 0.55, lineHeight, rtl, fontPx * 0.28).placed;
    const starts = wordStarts(line);
    const marker = line.role === 'cta' ? CTA_MARKER : MARKER;
    for (const p of placed) {
      if (!isKey(line, p.word)) continue;
      const sweep = easeOut((t - starts[p.index]) / 0.35);
      if (sweep <= 0) continue;
      ctx.fillStyle = marker;
      const h = fontPx * 0.62;
      const left = rtl ? p.x + p.width * (1 - sweep) : p.x;
      ctx.fillRect(left - fontPx * 0.06, p.y + fontPx * 0.08 - h * 0.1, p.width * sweep + fontPx * 0.12, h);
    }
    ctx.fillStyle = INK;
    for (const p of placed) {
      if (t < starts[p.index] - 0.05) { ctx.globalAlpha = alpha * 0.28; } else { ctx.globalAlpha = alpha; }
      ctx.fillText(p.word, p.x, p.y + fontPx * 0.62);
    }
  }
  ctx.restore();
};
