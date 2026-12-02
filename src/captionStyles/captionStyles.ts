import type { CaptionPosition, CaptionStyle, CaptionStyleOverrides } from './captionStyleTypes.ts';
import { BOX_ARABIC_FONT, drawsInBoxArabicFont, drawsInBundledArabicFont } from './captionStylesAss.ts';

/**
 * The first twenty looks, all drawable with ASS (ffmpeg's ass filter), so they burn into any clip with word times.
 * Fonts are the ones every Windows computer has. Where the app has its bundled open-licence fonts next to the subtitle file (the Export page and
 * Reel Maker renders), the looks that use Impact, Courier New, Georgia, Comic Sans or Segoe Print draw in a stand-in instead (`bundledFont`).
 * Names and colours are ours.
 */

/**
 * The bundled open-licence stand-ins (resources/fonts/captions) for the Windows fonts the looks name. The scale makes the stand-in as tall as
 * the Windows font at the same ASS size: the cap height of the original over the stand-in, measured with the real ffmpeg at size 100 (Impact 65
 * over Bebas Neue 54, Courier New 53 over Courier Prime 45, Georgia 61 over Lora 47, Comic Sans 60 over Comic Neue 51, Segoe Print 46 over Kalam 45).
 */
export const STAND_IN_FONTS = {
  impact: { family: 'Bebas Neue', scale: 1.2 },
  courier: { family: 'Courier Prime', scale: 1.18 },
  georgia: { family: 'Lora', scale: 1.28 },
  comic: { family: 'Comic Neue', scale: 1.17 },
  print: { family: 'Kalam', scale: 1.05 },
} as const;

const base = {
  italic: false,
  uppercase: false,
  outlineWidth: 6,
  shadow: 0,
  position: 'bottom',
  wordsPerLine: 6,
  animation: 'none',
  highlightMode: 'word-colour',
  renderer: 'ass',
} as const;

