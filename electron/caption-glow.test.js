const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { CAPTION_STYLES } = require('../src/captionStyles/captionStyles.ts');
const { formatCaptions } = require('../src/services/voiceTiming.ts');
const { resolveFfmpegPath } = require('./studio-render');

/**
 * Glow looks (plan 46, APP-155) burned with the real ffmpeg ass filter (libass): the glow is a blurred copy of the line under the sharp
 * text, so a glow look lights up the pixels around the letters and the same look without its glow does not. Measured on a black picture:
 * the number of lit pixels (any colour channel above 40) with the glow against the same look with the glow taken away.
 */

const FFMPEG = resolveFfmpegPath();
const W = 960;
const H = 540;
const WORDS = 'Morning habits make the day easier today'.split(' ').map((text, i) => ({ text, start: i * 0.2, end: i * 0.2 + 0.18 }));

const litPixels = (dir, ass) => {
  fs.writeFileSync(path.join(dir, 'g.ass'), ass);
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=black:s=${W}x${H}:d=3:r=10`, '-vf', 'ass=g.ass', '-ss', '0.5', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, maxBuffer: W * H * 3 + 1024 });
  assert.equal(r.status, 0, String(r.stderr));
  const px = r.stdout;
  let lit = 0;
  for (let i = 0; i < W * H; i += 1) if (Math.max(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]) > 40) lit += 1;
  return lit;
};

test('every glow look lights up clearly more of the picture than the same look without its glow', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-glow-'));
  try {
    const glowLooks = CAPTION_STYLES.filter((style) => style.glow);
    assert.equal(glowLooks.length, 3);
    for (const style of glowLooks) {
      const withGlow = litPixels(dir, formatCaptions(WORDS, 'ass', { width: W, height: H, style, title: 't' }));
      const without = litPixels(dir, formatCaptions(WORDS, 'ass', { width: W, height: H, style: { ...style, glow: undefined }, title: 't' }));
      assert.ok(without > 200, `${style.id}: the text itself is on screen (${without} lit pixels)`);
      assert.ok(withGlow > without * 1.5, `${style.id}: the glow adds a halo (${withGlow} lit pixels against ${without} without it)`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a glow look in Urdu and Arabic is drawn too, and the glow does not hide the text', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-glow-rtl-'));
  try {
    const style = CAPTION_STYLES.find((s) => s.id === 'tube-light');
    for (const text of ['صبح کی عادتیں دن کو آسان بناتی ہیں', 'عادات الصباح تجعل يومك أسهل بكثير']) {
      const words = text.split(' ').map((t, i) => ({ text: t, start: i * 0.2, end: i * 0.2 + 0.18 }));
      const withGlow = litPixels(dir, formatCaptions(words, 'ass', { width: W, height: H, style, title: 't' }));
      const without = litPixels(dir, formatCaptions(words, 'ass', { width: W, height: H, style: { ...style, glow: undefined }, title: 't' }));
      assert.ok(without > 200 && withGlow > without * 1.5, `${text.slice(0, 8)}: ${withGlow} lit pixels with the glow, ${without} without`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
