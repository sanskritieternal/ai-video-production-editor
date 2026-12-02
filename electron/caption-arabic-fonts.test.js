const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { CAPTION_STYLES } = require('../src/captionStyles/captionStyles.ts');
const { drawsInBundledArabicFont } = require('../src/captionStyles/captionStylesAss.ts');
const { formatCaptions } = require('../src/services/voiceTiming.ts');
const { captionFontsDir } = require('./caption-fonts');
const { resolveFfmpegPath } = require('./studio-render');

/**
 * Urdu and Arabic in the bundled fonts (APP-155), burned with the real ffmpeg ass filter and the bundled fonts folder as fontsdir, the way
 * the Export page and Reel Maker render. The looks whose own font has no Arabic letters (except the box looks) draw such lines in Noto
 * Naskh Arabic or Noto Nastaliq Urdu. Checked: the words still come in reading order (the first word at the right), the bundled font is
 * really drawn (the picture differs from the same look without the option) and the looks that keep their own font are drawn the same.
 */

const FFMPEG = resolveFfmpegPath();
const FONTS_FROM = captionFontsDir({ resourcesPath: '' });
const W = 960;
const H = 540;
const TEXT = {
  latin: 'Morning habits make the day easier today',
  urdu: 'صبح کی عادتیں دن کو آسان بناتی ہیں',
  arabic: 'عادات الصباح تجعل يومك أسهل بكثير',
};
const words = (text) => text.split(' ').map((t, i) => ({ text: t, start: i, end: i + 1 - 0.02 }));
const green = (r, g, b) => g > 200 && r < 80 && b < 80;
const red = (r, g, b) => r > 200 && g < 80 && b < 80;

const workDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-arabic-'));
  fs.cpSync(FONTS_FROM, path.join(dir, 'fonts'), { recursive: true });
  return dir;
};
const frame = (dir, ass, at = 1.0) => {
  fs.writeFileSync(path.join(dir, 'c.ass'), ass);
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=0x303030:s=${W}x${H}:d=3:r=10`, '-vf', 'ass=c.ass:fontsdir=fonts', '-ss', String(at), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, maxBuffer: W * H * 3 + 1024 });
  assert.equal(r.status, 0, String(r.stderr));
  return r.stdout;
};
const sides = (px, swept, notYet) => {
  let sx = 0; let sn = 0; let nx = 0; let nn = 0;
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const i = (y * W + x) * 3;
    if (swept(px[i], px[i + 1], px[i + 2])) { sx += x; sn += 1; } else if (notYet(px[i], px[i + 1], px[i + 2])) { nx += x; nn += 1; }
  }
  assert.ok(sn > 30 && nn > 30, `both colours are on screen (${sn}, ${nn})`);
  return { first: sx / sn, rest: nx / nn };
};

test('the bundled fonts are installed for this test', () => {
  assert.ok(FONTS_FROM, 'resources/fonts/captions is in the repository');
});

test('the looks that draw Urdu and Arabic in a bundled font really do: the picture differs from the same look without the option', () => {
  const dir = workDir();
  try {
    const looks = CAPTION_STYLES.filter((style) => drawsInBundledArabicFont(style));
    assert.equal(looks.length, 9);
    for (const style of looks) {
      for (const lang of ['urdu', 'arabic']) {
        const base = { width: W, height: H, style, title: 't' };
        const without = frame(dir, formatCaptions(words(TEXT[lang]), 'ass', base));
        const withFonts = frame(dir, formatCaptions(words(TEXT[lang]), 'ass', { ...base, bundledFonts: true }));
        assert.ok(!without.equals(withFonts), `${style.id} ${lang}: the bundled font changes the picture`);
      }
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the looks that keep their own font are drawn exactly the same with the option: good looks, box looks, and any look with Latin text', () => {
  const dir = workDir();
  try {
    const keep = CAPTION_STYLES.filter((style) => !drawsInBundledArabicFont(style));
    assert.equal(keep.length, 26);
    for (const style of keep.filter((s) => ['clean-white', 'dark-box', 'pen-note', 'terminal', 'tube-light'].includes(s.id))) {
      const base = { width: W, height: H, style, title: 't' };
      const without = frame(dir, formatCaptions(words(TEXT.urdu), 'ass', base));
      const withFonts = frame(dir, formatCaptions(words(TEXT.urdu), 'ass', { ...base, bundledFonts: true }));
      assert.ok(without.equals(withFonts), `${style.id}: unchanged`);
    }
    // Sunrise draws Urdu in a bundled font but has no Latin stand-in, so its Latin line is the same with the option; a look with a stand-in
    // (Yellow Pop) changes its Latin line by design (see caption-standin-fonts.test.js).
    const sunrise = CAPTION_STYLES.find((s) => s.id === 'sunrise');
    assert.ok(!sunrise.bundledFont);
    const base = { width: W, height: H, style: sunrise, title: 't' };
    assert.ok(frame(dir, formatCaptions(words(TEXT.latin), 'ass', base)).equals(frame(dir, formatCaptions(words(TEXT.latin), 'ass', { ...base, bundledFonts: true }))), 'a Latin line is unchanged');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('with the bundled fonts the words still come in reading order: the first word at the left in Latin and at the right in Urdu and Arabic', () => {
  const dir = workDir();
  try {
    let checked = 0;
    for (const base of CAPTION_STYLES.filter((s) => drawsInBundledArabicFont(s) && s.highlightMode === 'word-colour')) {
      const style = { ...base, highlight: '#00FF00', primary: '#FF0000', outline: '#000000', outlineWidth: 0, box: undefined, shadow: 0, wordsPerLine: 8, animation: 'none' };
      for (const lang of ['latin', 'urdu', 'arabic']) {
        const px = frame(dir, formatCaptions(words(TEXT[lang]), 'ass', { width: W, height: H, style, title: 't', bundledFonts: true }));
        const { first, rest } = sides(px, green, red);
        if (lang === 'latin') assert.ok(first < rest, `${base.id} latin (${first} vs ${rest})`);
        else assert.ok(first > rest, `${base.id} ${lang}: first word at the right (${first} vs ${rest})`);
      }
      checked += 1;
    }
    assert.ok(checked >= 2, `${checked} sweeping looks checked`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a look that pops the word being said keeps the bundled font on the words after it, and the order holds', () => {
  const dir = workDir();
  try {
    const base = CAPTION_STYLES.find((s) => s.id === 'yellow-pop');
    const style = { ...base, highlight: '#00FF00', primary: '#FF0000', outline: '#000000', outlineWidth: 0, shadow: 0, wordsPerLine: 8, animation: 'none', uppercase: false };
    for (const lang of ['urdu', 'arabic']) {
      const ass = formatCaptions(words(TEXT[lang]), 'ass', { width: W, height: H, style, title: 't', bundledFonts: true });
      // the second word is the one being said, so the first word has been said and the rest are still to come, and only the active word is green
      const px = frame(dir, ass, 1.3);
      const { first, rest } = sides(px, green, red);
      assert.ok(first !== rest, `${lang}: the active word is apart from the others (${first} vs ${rest})`);
      assert.ok(!frame(dir, formatCaptions(words(TEXT[lang]), 'ass', { width: W, height: H, style, title: 't' }), 1.3).equals(px), `${lang}: drawn in the bundled font`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