const looks: CaptionStyle[] = [
  { ...base, id: 'clean-white', rtl: 'good', name: 'Clean White', bestFor: 'Any talking video', font: 'Segoe UI', size: 5.4, bold: true, primary: '#FFFFFF', highlight: '#FFE14D', outline: '#000000' },
  { ...base, id: 'studio-plain', rtl: 'good', name: 'Studio Plain', bestFor: 'Interviews and lectures', font: 'Arial', size: 5, bold: false, primary: '#FFFFFF', highlight: '#FFFFFF', outline: '#000000', outlineWidth: 4, shadow: 6, animation: 'fade', highlightMode: 'none', wordsPerLine: 8 },
  { ...base, id: 'yellow-pop', rtl: 'fallback', name: 'Yellow Pop', bestFor: 'Short vertical clips', font: 'Impact', bundledFont: STAND_IN_FONTS.impact, size: 7, bold: false, uppercase: true, primary: '#FFFFFF', highlight: '#FFD400', outline: '#000000', outlineWidth: 9, animation: 'pop', highlightMode: 'word-pop', wordsPerLine: 3, position: 'middle' },
  { ...base, id: 'big-stack', rtl: 'good', name: 'Big Stack', bestFor: 'Punchy hooks', font: 'Arial', size: 8, bold: true, uppercase: true, primary: '#FFFFFF', highlight: '#3DDC84', outline: '#000000', outlineWidth: 8, shadow: 5, animation: 'pop', highlightMode: 'word-colour', wordsPerLine: 2, position: 'middle' },
  { ...base, id: 'dark-box', rtl: 'good', name: 'Dark Box', bestFor: 'Busy backgrounds', font: 'Segoe UI', size: 5, bold: true, primary: '#FFFFFF', highlight: '#7FD1FF', outline: '#000000', outlineWidth: 0, box: { colour: '#141414', padding: 22 }, animation: 'fade' },
  { ...base, id: 'light-box', rtl: 'good', name: 'Light Box', bestFor: 'Dark footage, tutorials', font: 'Segoe UI', size: 5, bold: true, primary: '#111111', highlight: '#C2185B', outline: '#FFFFFF', outlineWidth: 0, box: { colour: '#FFFFFF', padding: 22 }, animation: 'fade' },
  { ...base, id: 'marker-block', rtl: 'good', name: 'Marker Block', bestFor: 'Explainers and tips', font: 'Arial', size: 5.6, bold: true, primary: '#FFFFFF', highlight: '#FFD400', outline: '#000000', outlineWidth: 6, highlightMode: 'word-box', wordsPerLine: 5 },
  { ...base, id: 'blue-block', rtl: 'good', name: 'Blue Block', bestFor: 'Business and tech', font: 'Segoe UI', size: 5.4, bold: true, primary: '#FFFFFF', highlight: '#2F6BFF', outline: '#0A1633', outlineWidth: 6, highlightMode: 'word-box', wordsPerLine: 5 },
  { ...base, id: 'cyan-edge', rtl: 'good', name: 'Cyan Edge', bestFor: 'Night, gaming, sci-fi', font: 'Segoe UI', size: 5.4, bold: true, primary: '#FFFFFF', highlight: '#00F0FF', outline: '#0066CC', outlineWidth: 9, shadow: 4, highlightMode: 'word-colour' },
  { ...base, id: 'ember', rtl: 'fallback', name: 'Ember', bestFor: 'Action and energy', font: 'Impact', bundledFont: STAND_IN_FONTS.impact, size: 6.6, bold: false, uppercase: true, primary: '#FFF3E0', highlight: '#FF7A1A', outline: '#3A0A00', outlineWidth: 9, animation: 'pop', highlightMode: 'word-pop', wordsPerLine: 3, position: 'middle' },
  { ...base, id: 'typed', rtl: 'avoid', name: 'Typed', bestFor: 'Stories and facts', font: 'Courier New', bundledFont: STAND_IN_FONTS.courier, size: 5, bold: true, primary: '#FFFFFF', highlight: '#FFFFFF', outline: '#000000', outlineWidth: 6, animation: 'typewriter', highlightMode: 'none', wordsPerLine: 7 },
  { ...base, id: 'rise', rtl: 'good', name: 'Rise', bestFor: 'Calm voice-overs', font: 'Segoe UI', size: 5.2, bold: true, primary: '#FFFFFF', highlight: '#FFB4C8', outline: '#000000', outlineWidth: 6, animation: 'slide-up' },
  { ...base, id: 'soft-serif', rtl: 'fallback', name: 'Soft Serif', bestFor: 'Documentary and essays', font: 'Georgia', bundledFont: STAND_IN_FONTS.georgia, size: 5, bold: false, primary: '#F6F1E7', highlight: '#F6F1E7', outline: '#000000', outlineWidth: 5, shadow: 4, animation: 'fade', highlightMode: 'none', wordsPerLine: 8 },
  { ...base, id: 'cinema-low', rtl: 'fallback', name: 'Cinema Low', bestFor: 'Film dialogue', font: 'Georgia', bundledFont: STAND_IN_FONTS.georgia, size: 4.4, bold: false, italic: true, primary: '#E8E8E8', highlight: '#E8E8E8', outline: '#000000', outlineWidth: 5, shadow: 3, animation: 'fade', highlightMode: 'none', wordsPerLine: 9, offset: 2 },
  { ...base, id: 'terminal', rtl: 'fallback', name: 'Terminal', bestFor: 'Code and gadget videos', font: 'Consolas', size: 4.8, bold: true, primary: '#39FF14', highlight: '#39FF14', outline: '#000000', outlineWidth: 0, box: { colour: '#050A05', padding: 20 }, animation: 'typewriter', highlightMode: 'none', wordsPerLine: 7 },
  { ...base, id: 'comic-shout', rtl: 'fallback', name: 'Comic Shout', bestFor: 'Fun, kids, memes', font: 'Comic Sans MS', bundledFont: STAND_IN_FONTS.comic, size: 6.4, bold: true, uppercase: true, primary: '#FFFFFF', highlight: '#FF3B30', outline: '#1A1A1A', outlineWidth: 10, animation: 'pop', highlightMode: 'word-pop', wordsPerLine: 3, position: 'middle' },
  { ...base, id: 'quiet-mono', rtl: 'good', name: 'Quiet Mono', bestFor: 'Minimal, art videos', font: 'Segoe UI', size: 4.6, bold: false, primary: '#FFFFFF', highlight: '#FFFFFF', outline: '#000000', outlineWidth: 0, shadow: 7, highlightMode: 'none', wordsPerLine: 8 },
  { ...base, id: 'top-banner', rtl: 'good', name: 'Top Banner', bestFor: 'Keeping the lower third free', font: 'Arial', size: 5, bold: true, primary: '#FFFFFF', highlight: '#FFE14D', outline: '#000000', outlineWidth: 6, position: 'top', wordsPerLine: 6 },
  { ...base, id: 'one-word', rtl: 'fallback', name: 'One Word', bestFor: 'Fast, loud reels', font: 'Impact', bundledFont: STAND_IN_FONTS.impact, size: 11, bold: false, uppercase: true, primary: '#FFFFFF', highlight: '#FFFFFF', outline: '#000000', outlineWidth: 8, animation: 'pop', highlightMode: 'none', wordsPerLine: 1, position: 'middle' },
  { ...base, id: 'karaoke-rose', rtl: 'good', name: 'Karaoke Rose', bestFor: 'Songs and lyrics', font: 'Segoe UI', size: 5.8, bold: true, primary: '#FFFFFF', highlight: '#FF5E9C', outline: '#2A0A1A', outlineWidth: 8, shadow: 4, wordsPerLine: 8 },
  { ...base, id: 'sunrise', rtl: 'fallback', name: 'Sunrise', bestFor: 'Food, travel, lifestyle', font: 'Trebuchet MS', size: 5.6, bold: true, primary: '#FFF4E0', highlight: '#FF9F43', outline: '#7A2E00', outlineWidth: 7, shadow: 3, animation: 'slide-up' },
  { ...base, id: 'ocean-calm', rtl: 'good', name: 'Ocean Calm', bestFor: 'Wellness and nature', font: 'Tahoma', size: 5.2, bold: true, primary: '#FFFFFF', highlight: '#5EEAD4', outline: '#0B3A4A', outlineWidth: 7, shadow: 4, animation: 'fade' },
  { ...base, id: 'violet-glow', rtl: 'good', name: 'Violet Glow', bestFor: 'Music, beauty, night', font: 'Segoe UI', size: 5.8, bold: true, primary: '#FFFFFF', highlight: '#C084FC', outline: '#4C1D95', outlineWidth: 11, shadow: 5, animation: 'pop' },
  { ...base, id: 'newsroom', rtl: 'good', name: 'Newsroom', bestFor: 'News and updates', font: 'Arial', size: 4.8, bold: true, uppercase: true, primary: '#FFFFFF', highlight: '#FFE14D', outline: '#000000', outlineWidth: 0, box: { colour: '#B91C1C', padding: 20 }, wordsPerLine: 7 },
  { ...base, id: 'plain-yellow', rtl: 'good', name: 'Plain Yellow', bestFor: 'Films and plain subtitles', font: 'Arial', size: 4.8, bold: false, primary: '#FFE14D', highlight: '#FFE14D', outline: '#000000', outlineWidth: 4, shadow: 4, highlightMode: 'none', wordsPerLine: 8 },
  { ...base, id: 'pen-note', rtl: 'fallback', name: 'Pen Note', bestFor: 'Notes, school, how-tos', font: 'Segoe Print', bundledFont: STAND_IN_FONTS.print, size: 5, bold: false, primary: '#1B1B1B', highlight: '#D12F2F', outline: '#1B1B1B', outlineWidth: 0, box: { colour: '#FFF3A6', padding: 22 }, animation: 'fade', wordsPerLine: 5 },
  { ...base, id: 'green-slate', rtl: 'fallback', name: 'Green Slate', bestFor: 'Lessons and explainers', font: 'Verdana', size: 4.8, bold: false, primary: '#F5F5F0', highlight: '#FFD166', outline: '#1F3D2B', outlineWidth: 0, box: { colour: '#1F3D2B', padding: 22 }, animation: 'fade' },
  { ...base, id: 'gold-serif', rtl: 'fallback', name: 'Gold Serif', bestFor: 'Luxury, trailers, quotes', font: 'Palatino Linotype', size: 5.2, bold: true, primary: '#F5D78A', highlight: '#FFFFFF', outline: '#2B1B00', outlineWidth: 7, shadow: 5, animation: 'fade' },
  { ...base, id: 'hot-pink', rtl: 'good', name: 'Hot Pink', bestFor: 'Dance, fashion, nightlife', font: 'Segoe UI', size: 5.6, bold: true, uppercase: true, primary: '#FFFFFF', highlight: '#FF2E93', outline: '#B3005F', outlineWidth: 9, shadow: 4, animation: 'pop', highlightMode: 'word-pop', wordsPerLine: 4 },
  { ...base, id: 'centre-stage', rtl: 'good', name: 'Centre Stage', bestFor: 'Statements and quotes', font: 'Segoe UI', size: 6.2, bold: true, position: 'middle', primary: '#FFFFFF', highlight: '#7FD1FF', outline: '#000000', outlineWidth: 7, shadow: 4, animation: 'fade', wordsPerLine: 4 },
  // Glow looks (plan 46): a blurred copy of the line under the sharp text. They need no measuring, and Segoe UI has Arabic letters.
  { ...base, id: 'tube-light', rtl: 'good', name: 'Tube Light', bestFor: 'Night, music, gaming', font: 'Segoe UI', size: 5.8, bold: true, primary: '#FFFFFF', highlight: '#7DF9FF', outline: '#0077B6', outlineWidth: 3, glow: { colour: '#00B7FF', radius: 34, strength: 80 }, wordsPerLine: 5 },
  { ...base, id: 'soft-halo', rtl: 'good', name: 'Soft Halo', bestFor: 'Dark footage, calm scenes', font: 'Segoe UI', size: 5.2, bold: true, primary: '#FFFFFF', highlight: '#FFFFFF', outline: '#10203A', outlineWidth: 3, glow: { colour: '#FFFFFF', radius: 28, strength: 60 }, animation: 'fade', highlightMode: 'none', wordsPerLine: 7 },
  { ...base, id: 'lantern', rtl: 'good', name: 'Lantern', bestFor: 'Warm stories, travel, evenings', font: 'Segoe UI', size: 5.6, bold: true, primary: '#FFF3D6', highlight: '#FFC857', outline: '#5A2A00', outlineWidth: 3, glow: { colour: '#FF9A1F', radius: 32, strength: 72 }, animation: 'fade', wordsPerLine: 5 },
  // Rounded boxes (plan 46, slice 2): a box with round corners where the line can be measured; other lines keep the square box of `box`.
  { ...base, id: 'pebble', rtl: 'good', name: 'Pebble', bestFor: 'Busy backgrounds, a softer box', font: 'Segoe UI', size: 5, bold: true, primary: '#FFFFFF', highlight: '#FFD166', outline: '#000000', outlineWidth: 0, box: { colour: '#1B2430', padding: 22 }, roundedBox: { radius: 42 }, animation: 'fade', wordsPerLine: 5 },
  { ...base, id: 'milk-card', rtl: 'good', name: 'Milk Card', bestFor: 'Dark footage, friendly tutorials', font: 'Segoe UI', size: 5, bold: true, primary: '#1F1F1F', highlight: '#D6336C', outline: '#FFFFFF', outlineWidth: 0, box: { colour: '#FFF8EC', padding: 22 }, roundedBox: { radius: 30 }, animation: 'fade', wordsPerLine: 5 },
];

