const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { CAPTION_STYLES } = require('../src/captionStyles/captionStyles.ts');
const { formatCaptions } = require('../src/services/voiceTiming.ts');
const { isMostlyRtl, rtlMark } = require('../src/captionStyles/captionStylesAss.ts');
const { resolveFfmpegPath } = require('./studio-render');
const { MIN_PIXELS, shortfallMessage, saveEvidence } = require('./caption-evidence');

/**
 * Word order of burned-in captions, checked with the real ffmpeg ass filter (libass). The first word is the one the highlight reaches
 * first. In a left-to-right language it sits at the left of the line; in Urdu, Arabic and Hebrew it must sit at the right. Before the style's
 * Encoding was -1 (and the line began with a right-to-left mark), libass laid right-to-left lines out as left-to-right: each word was shaped
 * correctly but the words came in the wrong order and the sweep started at the wrong end.
 */

const FFMPEG = resolveFfmpegPath();
const W = 960;
const H = 540;
const TEXT = {
  latin: 'Morning habits make the day easier today',
  urdu: 'صبح کی عادتیں دن کو آسان بناتی ہیں',
  arabic: 'عادات الصباح تجعل يومك أسهل بكثير',
  mixed: 'Nike کے جوتے بہت اچھے ہیں آج',
};

/**
 * x of the already-swept (first) words and of the not-yet-swept (rest) words, by colour, at 1.0 s with 1 s per word. `ctx` ({ lang, look }) is only for the
 * evidence: when a colour class has too few pixels the frame, the ASS file, the timestamp and the font libass chose are saved to a temp folder (APP-806) and
 * its path is in the failure message, which also says which class was short.
 */
const AT = 1.0;
const sides = (dir, ass, swept, notYet, ctx = {}) => {
  fs.writeFileSync(path.join(dir, 'c.ass'), ass);
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=0x303030:s=${W}x${H}:d=3:r=10`, '-vf', 'ass=c.ass', '-ss', String(AT), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, maxBuffer: 20 * 1024 * 1024 });
  assert.equal(r.status, 0, String(r.stderr));
  const px = r.stdout;
  let sx = 0; let sn = 0; let nx = 0; let nn = 0;
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const i = (y * W + x) * 3;
    if (swept(px[i], px[i + 1], px[i + 2])) { sx += x; sn += 1; } else if (notYet(px[i], px[i + 1], px[i + 2])) { nx += x; nn += 1; }
  }
  const short = shortfallMessage({ swept: sn, notYet: nn, min: MIN_PIXELS });
  if (short) {
    const folder = saveEvidence({ ffmpeg: FFMPEG, dir, ass, rgb: px, width: W, height: H, at: AT, lang: ctx.lang, look: ctx.look, counts: { swept: sn, notYet: nn } });
    assert.fail(`${ctx.look ?? '?'} ${ctx.lang ?? '?'} at ${AT} s: ${short}. Evidence (frame.png, c.ass, evidence.json): ${folder}`);
  }
  return { first: sx / sn, rest: nx / nn };
};

const words = (text) => text.split(' ').map((t, i) => ({ text: t, start: i, end: i + 1 - 0.02 }));
// Hue dominance over the grey picture, not a saturated colour: a thin stroke (a fallback Arabic face at a small size) has few fully covered pixels, but
// its edge pixels are still clearly green or red. The minimum count of more than 50 pixels per class is unchanged.
const green = (r, g, b) => g - Math.max(r, b) > 100;
const red = (r, g, b) => r - Math.max(g, b) > 100;
const yellow = (r, g, b) => Math.min(r, g) - b > 100;
const white = (r, g, b) => r > 235 && g > 235 && b > 235;

test('the right-to-left test is built on: a mark for lines that are mostly right-to-left, none for the others', () => {
  assert.equal(isMostlyRtl(TEXT.urdu), true);
  assert.equal(isMostlyRtl(TEXT.arabic), true);
  assert.equal(isMostlyRtl(TEXT.mixed), true, 'a Latin brand name in an Urdu line does not make it left to right');
  assert.equal(isMostlyRtl(TEXT.latin), false);
  assert.equal(isMostlyRtl('Hello 123'), false);
  assert.equal(isMostlyRtl('नमस्ते दुनिया'), false, 'Hindi runs left to right');
  assert.equal(isMostlyRtl('שלום עולם'), true);
  assert.equal(isMostlyRtl('123 !?'), false);
  assert.equal(rtlMark(TEXT.urdu), '‏');
  assert.equal(rtlMark(TEXT.latin), '');
});

test('every look that sweeps a highlight (all but the one-word-at-a-time, box and plain looks) has the right word order in Latin, Urdu and Arabic', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-rtl-all-'));
  let checked = 0;
  for (const base of CAPTION_STYLES.filter((s) => s.highlightMode === 'word-colour')) {
    const style = { ...base, highlight: '#00FF00', primary: '#FF0000', outline: '#000000', outlineWidth: 0, box: undefined, shadow: 0, wordsPerLine: 8, animation: 'none' };
    for (const lang of ['latin', 'urdu', 'arabic']) {
      const ass = formatCaptions(words(TEXT[lang]), 'ass', { width: W, height: H, style, title: 't' });
      const { first, rest } = sides(dir, ass, green, red, { lang, look: base.id });
      if (lang === 'latin') assert.ok(first < rest, `${base.id} latin (${first} vs ${rest})`);
      else assert.ok(first > rest, `${base.id} ${lang}: first word at the right (${first} vs ${rest})`);
    }
    checked += 1;
  }
  assert.ok(checked >= 16, `${checked} looks checked`);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('styled captions: the first word is at the left in Latin and at the right in Urdu, Arabic and a mixed line', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-rtl-'));
  for (const id of ['clean-white', 'karaoke-rose', 'dark-box']) {
    const base = CAPTION_STYLES.find((s) => s.id === id);
    const style = { ...base, highlight: '#00FF00', primary: '#FF0000', outline: '#000000', outlineWidth: 0, box: undefined, shadow: 0, wordsPerLine: 8, animation: 'none' };
    for (const [lang, text] of Object.entries(TEXT)) {
      const ass = formatCaptions(words(text), 'ass', { width: W, height: H, style, title: 't' });
      const { first, rest } = sides(dir, ass, green, red, { lang, look: id });
      if (lang === 'latin') assert.ok(first < rest, `${id} latin: first word at the left (${first} vs ${rest})`);
      else assert.ok(first > rest, `${id} ${lang}: first word at the right (${first} vs ${rest})`);
    }
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the plain caption look (no style chosen) has the same word order', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-rtl-old-'));
  for (const [lang, text] of Object.entries(TEXT)) {
    const ass = formatCaptions(words(text), 'ass', { width: W, height: H, title: 't' });
    // The old look sweeps white (not yet) to yellow (said).
    const { first, rest } = sides(dir, ass, yellow, white, { lang, look: 'old look' });
    if (lang === 'latin') assert.ok(first < rest, `old look latin (${first} vs ${rest})`);
    else assert.ok(first > rest, `old look ${lang}: first word at the right (${first} vs ${rest})`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
});
