/**
 * Measures a line of text in one of the caption looks' fonts, from the font file, for the rounded boxes (plan 46, slice 2).
 *
 *   captionLineMeasurer({ platform?, dirs?, exists? }) -> (text, { family, bold, italic, size }) => { width, baseline, ascent, descent } | null
 *
 * All numbers are pixels at the ASS font size `size`. libass reads an ASS size as the height of the line (the font's Windows ascent plus
 * descent), so the em size is size * unitsPerEm / (winAscent + winDescent); the line's top is the margin for a top line and the baseline lies
 * winAscent below it. `ascent` and `descent` are how far the tallest and the lowest letters reach from the baseline (typographic metrics).
 * Measured against a burned frame in a real ffmpeg: the width is within about 1 percent of the ink, the box sits level with the letters.
 * Null for a font that has no file here, so the look keeps its square box. Pure of Electron, so it runs under node's test runner.
 */

const fs = require('fs');
const path = require('path');
// Loaded when a line is first measured, not at start-up: if the module were ever missing, a rounded look would keep its square box and the app
// would still start (opentype.js was once left out of the packaged app by being a devDependency, and the main process crashed on start).
const loadOpentype = () => require('opentype.js');

// family (lower case) -> [regular, bold, italic, bold italic] on Windows. Only the looks' Latin fonts that have a file there.
const WINDOWS_FILES = {
  'segoe ui': ['segoeui.ttf', 'segoeuib.ttf', 'segoeuii.ttf', 'segoeuiz.ttf'],
  arial: ['arial.ttf', 'arialbd.ttf', 'ariali.ttf', 'arialbi.ttf'],
  verdana: ['verdana.ttf', 'verdanab.ttf', 'verdanai.ttf', 'verdanaz.ttf'],
  tahoma: ['tahoma.ttf', 'tahomabd.ttf', 'tahoma.ttf', 'tahomabd.ttf'],
  georgia: ['georgia.ttf', 'georgiab.ttf', 'georgiai.ttf', 'georgiaz.ttf'],
  'segoe print': ['segoepr.ttf', 'segoeprb.ttf', 'segoepr.ttf', 'segoeprb.ttf'],
};
const DARWIN_FILES = { arial: ['Arial.ttf', 'Arial Bold.ttf', 'Arial Italic.ttf', 'Arial Bold Italic.ttf'], verdana: ['Verdana.ttf', 'Verdana Bold.ttf', 'Verdana Italic.ttf', 'Verdana Bold Italic.ttf'], georgia: ['Georgia.ttf', 'Georgia Bold.ttf', 'Georgia Italic.ttf', 'Georgia Bold Italic.ttf'] };
const DIRS = { win32: ['C:\\Windows\\Fonts'], darwin: ['/System/Library/Fonts/Supplemental', '/Library/Fonts', '/System/Library/Fonts'], linux: [] };
// The stand-in fonts the app bundles (resources/fonts/captions), read from that folder wherever the app runs. One file each (a variable or a single
// weight), so every weight and italic asks for the same file; libass makes a bold or slanted copy when the file has none.
const BUNDLED_FILES = {
  'bebas neue': ['BebasNeue-Regular.ttf'],
  'courier prime': ['CourierPrime-Regular.ttf'],
  lora: ['Lora-Variable.ttf'],
  'comic neue': ['ComicNeue-Bold.ttf'],
  kalam: ['Kalam-Regular.ttf'],
  'noto sans devanagari': ['NotoSansDevanagari-Variable.ttf'],
};
// Devanagari letters are shaped: conjuncts join, vowel signs move before or around the letter. opentype.js adds up the letters' own widths and does not
// shape, which is far off for Hindi, so this family is measured by the canvas module, which shapes the line the way libass does (APP-262; measured with the
// real ffmpeg on five Hindi lines at two sizes, regular and bold: the width is within 0.6 percent of the ink). The canvas module is given the font file
// from the same fonts folder (this family only), and a computer where that fails measures nothing, so the look keeps its square box.
const SHAPED_FAMILIES = { 'noto sans devanagari': 'Noto Sans Devanagari' };
const bundledFolder = () => { try { return require('./caption-fonts').captionFontsDir(); } catch { return null; } };

const captionLineMeasurer = ({ platform = process.platform, dirs = null, exists = fs.existsSync, load = (file) => loadOpentype().loadSync(file), bundledDir } = {}) => {
  const table = platform === 'win32' ? WINDOWS_FILES : platform === 'darwin' ? DARWIN_FILES : {};
  const folders = dirs || DIRS[platform] || [];
  const standInDir = bundledDir === undefined ? bundledFolder() : bundledDir;
  const cache = new Map();
  const shapedContexts = new Map();
  const shapedContext = (shapedFamily) => {
    if (shapedContexts.has(shapedFamily)) return shapedContexts.get(shapedFamily);
    let ctx = null;
    try {
      if (standInDir && require('./promo-fonts').registerPromoFonts({ dir: standInDir, families: [shapedFamily] }).includes(shapedFamily)) ctx = require('@napi-rs/canvas').createCanvas(10, 10).getContext('2d');
    } catch { /* not measured: the look keeps its square box */ }
    shapedContexts.set(shapedFamily, ctx);
    return ctx;
  };
  const fontFor = (family, bold, italic) => {
    const name = String(family || '').trim().toLowerCase();
    const standIn = BUNDLED_FILES[name];
    if (standIn) {
      if (!standInDir) return null;
      const full = path.join(standInDir, standIn[0]);
      if (cache.has(full)) return cache.get(full);
      let font = null;
      try { if (exists(full)) font = load(full); } catch { /* the look keeps its square box */ }
      cache.set(full, font);
      return font;
    }
    const files = table[name];
    if (!files) return null;
    const file = files[(bold ? 1 : 0) + (italic ? 2 : 0)];
    if (cache.has(file)) return cache.get(file);
    let font = null;
    for (const dir of folders) {
      const full = path.join(dir, file);
      try { if (exists(full)) { font = load(full); break; } } catch { /* try the next folder */ }
    }
    cache.set(file, font);
    return font;
  };
  return (text, { family, bold, italic, size }) => {
    try {
      const font = fontFor(family, bold, italic);
      const os2 = font && font.tables && font.tables.os2;
      const hhea = font && font.tables && font.tables.hhea;
      if (!font || !os2 || !hhea || !(size > 0)) return null;
      const winAscent = os2.usWinAscent || hhea.ascender;
      const winDescent = os2.usWinDescent || -hhea.descender;
      const lineHeight = winAscent + winDescent;
      if (!(lineHeight > 0)) return null;
      const em = size * font.unitsPerEm / lineHeight;
      const unit = em / font.unitsPerEm;
      const shapedFamily = SHAPED_FAMILIES[String(family || '').trim().toLowerCase()];
      let width;
      if (shapedFamily) {
        const ctx = shapedContext(shapedFamily);
        if (!ctx) return null;
        ctx.font = `400 ${em}px "${shapedFamily}"`;
        width = ctx.measureText(String(text)).width;
      } else {
        width = font.getAdvanceWidth(String(text), em, { kerning: true });
      }
      if (!Number.isFinite(width) || width <= 0) return null;
      const typoAscent = os2.sTypoAscender || hhea.ascender;
      const typoDescent = -(os2.sTypoDescender || hhea.descender);
      return { width, baseline: winAscent * unit, ascent: typoAscent * unit, descent: Math.abs(typoDescent) * unit };
    } catch { return null; }
  };
};

module.exports = { captionLineMeasurer };