export const CAPTION_STYLES: readonly CaptionStyle[] = looks;

/** The look picked first in the picker. (Without any style, toAss still writes the old single look unchanged.) */
export const DEFAULT_CAPTION_STYLE_ID = 'clean-white';

export const getCaptionStyle = (id: string | null | undefined): CaptionStyle =>
  CAPTION_STYLES.find((style) => style.id === id) ?? CAPTION_STYLES.find((style) => style.id === DEFAULT_CAPTION_STYLE_ID)!;

const HEX = /^#[0-9a-fA-F]{6}$/;

/** A look with the person's changes on top. Values that are not valid are ignored. */
export const applyCaptionOverrides = (style: CaptionStyle, overrides: CaptionStyleOverrides | null | undefined): CaptionStyle => {
  if (!overrides) return style;
  const next = { ...style };
  for (const key of ['primary', 'highlight', 'outline'] as const) {
    const value = overrides[key];
    if (typeof value === 'string' && HEX.test(value)) next[key] = value.toUpperCase();
  }
  if (typeof overrides.size === 'number' && Number.isFinite(overrides.size)) next.size = Math.min(14, Math.max(3, overrides.size));
  if (overrides.position === 'top' || overrides.position === 'middle' || overrides.position === 'bottom') next.position = overrides.position;
  if (typeof overrides.wordsPerLine === 'number' && Number.isFinite(overrides.wordsPerLine)) next.wordsPerLine = Math.min(12, Math.max(1, Math.round(overrides.wordsPerLine)));
  if (typeof overrides.uppercase === 'boolean') next.uppercase = overrides.uppercase;
  return next;
};

