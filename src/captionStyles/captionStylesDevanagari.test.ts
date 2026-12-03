import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCaptions, type TimedWord } from '../services/voiceTiming.ts';
import { CAPTION_STYLES, getCaptionStyle } from './captionStyles.ts';
import { ARABIC_FONT, DEVANAGARI_FONT, DEVANAGARI_FONT_SCALE, isMostlyDevanagari, renderStyledAss, type LineMetrics } from './captionStylesAss.ts';

// APP-262: a Hindi (Devanagari) caption line is drawn in the bundled Noto Sans Devanagari in every look, when the renderer has the bundled fonts next to
// the subtitle file, at the size that makes it as big as the system's font drew it. Without the bundled fonts nothing changes (a file that travels to
// other programs keeps the look's own font). Real-ffmpeg checks of the pictures are in electron/caption-devanagari-lines.test.js.

const HINDI: TimedWord[] = [
  { text: 'आइए', start: 0.1, end: 0.4 }, { text: 'साथ', start: 0.5, end: 0.8 },
  { text: 'काम', start: 0.9, end: 1.2 }, { text: 'करें', start: 1.3, end: 1.6 },
];
const ENGLISH: TimedWord[] = [
  { text: 'Hello', start: 0.1, end: 0.4 }, { text: 'there', start: 0.5, end: 0.8 }, { text: 'this', start: 0.9, end: 1.2 }, { text: 'is', start: 1.3, end: 1.6 },
];
const URDU: TimedWord[] = [
  { text: 'یہ', start: 0.1, end: 0.5 }, { text: 'ایک', start: 0.5, end: 0.9 }, { text: 'چھوٹا', start: 0.9, end: 1.3 }, { text: 'ٹیسٹ', start: 1.3, end: 1.8 },
];
const W = 1080;
const H = 1920;
const make = (id: string, words: TimedWord[], bundledFonts: boolean | undefined, extra: Record<string, unknown> = {}) => formatCaptions(words, 'ass', { width: W, height: H, style: getCaptionStyle(id), bundledFonts, ...extra });
const baseSize = (id: string) => { const style = getCaptionStyle(id); return Math.max(8, Math.round(Math.min(W, H) * (style.size / 100) * 1.2)); };
const tagOf = (id: string) => `\\fn${DEVANAGARI_FONT}\\fs${Math.max(8, Math.round(baseSize(id) * DEVANAGARI_FONT_SCALE))}`;
const dialogue = (ass: string) => ass.split('\n').filter((line) => line.startsWith('Dialogue:'));

test('isMostlyDevanagari: Hindi and Marathi lines, with digits and punctuation, yes; Latin, Arabic-script, digits alone and empty no; a Hindi line with one brand name yes', () => {
  assert.equal(isMostlyDevanagari('आइए साथ काम करें'), true);
  assert.equal(isMostlyDevanagari('फ़ोन 555 0177, आज ही बुक करें!'), true);
  assert.equal(isMostlyDevanagari('हमारा नया iPhone ऐप आ गया'), true, 'a brand name in a Hindi line does not change the font');
  assert.equal(isMostlyDevanagari('मराठी भाषा'), true);
  assert.equal(isMostlyDevanagari('Hello there'), false);
  assert.equal(isMostlyDevanagari('555 0177'), false);
  assert.equal(isMostlyDevanagari('یہ ایک ٹیسٹ'), false);
  assert.equal(isMostlyDevanagari('Open the new Mumbai store आज'), false, 'a Latin line with one Hindi word stays in the look\'s font');
  assert.equal(isMostlyDevanagari(''), false);
});

test('with the bundled fonts every look draws a Hindi line in Noto Sans Devanagari at the scaled size, first in the line; without them nothing changes', () => {
  for (const style of CAPTION_STYLES) {
    const withFonts = dialogue(make(style.id, HINDI, true));
    assert.ok(withFonts.length > 0, style.id);
    const hindiLines = withFonts.filter((line) => /आइए|साथ|काम|करें/.test(line));
    assert.ok(hindiLines.length > 0, style.id);
    for (const line of hindiLines) {
      // The tag opens the text of the line (after the entrance tags and, for a drawn box, not on the box event itself).
      if (/\\p1\}/.test(line)) continue;
      assert.ok(line.includes(`{${tagOf(style.id)}}`), `${style.id}: ${line.slice(0, 160)}`);
    }
    assert.ok(!make(style.id, HINDI, false).includes(DEVANAGARI_FONT), `${style.id}: no bundled fonts, no Devanagari font`);
    assert.ok(!make(style.id, HINDI, undefined).includes(DEVANAGARI_FONT), `${style.id}: not asked for, not used`);
    assert.equal(make(style.id, HINDI, false), make(style.id, HINDI, undefined), `${style.id}: false and absent are the same file`);
  }
});

