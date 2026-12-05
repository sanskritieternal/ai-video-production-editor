const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { CAPTION_STYLES, getCaptionStyle } = require('../src/captionStyles/captionStyles.ts');
const { renderStyledAss } = require('../src/captionStyles/captionStylesAss.ts');
const { formatCaptions } = require('../src/services/voiceTiming.ts');
const { captionFontsDir, verifyCaptionFonts, captionFontFamilies } = require('./caption-fonts');
const { captionLineMeasurer } = require('./caption-measure');
const { resolveFfmpegPath } = require('./studio-render');
const { systemHasFontFamily } = require('./test-support/ffmpeg-capabilities');

/**
 * The Latin stand-ins for the Windows fonts (APP-155): the looks that use Impact, Courier New, Georgia, Comic Sans or Segoe Print draw their
 * Latin lines in the bundled Bebas Neue, Courier Prime, Lora, Comic Neue or Kalam where the render has the bundled fonts next to the subtitle
 * file. Burned with the real ffmpeg ass filter and the bundled fonts folder as fontsdir, the way the Export page and Reel Maker render.
 * Checked: the fonts are really there and really drawn (the picture differs from the Windows font and from a face that does not exist), they are
 * as tall as the font they replace (the scale), Pen Note's drawn box fits Kalam, and the sweep still runs left to right.
 */