/**
 * A look with a place for its captions chosen by whoever lays out the picture (a promo template, APP-233): the position and, for the top or the
 * bottom, the distance from the edge replace the look's own. Without a placement the look is returned as it is.
 */
export const applyCaptionPlacement = (style: CaptionStyle, placement: { position: CaptionPosition; offset?: number } | null | undefined): CaptionStyle => {
  if (!placement) return style;
  const next: CaptionStyle = { ...style, position: placement.position };
  if (placement.position === 'middle') delete next.offset;
  else next.offset = Number.isFinite(placement.offset) ? placement.offset : 0;
  return next;
};

/** Fonts that carry Arabic letters on a computer with the fonts the looks use (Windows). A look whose font is not here cannot be `good` for Urdu or Arabic. */
export const ARABIC_CAPABLE_FONTS: readonly string[] = ['Segoe UI', 'Arial', 'Tahoma'];

const rgba = (hex: string, alpha: number): string => {
  const match = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(hex);
  const [r, g, b] = match ? [match[1], match[2], match[3]].map((part) => parseInt(part, 16)) : [255, 255, 255];
  return `rgba(${r},${g},${b},${Math.round(Math.min(1, Math.max(0, alpha)) * 100) / 100})`;
};

/** The glow of a look as CSS text shadows, for the picker's tiles (the burned-in glow is a blurred copy of the line). Empty for a look without a glow. */
export const glowTextShadow = (style: Pick<CaptionStyle, 'glow'>, px: number): string => {
  if (!style.glow) return '';
  const blur = Math.max(2, Math.round(px * (style.glow.radius / 100)));
  const strength = style.glow.strength / 100;
  return `0 0 ${blur}px ${rgba(style.glow.colour, strength)}, 0 0 ${blur * 2}px ${rgba(style.glow.colour, strength * 0.6)}`;
};

