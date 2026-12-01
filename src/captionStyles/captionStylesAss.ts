import type { Cue, TimedWord } from '../services/voiceTiming.ts';
import type { CaptionStyle } from './captionStyleTypes.ts';

/**
 * Turns a CaptionStyle and timed cues into an ASS file. Called by toAss() in voiceTiming.ts when a look carries a style;
 * without a style toAss keeps writing the old single look, byte for byte.
 *
 * Only types come from voiceTiming.ts, so the two files do not import each other at run time.
 */

type Group = { cue: Cue; words: TimedWord[] };

export type StyledAssOptions = {
  width?: number;
  height?: number;
  title?: string;
  speakerLabels?: boolean;
};

const pad = (value: number, width: number) => String(value).padStart(width, '0');
const assClock = (seconds: number) => {
  const cs = Math.round(Math.max(0, seconds) * 100);
  return `${Math.floor(cs / 360000)}:${pad(Math.floor((cs % 360000) / 6000), 2)}:${pad(Math.floor((cs % 6000) / 100), 2)}.${pad(cs % 100, 2)}`;
};
// Braces start override tags and a backslash starts an escape; a comma would end a field.
/**
 * A line that is mostly Arabic-script or Hebrew letters (Urdu, Arabic, Persian, Hebrew) starts with an invisible right-to-left mark. The
 * style's Encoding is -1 ("work the direction out from the text"), and the mark makes that answer "right to left" even when the line
 * begins with a Latin word (a brand name, a number). Without both, libass lays a right-to-left line out as left-to-right paragraph: every
 * word is shaped right, but the words come in the wrong order, and a highlight sweeps from the wrong end.
 */
export const isMostlyRtl = (text: string): boolean => {
  const rtl = (String(text).match(/[\p{Script=Arabic}\p{Script=Hebrew}]/gu) ?? []).length;
  const ltr = (String(text).match(/[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Devanagari}\p{Script=Bengali}]/gu) ?? []).length;
  return rtl > 0 && rtl > ltr;
};
export const rtlMark = (text: string): string => (isMostlyRtl(text) ? '\u200F' : '');