const FFMPEG = resolveFfmpegPath();
const FONTS_FROM = captionFontsDir({ resourcesPath: '' });
const W = 1080;
const H = 1920;
const words = (text) => text.split(' ').map((t, i) => ({ text: t, start: i * 0.3, end: i * 0.3 + 0.28 }));
const dirs = [];
test.after(() => { for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true }); });
const workDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-standin-'));
  fs.cpSync(FONTS_FROM, path.join(dir, 'fonts'), { recursive: true });
  dirs.push(dir);
  return dir;
};
const frame = (dir, ass, at = 0.5, bg = '0x303030') => {
  fs.writeFileSync(path.join(dir, 'c.ass'), ass);
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=${bg}:s=${W}x${H}:d=3:r=10`, '-vf', 'ass=c.ass:fontsdir=fonts', '-ss', String(at), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, maxBuffer: 400 * 1024 * 1024 });
  assert.equal(r.status, 0, String(r.stderr));
  return r.stdout;
};
const bounds = (raw, is) => {
  let minX = 1e9; let maxX = -1; let minY = 1e9; let maxY = -1;
  for (let i = 0; i + 2 < raw.length; i += 3) {
    if (!is(raw[i], raw[i + 1], raw[i + 2])) continue;
    const p = i / 3; const x = p % W; const y = Math.floor(p / W);
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return maxX < 0 ? null : { minX, maxX, minY, maxY, w: maxX - minX + 1, h: maxY - minY + 1 };
};
const white = (r, g, b) => r > 200 && g > 200 && b > 200;
const near = (r, g, b, hex, tol = 14) => {
  const t = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.abs(r - t[0]) < tol && Math.abs(g - t[1]) < tol && Math.abs(b - t[2]) < tol;
};

const STAND_IN_LOOKS = CAPTION_STYLES.filter((style) => style.bundledFont);

test('the bundled fonts are installed, intact, and every stand-in a look names is among them', () => {
  assert.ok(FONTS_FROM, 'resources/fonts/captions is in the repository');
  assert.deepEqual(verifyCaptionFonts(FONTS_FROM), []);
  const families = captionFontFamilies(FONTS_FROM);
  for (const style of STAND_IN_LOOKS) assert.ok(families.includes(style.bundledFont.family), `${style.id}: ${style.bundledFont.family} is bundled`);
  assert.equal(STAND_IN_LOOKS.length, 8);
});

test('the measurer reads the bundled stand-ins from the fonts folder, and answers null without one', () => {
  const measure = captionLineMeasurer({ bundledDir: FONTS_FROM });
  for (const family of ['Bebas Neue', 'Courier Prime', 'Lora', 'Comic Neue', 'Kalam']) {
    const m = measure('Morning habits', { family, bold: false, italic: false, size: 100 });
    assert.ok(m && m.width > 100 && m.baseline > 0 && m.ascent > 0 && m.descent > 0, `${family}: ${JSON.stringify(m)}`);
  }
  assert.equal(captionLineMeasurer({ bundledDir: null })('Morning habits', { family: 'Kalam', bold: false, italic: false, size: 100 }), null, 'no fonts folder, no measure: the look keeps its square box');
});

for (const style of STAND_IN_LOOKS) {
  // The height is compared with the real Windows font, so it can only be measured where that font is installed.
  test(`${style.id}: the stand-in ${style.bundledFont.family} is really drawn, and as tall as ${style.font}`, { timeout: 120000, skip: systemHasFontFamily(style.font) ? false : `${style.font} is not installed on this computer` }, () => {
    const dir = workDir();
    // The same line with nothing but the face to tell the pictures apart: white capitals, no outline, shadow, box, glow or animation.
    const plain = { ...style, primary: '#FFFFFF', highlight: '#FFFFFF', outline: '#000000', outlineWidth: 0, shadow: 0, box: undefined, roundedBox: undefined, glow: undefined, animation: 'none', highlightMode: 'none', uppercase: true, wordsPerLine: 8, position: 'middle', italic: false };
    const make = (look, bundledFonts) => frame(dir, formatCaptions(words('HEX HOME RAN'), 'ass', { width: W, height: H, style: look, title: 't', bundledFonts }));
    const windows = make(plain, false);
    const standIn = make(plain, true);
    const missing = make({ ...plain, bundledFont: { family: 'No Such Face', scale: plain.bundledFont.scale } }, true);
    assert.ok(!windows.equals(standIn), 'the picture differs from the Windows font');
    assert.ok(!standIn.equals(missing), 'the picture differs from a face that does not exist, so the bundled file was found');
    const a = bounds(windows, white);
    const b = bounds(standIn, white);
    assert.ok(a && b, 'both lines are drawn');
    const ratio = b.h / a.h;
    assert.ok(ratio > 0.9 && ratio < 1.1, `${style.font} ${a.h} px tall, ${style.bundledFont.family} ${b.h} px (${ratio.toFixed(2)})`);
    // Still centred where the look puts it: the same middle of the picture.
    assert.ok(Math.abs((a.minY + a.maxY) / 2 - (b.minY + b.maxY) / 2) < 30, 'the line sits where it sat');
    assert.ok(Math.abs((a.minX + a.maxX) / 2 - (b.minX + b.maxX) / 2) < 10, 'and is centred');
    assert.ok(b.minX > 30 && b.maxX < W - 30, 'inside the picture');
  });
}

test('Pen Note: the drawn box fits Kalam, with even padding at the sides and above and below', { timeout: 120000 }, () => {
  const dir = workDir();
  const style = { ...getCaptionStyle('pen-note'), position: 'bottom' };
  const measureLine = captionLineMeasurer({ bundledDir: FONTS_FROM });
  const ass = renderStyledAss([{ cue: { start: 0.1, end: 2.5, text: 'Morning habits make the day easier' }, words: words('Morning habits make the day easier') }], { width: W, height: H, bundledFonts: true, measureLine }, style);
  assert.match(ass, /Style: Default,Kalam,/);
  assert.match(ass, /Style: Rounded,Kalam,/, 'the box was measured in Kalam');
  const raw = frame(dir, ass, 1.0, '0x808080');
  const box = bounds(raw, (r, g, b) => near(r, g, b, style.box.colour, 6));
  assert.ok(box && box.w > 300, 'the box is drawn');
  let minX = 1e9; let maxX = -1; let minY = 1e9; let maxY = -1;
  for (let y = box.minY + 2; y <= box.maxY - 2; y += 1) {
    for (let x = box.minX + 2; x <= box.maxX - 2; x += 1) {
      const i = (y * W + x) * 3;
      if (near(raw[i], raw[i + 1], raw[i + 2], style.box.colour, 60)) continue;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  assert.ok(maxX > 0, 'letters are drawn inside the box');
  const size = Math.round(Math.min(W, H) * (style.size / 100) * 1.2 * style.bundledFont.scale);
  const left = minX - box.minX; const right = box.maxX - maxX;
  assert.ok(Math.abs(left - right) <= Math.max(10, size * 0.2), `left padding ${left} and right padding ${right} are about equal`);
  const top = minY - box.minY; const bottom = box.maxY - maxY;
  assert.ok(top > 2 && bottom > 2, `room above (${top}) and below (${bottom}) the letters`);
  assert.ok(Math.abs(top - bottom) <= size * 0.6, `above (${top}) and below (${bottom}) are balanced`);
});

test('the Reel Maker captions use the stand-in when the fonts are installed and the Windows font when they are not', () => {
  const { buildReelCaptions } = require('../src/reel/reelExport.ts');
  const track = { words: words('MORNING HABITS MAKE THE DAY EASIER') };
  const styleLine = (ass) => /Style: Default,([^,]+),(\d+),/.exec(ass);
  const withFonts = styleLine(buildReelCaptions(track, 'yellow-pop', W, H, true));
  const without = styleLine(buildReelCaptions(track, 'yellow-pop', W, H, false));
  assert.equal(withFonts[1], 'Bebas Neue');
  assert.equal(without[1], 'Impact');
  assert.equal(Number(withFonts[2]), Math.round(Number(without[2]) * getCaptionStyle('yellow-pop').bundledFont.scale));
  assert.equal(buildReelCaptions(track, null, W, H, true), null, 'captions off');
});

test('Pen Note with the stand-in still sweeps from the left in a Latin line', { timeout: 120000 }, () => {
  const dir = workDir();
  const style = { ...getCaptionStyle('pen-note'), box: undefined, roundedBox: undefined, highlight: '#00FF00', primary: '#FF0000', outline: '#000000', outlineWidth: 0, shadow: 0, animation: 'none', wordsPerLine: 8 };
  const px = frame(dir, formatCaptions(words('Morning habits make the day easier'), 'ass', { width: W, height: H, style, title: 't', bundledFonts: true }), 0.7);
  let sx = 0; let sn = 0; let nx = 0; let nn = 0;
  for (let i = 0; i + 2 < px.length; i += 3) {
    const x = (i / 3) % W;
    if (px[i + 1] > 200 && px[i] < 80 && px[i + 2] < 80) { sx += x; sn += 1; } else if (px[i] > 200 && px[i + 1] < 80 && px[i + 2] < 80) { nx += x; nn += 1; }
  }
  assert.ok(sn > 30 && nn > 30, `both colours are on screen (${sn}, ${nn})`);
  assert.ok(sx / sn < nx / nn, 'the words already said are at the left of the words still to come');
});