/**
 * A short sentence for the picker: what this look does with Urdu, Arabic and Persian text. `bundledFonts` says the render will have the
 * bundled Arabic fonts (the Export page and Reel Maker copy them next to the subtitle file; the Voice page's ASS file does not), which are
 * used by the looks whose own font has no Arabic letters, except the box looks.
 */
export const rtlNote = (style: Pick<CaptionStyle, 'rtl' | 'box'>, bundledFonts = false): string => (
  style.rtl === 'good' ? 'Urdu and Arabic: drawn in this look'
    : bundledFonts && drawsInBundledArabicFont(style) ? 'Urdu and Arabic: drawn in a bundled Arabic font'
      : drawsInBoxArabicFont(style) ? `Urdu and Arabic: drawn in ${BOX_ARABIC_FONT}, in a clean box`
      : style.rtl === 'fallback' ? 'Urdu and Arabic: shown in a substitute font'
        : 'Urdu and Arabic: not advised, the letters pull apart'
);

/** True when the picker should dim a look in right-to-left mode: it pulls the letters apart and no bundled font replaces its own. */
export const rtlAdvisedAgainst = (style: Pick<CaptionStyle, 'rtl' | 'box'>, bundledFonts = false): boolean => style.rtl === 'avoid' && !(bundledFonts && drawsInBundledArabicFont(style));

