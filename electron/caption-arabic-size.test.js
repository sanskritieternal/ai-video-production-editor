const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { getCaptionStyle } = require('../src/captionStyles/captionStyles.ts');
const { formatCaptions } = require('../src/services/voiceTiming.ts');
const { captionFontsDir } = require('./caption-fonts');
const { resolveFfmpegPath } = require('./studio-render');

/**
 * Urdu, Persian and Arabic in the bundled fonts at the ends of the Customise size slider (APP-155). The size factors of the Naskh and Nastaliq
 * fonts were chosen by eye on real clips (a real VEO Studio portrait clip and a landscape one, 2026-12-02: Urdu in Nastaliq at 2.2 times the
 * look's size reads as big as the Latin line of the same look; 2.6 and 2.85 were only larger). This test keeps the other half of that check: at
 * the smallest and the largest size, in portrait and landscape, the line is drawn and none of it is cut off by the picture's edge. (162 renders of
 * nine looks, three languages, three sizes and two shapes were measured by hand with no line cut off; this keeps a smaller set.)
 */

const FFMPEG = resolveFfmpegPath();
const FONTS_FROM = captionFontsDir({ resourcesPath: '' });
const LINES = {
  urdu: 'صبح کی عادتیں دن کو آسان بناتی ہیں اور ہمیں خوش رکھتی ہیں',
  persian: 'چای گرم پیش از صبح دل را آرام می‌کند و روز را آغاز می‌کند',
  arabic: 'عادات الصباح تجعل يومك أسهل بكثير وتجعلك أكثر سعادة',
};
const words = (text) => text.split(' ').map((t, i) => ({ text: t, start: i * 0.3, end: i * 0.3 + 0.28 }));
const dirs = [];
test.after(() => { for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true }); });

const inkBounds = (ass, W, H) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-size-'));
  dirs.push(dir);
  fs.cpSync(FONTS_FROM, path.join(dir, 'fonts'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'c.ass'), ass);
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=0x808080:s=${W}x${H}:d=3:r=10`, '-vf', 'ass=c.ass:fontsdir=fonts', '-ss', '0.7', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, maxBuffer: 1 << 28 });
  assert.equal(r.status, 0, String(r.stderr));
  const px = r.stdout;
  let x0 = W; let x1 = -1; let y0 = H; let y1 = -1;
  for (let i = 0; i + 2 < px.length; i += 3) {
    if (Math.abs(px[i] - 128) + Math.abs(px[i + 1] - 128) + Math.abs(px[i + 2] - 128) < 90) continue;
    const p = i / 3; const x = p % W; const y = Math.floor(p / W);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x0, x1, y0, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
};

for (const [W, H] of [[1080, 1920], [1920, 1080]]) {
  for (const id of ['yellow-pop', 'soft-serif', 'typed', 'one-word']) {
    test(`${id}: Urdu, Persian and Arabic at the smallest and largest size stay inside the picture (${W}x${H})`, { timeout: 180000 }, () => {
      for (const [lang, text] of Object.entries(LINES)) {
        const sizes = new Map();
        for (const size of [3, 14]) {
          const style = { ...getCaptionStyle(id), size, wordsPerLine: 6 };
          const box = inkBounds(formatCaptions(words(text), 'ass', { width: W, height: H, style, title: 't', bundledFonts: true }), W, H);
          assert.ok(box, `${lang} at size ${size}: a line is drawn`);
          assert.ok(box.x0 > 0 && box.x1 < W - 1 && box.y0 > 0 && box.y1 < H - 1, `${lang} at size ${size}: nothing is cut off (${JSON.stringify(box)})`);
          sizes.set(size, box);
        }
        assert.ok(sizes.get(14).h > sizes.get(3).h * 2, `${lang}: the largest size is clearly larger than the smallest`);
      }
    });
  }
}

test('a Persian line with a half-space (U+200C) keeps its words and their order: the first word is at the right', { timeout: 120000 }, () => {
  const text = 'دل را آرام می‌کند و گل پژمرده نمی‌شود';
  const W = 960; const H = 540;
  const style = { ...getCaptionStyle('typed'), highlight: '#00FF00', primary: '#FF0000', outline: '#000000', outlineWidth: 0, shadow: 0, animation: 'none', highlightMode: 'word-colour', wordsPerLine: 8, uppercase: false };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-persian-'));
  dirs.push(dir);
  fs.cpSync(FONTS_FROM, path.join(dir, 'fonts'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'c.ass'), formatCaptions(words(text), 'ass', { width: W, height: H, style, title: 't', bundledFonts: true }));
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=0x303030:s=${W}x${H}:d=4:r=10`, '-vf', 'ass=c.ass:fontsdir=fonts', '-ss', '1.0', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, maxBuffer: 1 << 26 });
  assert.equal(r.status, 0, String(r.stderr));
  const px = r.stdout;
  let sx = 0; let sn = 0; let nx = 0; let nn = 0;
  for (let i = 0; i + 2 < px.length; i += 3) {
    const x = (i / 3) % W;
    if (px[i + 1] > 200 && px[i] < 80 && px[i + 2] < 80) { sx += x; sn += 1; } else if (px[i] > 200 && px[i + 1] < 80 && px[i + 2] < 80) { nx += x; nn += 1; }
  }
  assert.ok(sn > 30 && nn > 30, `both colours are on screen (${sn}, ${nn})`);
  assert.ok(sx / sn > nx / nn, 'the words already said are at the right of the words still to come');
});
