const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { CAPTION_STYLES, getCaptionStyle } = require('../src/captionStyles/captionStyles.ts');
const { DEVANAGARI_FONT, DEVANAGARI_FONT_SCALE } = require('../src/captionStyles/captionStylesAss.ts');
const { formatCaptions } = require('../src/services/voiceTiming.ts');
const { captionFontsDir, captionFontEnv } = require('./caption-fonts');
const { captionLineMeasurer } = require('./caption-measure');
const { resolveFfmpegPath } = require('./studio-render');
const { saveEvidence } = require('./caption-evidence');

/**
 * Hindi caption lines in the bundled Noto Sans Devanagari (APP-262), burned with the real ffmpeg ass filter and the bundled fonts folder as fontsdir, the
 * way the Export page, Reel Maker and Promo render. Before, libass drew a Hindi line in whatever font the computer fell back to, so it looked different on
 * every computer and, on one with no Devanagari font, came out as boxes. Checked here: the line is drawn in the bundled font in every one of the 35 looks and
 * is as big as the look's size gives (the same on every computer, because the font is bundled), the measurer knows the width of a Hindi line (it is shaped,
 * which opentype.js does not do), a drawn box fits the line, a libass box has a clean edge, and a sweep still runs from the left.
 */

const FFMPEG = resolveFfmpegPath();
const FONTS_FROM = captionFontsDir({ resourcesPath: '' });
const W = 1080;
const H = 1920;
const HINDI = 'आइए साथ मिलकर कुछ नया बनाएँ';
const words = (text) => text.split(' ').map((t, i) => ({ text: t, start: 0.1 + i * 0.3, end: 0.1 + i * 0.3 + 0.28 }));
const dirs = [];
test.after(() => { for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true }); });
const workDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-deva-lines-'));
  fs.cpSync(FONTS_FROM, path.join(dir, 'fonts'), { recursive: true });
  dirs.push(dir);
  return dir;
};
const frame = (dir, ass, at = 1.0, bg = '0x808080', size = [W, H]) => {
  fs.writeFileSync(path.join(dir, 'c.ass'), ass);
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=${bg}:s=${size[0]}x${size[1]}:d=4:r=10`, '-vf', 'ass=c.ass:fontsdir=fonts', '-ss', String(at), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, env: captionFontEnv(dir), maxBuffer: 400 * 1024 * 1024 });
  assert.equal(r.status, 0, String(r.stderr));
  return r.stdout;
};
const bounds = (raw, is, width = W) => {
  let minX = 1e9; let maxX = -1; let minY = 1e9; let maxY = -1;
  for (let i = 0; i + 2 < raw.length; i += 3) {
    if (!is(raw[i], raw[i + 1], raw[i + 2])) continue;
    const p = i / 3; const x = p % width; const y = Math.floor(p / width);
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return maxX < 0 ? null : { minX, maxX, minY, maxY, w: maxX - minX + 1, h: maxY - minY + 1 };
};
const hex = (value) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
const near = (r, g, b, colour, tol = 14) => { const t = hex(colour); return Math.abs(r - t[0]) < tol && Math.abs(g - t[1]) < tol && Math.abs(b - t[2]) < tol; };
const baseSize = (style) => Math.max(8, Math.round(Math.min(W, H) * (style.size / 100) * 1.2));
const ass = (look, text = HINDI, extra = {}) => formatCaptions(words(text), 'ass', { width: W, height: H, style: look, title: 't', bundledFonts: true, measureLine: captionLineMeasurer({ bundledDir: FONTS_FROM }), ...extra });
// Nothing but the face and the size to look at: grey picture, one colour, no outline, shadow, box, glow or animation, one line, middle of the picture.
const plain = (style) => ({ ...style, primary: '#FFFFFF', highlight: '#FFFFFF', outline: '#000000', outlineWidth: 0, shadow: 0, box: undefined, roundedBox: undefined, glow: undefined, animation: 'none', highlightMode: 'none', uppercase: false, wordsPerLine: 8, position: 'middle', italic: false });

test('the measurer knows the width of a Hindi line in the bundled font: within 1.5 percent of what libass draws, regular and bold, and nothing without the fonts folder', { timeout: 120000 }, () => {
  const measure = captionLineMeasurer({ bundledDir: FONTS_FROM });
  assert.equal(captionLineMeasurer({ bundledDir: null })('आइए साथ', { family: DEVANAGARI_FONT, bold: false, italic: false, size: 100 }), null, 'no fonts folder, no measure: the look keeps its square box');
  const dir = workDir();
  for (const text of ['आइए साथ मिलकर कुछ नया बनाएँ', 'क्या आप भी रोज़ थक जाते हैं?', 'प्रक्रिया ज्ञान विज्ञान क्षत्रिय श्रद्धा', 'आज ही अपनी विज़िट बुक करें 555 0177']) {
    for (const bold of [false, true]) {
      for (const size of [70, 110]) {
        const m = measure(text, { family: DEVANAGARI_FONT, bold, italic: false, size });
        assert.ok(m && m.width > 0 && m.baseline > 0 && m.ascent > 0 && m.descent > 0, `${text}: ${JSON.stringify(m)}`);
        const src = `[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 300\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,${DEVANAGARI_FONT},${size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,${bold ? -1 : 0},0,0,0,100,100,0,0,1,0,0,5,0,0,0,-1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,0:00:00.00,0:00:03.00,Default,,0,0,0,,${text}\n`;
        const raw = frame(dir, src, 0.5, '0x000000', [1080, 300]);
        const ink = bounds(raw, (r) => r > 128, 1080);
        assert.ok(ink, 'the line is drawn');
        const ratio = m.width / ink.w;
        assert.ok(ratio > 0.985 && ratio < 1.015, `"${text.slice(0, 20)}" ${bold ? 'bold' : 'regular'} ${size}: measured ${m.width.toFixed(1)} px, ink ${ink.w} px (${ratio.toFixed(3)})`);
      }
    }
  }
});

for (const style of CAPTION_STYLES) {
  test(`${style.id}: a Hindi line is drawn in the bundled font, inside the picture, at the size the look gives`, { timeout: 120000 }, () => {
    const dir = workDir();
    const look = plain(style);
    // Two short words, one with a sign below the line (a big look like One Word must not wrap them).
    const raw = frame(dir, ass(look, 'कुछ नया'), 0.5);
    const ink = bounds(raw, (r, g, b) => r > 200 && g > 200 && b > 200);
    assert.ok(ink, 'the line is drawn');
    // As tall as the look's size gives: a Hindi line reaches about one em (the marks above and below the line) and the em is 1.65 / 1.9 of the size.
    const size = baseSize(style);
    const expected = size * DEVANAGARI_FONT_SCALE / 1.906 * 1.15;
    assert.ok(ink.h > expected * 0.75 && ink.h < expected * 1.25, `${style.id}: the line is ${ink.h} px tall, about ${Math.round(expected)} px expected for size ${size}`);
    assert.ok(ink.minX > 20 && ink.maxX < W - 20 && ink.minY > 20 && ink.maxY < H - 20, 'inside the picture');
    // The bundled font really is what was drawn: the same line asked for in a font that does not exist falls back to the system's and looks different,
    // unless this computer has a font by this name of its own.
    const asked = ass(look, 'कुछ नया').replace(new RegExp(DEVANAGARI_FONT, 'g'), 'No Such Face');
    assert.ok(!Buffer.from(raw).equals(frame(dir, asked, 0.5)), 'the picture is the same without the bundled font: it was not used');
  });
}

test('every look with a box: a Hindi line sits inside its box with even padding at both ends, the box has a clean edge, and no letter hangs out', { timeout: 300000 }, () => {
  const problems = [];
  // A Hindi line, and one with a Latin brand name in it (the font has Latin letters too, so the whole line is one face).
  const cases = CAPTION_STYLES.filter((s) => s.box).flatMap((s) => [[s, 'आइए साथ मिलकर कुछ नया'], [s, 'हमारा नया iPhone ऐप']]);
  for (const [style, text] of cases) {
    const dir = workDir();
    // A still look (no pop, slide or typewriter): the box is there at 1.0 s whether it is a drawn shape or libass's own.
    const look = { ...style, position: 'bottom', wordsPerLine: 8, animation: style.animation === 'fade' ? 'fade' : 'none' };
    const raw = frame(dir, ass(look, text), 1.0, '0x808080');
    const isBox = (r, g, b) => near(r, g, b, style.box.colour, 10);
    const box = bounds(raw, isBox);
    if (!box || box.w < 200) { problems.push(`${style.id}: no box found`); continue; }
    // Letters: pixels that are neither the grey picture nor the box colour.
    const letters = bounds(raw, (r, g, b) => !near(r, g, b, '#808080', 40) && !near(r, g, b, style.box.colour, 60));
    if (!letters) { problems.push(`${style.id}: no letters`); continue; }
    if (letters.minX < box.minX - 3 || letters.maxX > box.maxX + 3 || letters.minY < box.minY - 3 || letters.maxY > box.maxY + 3) {
      problems.push(`${style.id}: letters ${letters.minX}-${letters.maxX} x ${letters.minY}-${letters.maxY} reach outside the box ${box.minX}-${box.maxX} x ${box.minY}-${box.maxY}`);
    }
    const left = letters.minX - box.minX; const right = box.maxX - letters.maxX;
    const size = baseSize(style) * DEVANAGARI_FONT_SCALE;
    if (Math.abs(left - right) > Math.max(14, size * 0.2)) problems.push(`${style.id}: padding ${left} px on the left and ${right} px on the right`);
    // A clean edge: along the bottom (and top) of the box, away from the corners, every column's last box pixel is at the same row (steps appear when a
    // run of letters comes from another font than the rest of the line).
    const bottomOf = (x) => { for (let y = box.maxY; y >= box.minY; y -= 1) { const i = (y * W + x) * 3; if (isBox(raw[i], raw[i + 1], raw[i + 2])) return y; } return -1; };
    const radius = Math.min(box.h / 2, 60);
    let steps = 0;
    for (let x = box.minX + Math.ceil(radius) + 2; x <= box.maxX - Math.ceil(radius) - 2; x += 1) if (bottomOf(x) < box.maxY - 2) steps += 1;
    if (steps > 0) problems.push(`${style.id}: ${steps} columns of the box end more than 2 px above its bottom edge`);
  }
  assert.deepEqual(problems, []);
});

test('a sweep look still sweeps from the left through a Hindi line: at the middle of the line the left words have the highlight colour and the right ones do not', { timeout: 120000 }, () => {
  const sweeps = CAPTION_STYLES.filter((s) => s.highlightMode === 'word-colour' && !s.box);
  assert.ok(sweeps.length >= 5);
  for (const style of sweeps.slice(0, 6)) {
    const dir = workDir();
    const look = { ...plain(style), highlightMode: 'word-colour', primary: '#FF0000', highlight: '#00FF00' };
    const raw = frame(dir, ass(look, 'आइए साथ मिलकर कुछ'), 0.75);
    const green = bounds(raw, (r, g, b) => g > 200 && r < 60 && b < 60);
    const red = bounds(raw, (r, g, b) => r > 200 && g < 60 && b < 60);
    if (!green || !red) {
      const folder = saveEvidence({ ffmpeg: FFMPEG, dir, ass: ass(look, 'आइए साथ मिलकर कुछ'), rgb: raw, width: W, height: H, at: 0.75, lang: 'hindi', look: style.id, counts: { highlight: green ? 'found' : 'none', remaining: red ? 'found' : 'none' }, filter: 'ass=c.ass:fontsdir=fonts', env: captionFontEnv(dir) });
      assert.fail(`${style.id}: both colours are on screen at 0.75 s, but ${green ? '' : 'the highlight (green) had no pixels'}${!green && !red ? ' and ' : ''}${red ? '' : 'the remaining text (red) had no pixels'}. Evidence (frame.png, c.ass, evidence.json): ${folder}`);
    }
    assert.ok(green.minX < red.minX, `${style.id}: the highlight starts at the left (${green.minX} against ${red.minX})`);
    assert.ok(green.maxX < red.maxX, `${style.id}: and has not reached the end (${green.maxX} against ${red.maxX})`);
  }
});

test('the English look is as before: a Latin line is drawn in the look\'s own font and size, with no override', () => {
  for (const style of CAPTION_STYLES) {
    const out = ass(style, 'Come and make something new');
    assert.ok(!out.includes(DEVANAGARI_FONT), style.id);
  }
});