/** Words for the tiles when the picker is set to a right-to-left language ("good morning, friends" in Urdu). */
export const RTL_SAMPLE = 'صبح بخیر دوستو';

/** The user's changes to a look, reduced to the known, valid ones (anything else is dropped). Used when settings come from outside, like the Export page. */
export const normalizeCaptionOverrides = (raw: unknown): CaptionStyleOverrides => {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out: CaptionStyleOverrides = {};
  for (const key of ['primary', 'highlight', 'outline'] as const) if (typeof input[key] === 'string' && HEX.test(input[key] as string)) out[key] = (input[key] as string).toUpperCase();
  if (typeof input.size === 'number' && Number.isFinite(input.size)) out.size = Math.min(14, Math.max(3, input.size));
  if (input.position === 'top' || input.position === 'middle' || input.position === 'bottom') out.position = input.position;
  if (typeof input.wordsPerLine === 'number' && Number.isFinite(input.wordsPerLine)) out.wordsPerLine = Math.min(12, Math.max(1, Math.round(input.wordsPerLine)));
  if (typeof input.uppercase === 'boolean') out.uppercase = input.uppercase;
  return out;
};

/** Problems with a look (empty when fine); used by the tests and by anyone adding one. */
export const checkCaptionStyle = (style: CaptionStyle): string[] => {
  const problems: string[] = [];
  if (!/^[a-z][a-z0-9-]*$/.test(style.id)) problems.push('id must be lower-case words joined by dashes');
  if (!style.name.trim() || !style.bestFor.trim() || !style.font.trim()) problems.push('name, bestFor and font are needed');
  for (const key of ['primary', 'highlight', 'outline'] as const) if (!HEX.test(style[key])) problems.push(`${key} is not #RRGGBB`);
  if (style.box && !HEX.test(style.box.colour)) problems.push('box colour is not #RRGGBB');
  if (style.glow) {
    if (!HEX.test(style.glow.colour)) problems.push('glow colour is not #RRGGBB');
    if (!(style.glow.radius >= 5 && style.glow.radius <= 60)) problems.push('glow radius must be 5 to 60');
    if (!(style.glow.strength >= 10 && style.glow.strength <= 100)) problems.push('glow strength must be 10 to 100');
    if (style.box) problems.push('a look has a glow or a box, not both');
  }
  if (style.roundedBox) {
    if (!style.box) problems.push('rounded corners need a box');
    if (!(style.roundedBox.radius >= 0 && style.roundedBox.radius <= 50)) problems.push('roundedBox radius must be 0 to 50');
    if (style.highlightMode === 'word-pop' || style.highlightMode === 'word-box' || style.animation === 'typewriter' || style.animation === 'pop' || style.animation === 'slide-up') problems.push('a rounded box is drawn behind a line that stays put: no pop, slide, typewriter or word block');
  }
  if (!['good', 'fallback', 'avoid'].includes(style.rtl)) problems.push('rtl must be good, fallback or avoid');
  if (style.rtl === 'good' && !ARABIC_CAPABLE_FONTS.includes(style.font)) problems.push(`rtl is good but ${style.font} has no Arabic letters`);
  if (style.bundledFont) {
    const known = Object.values(STAND_IN_FONTS).some((stand) => stand.family === style.bundledFont!.family);
    if (!known) problems.push(`${style.bundledFont.family} is not one of the bundled stand-in fonts`);
    if (!(style.bundledFont.scale >= 0.8 && style.bundledFont.scale <= 1.6)) problems.push('bundledFont scale must be 0.8 to 1.6');
  }
  if (!(style.size >= 3 && style.size <= 14)) problems.push('size must be 3 to 14');
  if (!(style.wordsPerLine >= 1 && style.wordsPerLine <= 12)) problems.push('wordsPerLine must be 1 to 12');
  if (!(style.outlineWidth >= 0 && style.outlineWidth <= 20)) problems.push('outlineWidth must be 0 to 20');
  if (!(style.shadow >= 0 && style.shadow <= 20)) problems.push('shadow must be 0 to 20');
  return problems;
};