test('the word that pops or is boxed returns to the Devanagari font after its highlight (the reset names the font again)', () => {
  for (const id of CAPTION_STYLES.filter((style) => style.highlightMode === 'word-pop' || style.highlightMode === 'word-box').map((style) => style.id)) {
    const lines = dialogue(make(id, HINDI, true));
    assert.ok(lines.some((line) => line.includes(`{\\r${tagOf(id)}}`)), `${id}: the reset after the highlighted word keeps the font`);
  }
});

test('English, Arabic-script and Hebrew lines are not touched: the Latin look keeps its font, Urdu its own bundled font', () => {
  for (const style of CAPTION_STYLES) {
    assert.ok(!make(style.id, ENGLISH, true).includes(DEVANAGARI_FONT), `${style.id}: English`);
    assert.ok(!make(style.id, URDU, true).includes(DEVANAGARI_FONT), `${style.id}: Urdu`);
  }
  // Yellow Pop's own font (Impact) has no Arabic letters, so its Urdu line goes to the bundled Urdu hand; that is unchanged.
  assert.ok(make('yellow-pop', URDU, true).includes('\\fnNoto Nastaliq Urdu'), 'Urdu still goes to its own font');
  assert.ok(!make('yellow-pop', URDU, true).includes(`\\fn${ARABIC_FONT}`) && !make('yellow-pop', URDU, true).includes(DEVANAGARI_FONT));
  // An English line names no extra font and no extra size: its text starts as it did (no override tag before the words in a look with no stand-in).
  assert.ok(!/\{\\fn[^}]*\}Hello/.test(make('clean-white', ENGLISH, true)));
});

test('the size is the look\'s own nominal size times the scale, whatever stand-in font the look has (Yellow Pop names Bebas Neue for Latin lines)', () => {
  for (const id of ['yellow-pop', 'soft-serif', 'typed', 'pen-note', 'comic-shout']) {
    const ass = make(id, HINDI, true);
    assert.match(ass, /Style: Default,[^,]+,\d+,/);
    assert.ok(ass.includes(tagOf(id)), `${id}: ${tagOf(id)}`);
  }
});

test('a drawn box is measured in the Devanagari font at the Devanagari size, and sits on the line that is drawn', () => {
  const asked: Array<{ text: string; family: string; size: number }> = [];
  const measureLine = (text: string, font: { family: string; bold: boolean; italic: boolean; size: number }): LineMetrics | null => {
    asked.push({ text, family: font.family, size: font.size });
    return { width: 400, baseline: font.size * 0.7, ascent: font.size * 0.5, descent: font.size * 0.2 };
  };
  const style = getCaptionStyle('pebble');
  const out = renderStyledAss([{ cue: { start: 0.1, end: 1.7, text: 'आइए साथ काम करें' }, words: HINDI }], { width: W, height: H, bundledFonts: true, measureLine }, style);
  const expectedSize = Math.max(8, Math.round(baseSize('pebble') * DEVANAGARI_FONT_SCALE));
  assert.ok(asked.length > 0, 'the box was measured');
  for (const call of asked) { assert.equal(call.family, DEVANAGARI_FONT); assert.equal(call.size, expectedSize); }
  assert.match(out, /Style: Rounded,/);
  assert.ok(/\{\\an7\\pos\(\d+,\d+\)[^}]*\\p1\}m /.test(out), 'the drawn box is there');
  // The same line without the bundled fonts is measured in the look\'s own font at its own size, as before.
  asked.length = 0;
  renderStyledAss([{ cue: { start: 0.1, end: 1.7, text: 'आइए साथ काम करें' }, words: HINDI }], { width: W, height: H, bundledFonts: false, measureLine }, style);
  for (const call of asked) assert.notEqual(call.family, DEVANAGARI_FONT);
});

test('an English line is measured as before with the bundled fonts on', () => {
  const asked: string[] = [];
  const measureLine = (_text: string, font: { family: string; size: number }): LineMetrics | null => { asked.push(`${font.family}@${font.size}`); return { width: 400, baseline: font.size * 0.7, ascent: font.size * 0.5, descent: font.size * 0.2 }; };
  renderStyledAss([{ cue: { start: 0.1, end: 1.7, text: 'Hello there this is' }, words: ENGLISH }], { width: W, height: H, bundledFonts: true, measureLine }, getCaptionStyle('pebble'));
  assert.ok(asked.length > 0);
  assert.ok(asked.every((entry) => !entry.startsWith(DEVANAGARI_FONT)));
});