const assText = (text: string) => String(text).replace(/\{/g, '(').replace(/\}/g, ')').replace(/\\/g, '/').replace(/\s+/g, ' ').trim();
const assField = (text: string) => String(text).replace(/[,\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();

/** '#RRGGBB' to ASS '&HAABBGGRR'. alpha is 0 (solid) to 255 (invisible). Anything unreadable becomes white. */
export const assColour = (hex: string, alpha = 0): string => {
  const match = /^#?([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(String(hex).trim());
  const [r, g, b] = match ? [match[1], match[2], match[3]] : ['FF', 'FF', 'FF'];
  return `&H${alpha.toString(16).toUpperCase().padStart(2, '0')}${b}${g}${r}`.toUpperCase();
};

// Inline colour overrides are &HBBGGRR& (no alpha).
const inlineColourTag = (hex: string) => `&H${assColour(hex).slice(4)}&`;

/** Black text on light colours, white on dark ones (for the word block). */
const textOn = (hex: string): string => {
  const match = /^#?([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(hex);
  if (!match) return '#FFFFFF';
  const [r, g, b] = [match[1], match[2], match[3]].map((part) => parseInt(part, 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#000000' : '#FFFFFF';
};

/** Splits cues so none shows more than `perLine` words; each piece starts when its first word does. */
export const chunkGroupsByWords = (groups: Group[], perLine: number): Group[] => {
  const size = Math.max(1, Math.round(perLine));
  const out: Group[] = [];
  for (const group of groups) {
    if (group.words.length <= size) { out.push(group); continue; }
    const pieces: TimedWord[][] = [];
    for (let i = 0; i < group.words.length; i += size) pieces.push(group.words.slice(i, i + size));
    pieces.forEach((words, index) => {
      const start = index === 0 ? group.cue.start : words[0].start;
      const end = index + 1 < pieces.length ? pieces[index + 1][0].start : group.cue.end;
      out.push({ cue: { ...group.cue, start, end: Math.max(end, start + 0.2), text: words.map((word) => word.text).join(' ') }, words });
    });
  }
  return out;
};

export const renderStyledAss = (groups: Group[], options: StyledAssOptions, style: CaptionStyle): string => {
  const width = Math.max(240, Math.round(Number.isFinite(options.width) && options.width ? options.width : 1920));
  const height = Math.max(240, Math.round(Number.isFinite(options.height) && options.height ? options.height : 1080));
  const portrait = height > width;
  // A vertical picture is read on a phone: its text is a fifth bigger than the same look in landscape.
  const fontSize = Math.max(8, Math.round(Math.min(width, height) * (style.size / 100) * (portrait ? 1.2 : 1)));
  const outlinePx = Math.round(fontSize * (style.outlineWidth / 100));
  const shadowPx = Math.round(fontSize * (style.shadow / 100));
  const boxPx = style.box ? Math.round(fontSize * (style.box.padding / 100)) : 0;
  const marginSide = Math.round(width * 0.04);
  const alignment = style.position === 'top' ? 8 : style.position === 'middle' ? 5 : 2;
  const edge = Math.round(height * ((style.position === 'top' ? 0.08 : portrait ? 0.2 : 0.065) + (style.offset ?? 0) / 100));
  const marginV = style.position === 'middle' ? 0 : edge;
  const font = assField(style.font) || 'Arial';
  const typewriter = style.animation === 'typewriter';
  const perWord = !typewriter && (style.highlightMode === 'word-pop' || style.highlightMode === 'word-box');
  const sweep = !typewriter && style.highlightMode === 'word-colour';

  const primary = sweep ? assColour(style.highlight) : assColour(style.primary);
  const secondary = assColour(style.primary);
  const outlineColour = style.box ? assColour(style.box.colour) : assColour(style.outline);
  const backColour = style.box ? assColour(style.box.colour) : assColour('#000000', 128);
  const styleLine = `Style: Default,${font},${fontSize},${primary},${secondary},${outlineColour},${backColour},${style.bold ? -1 : 0},${style.italic ? -1 : 0},0,0,100,100,0,0,${style.box ? 3 : 1},${style.box ? boxPx : outlinePx},${style.box ? 0 : shadowPx},${alignment},${marginSide},${marginSide},${marginV},-1`;

  // A glow (plan 46): the same line again on a lower layer, in the glow colour with a wide blurred outline. It is a copy of the text, so it keeps
  // the shaping and the right-to-left order of the line above it. A look with a box has no glow.
  const glow = style.glow && !style.box ? style.glow : null;
  const glowBorderPx = glow ? Math.max(2, Math.round(fontSize * (glow.radius / 100))) : 0;
  const glowBlurPx = Math.max(1, Math.round(glowBorderPx * 0.8));
  const glowAlpha = glow ? Math.round(255 * (1 - Math.min(100, Math.max(0, glow.strength)) / 100)).toString(16).toUpperCase().padStart(2, '0') : '00';
  const glowColour = glow ? assColour(glow.colour) : '';
  const glowStyleLine = glow
    ? `Style: Glow,${font},${fontSize},${glowColour},${glowColour},${glowColour},${glowColour},${style.bold ? -1 : 0},${style.italic ? -1 : 0},0,0,100,100,0,0,1,${glowBorderPx},0,${alignment},${marginSide},${marginSide},${marginV},-1`
    : '';
  const glowTags = glow ? `{\\blur${glowBlurPx}\\1a&H${glowAlpha}&\\3a&H${glowAlpha}&}` : '';

  const anchorX = Math.round(width / 2);
  const anchorY = style.position === 'top' ? marginV : style.position === 'middle' ? Math.round(height / 2) : height - marginV;
  const rise = Math.round(fontSize * 0.6);
  const entrance = (first: boolean, last: boolean): string => {
    let tags = '';
    if (first) {
      if (style.animation === 'pop') tags += '\\fscx85\\fscy85\\t(0,140,\\fscx100\\fscy100)';
      if (style.animation === 'slide-up') tags += `\\move(${anchorX},${anchorY + rise},${anchorX},${anchorY},0,160)`;
    }
    if (style.animation === 'fade') tags += `\\fad(${first ? 140 : 0},${last ? 140 : 0})`;
    return tags ? `{${tags}}` : '';
  };

  const cased = (text: string) => (style.uppercase ? text.toUpperCase() : text);
  const hasNoWords = (group: Group) => group.words.length === 0;
  const lines = chunkGroupsByWords(groups, style.wordsPerLine);
  const dialogue: string[] = [];
  const name = (cue: Cue) => (options.speakerLabels === false || !cue.speaker ? '' : assField(cue.speaker));
  // One line on screen from start to end. `lead` is what goes before the words (entrance tags, right-to-left mark), `text` the words with
  // their highlight, `plain` the same words without it. With a glow the line is written twice: the glow copy on layer 0, the sharp text on
  // layer 1; the glow copy does not sweep or pop, only fades and moves with the line. Without a glow the line is the one written before.
  const emit = (start: number, end: number, cue: Cue, lead: string, text: string, plain: string) => {
    if (glow) dialogue.push(`Dialogue: 0,${assClock(start)},${assClock(end)},Glow,${name(cue)},0,0,0,,${glowTags}${lead}${plain}`);
    dialogue.push(`Dialogue: ${glow ? 1 : 0},${assClock(start)},${assClock(end)},Default,${name(cue)},0,0,0,,${lead}${text}`);
  };

  for (const { cue, words } of lines) {
    if (hasNoWords({ cue, words })) {
      const only = assText(cased(cue.text));
      emit(cue.start, cue.end, cue, `${entrance(true, true)}${rtlMark(cue.text)}`, only, only);
      continue;
    }
    const texts = words.map((word) => assText(cased(word.text)));
    if (typewriter) {
      // Karaoke cannot hide a word's outline, so each word gets its own event that shows the line so far.
      words.forEach((word, i) => {
        const start = i === 0 ? cue.start : Math.max(cue.start, word.start);
        const end = i + 1 < words.length ? Math.max(start + 0.05, words[i + 1].start) : Math.max(start + 0.05, cue.end);
        const soFar = texts.slice(0, i + 1).join(' ');
        emit(start, end, cue, rtlMark(cue.text), soFar, soFar);
      });
      continue;
    }
    if (perWord) {
      const hl = inlineColourTag(style.highlight);
      const blockText = inlineColourTag(textOn(style.highlight));
      const blockPx = Math.max(outlinePx + 2, Math.round(fontSize * 0.16));
      words.forEach((word, i) => {
        const start = i === 0 ? cue.start : Math.max(cue.start, word.start);
        const end = i + 1 < words.length ? Math.max(start + 0.05, words[i + 1].start) : Math.max(start + 0.05, cue.end);
        const active = style.highlightMode === 'word-box'
          ? `{\\1c${blockText}\\3c${hl}\\bord${blockPx}}${texts[i]}{\\r}`
          : `{\\1c${hl}\\fscx115\\fscy115}${texts[i]}{\\r}`;
        const text = texts.map((part, j) => (j === i ? active : part)).join(' ');
        emit(start, end, cue, `${entrance(i === 0, i === words.length - 1)}${rtlMark(cue.text)}`, text, texts.join(' '));
      });
      continue;
    }
    let text = texts.join(' ');
    if (sweep) {
      // Each word lasts until the next one starts, so a sweep runs through pauses and the last word to the end of the cue.
      const total = Math.max(1, Math.round((cue.end - cue.start) * 100));
      const starts = words.map((word) => Math.max(0, Math.min(total, Math.round((word.start - cue.start) * 100))));
      for (let i = 1; i < starts.length; i += 1) starts[i] = Math.max(starts[i], starts[i - 1]);
      text = texts.map((part, i) => `{\\kf${(i + 1 < starts.length ? starts[i + 1] : total) - starts[i]}}${part}${i + 1 < texts.length ? ' ' : ''}`).join('');
    }
    emit(cue.start, cue.end, cue, `${entrance(true, true)}${rtlMark(cue.text)}`, text, texts.join(' '));
  }

  return [
    '[Script Info]',
    `Title: ${assField(options.title || 'Voice captions') || 'Voice captions'}`,
    'ScriptType: v4.00+',
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    styleLine,
    ...(glowStyleLine ? [glowStyleLine] : []),
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ...dialogue,
  ].join('\n') + '\n';
};
