// APP-167, A2: a box look that fades used to show dark stripes inside its box while it faded. libass draws one box per letter, the fade makes
// each box see-through, and where neighbouring boxes overlap the picture shows through twice. The box is now one drawn shape where the line can be
// measured, and a line that cannot be measured cuts in without a fade. Burned with the real ffmpeg over a flat grey picture; for a row just inside the
// top edge of the box, every column must have the same colour.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');

const hasFfmpeg = Boolean(ffmpegStatic) && fs.existsSync(ffmpegStatic);
const fontDir = path.join('C:', 'Windows', 'Fonts');
const has = (file) => fs.existsSync(path.join(fontDir, file));
const { formatCaptions } = require('../src/services/voiceTiming.ts');
const { getCaptionStyle } = require('../src/captionStyles/captionStyles.ts');
const { captionLineMeasurer } = require('./caption-measure');

const W = 1080;
const H = 1920;
const dirs = [];
test.after(() => { for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true }); });

const wordsOf = (text) => text.split(' ').map((word, i) => ({ text: word, start: 1 + i * 0.3, end: 1 + i * 0.3 + 0.28 }));
const LATIN = 'Morning habits make the day easier';
const URDU = 'صبح کی عادتیں دن کو آسان بناتی ہیں';

const assFor = (id, text, measured) => formatCaptions(wordsOf(text), 'ass', { width: W, height: H, style: { ...getCaptionStyle(id), wordsPerLine: 9 }, title: 't', ...(measured ? { measureLine: captionLineMeasurer() } : {}) });

const burn = (ass, t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-boxfade-'));
  dirs.push(dir);
  fs.writeFileSync(path.join(dir, 'c.ass'), ass, 'utf8');
  const r = spawnSync(ffmpegStatic, ['-v', 'error', '-f', 'lavfi', '-i', `color=c=0x808080:s=${W}x${H}:d=4:r=50`, '-vf', 'ass=c.ass', '-ss', String(t), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, maxBuffer: 400 * 1024 * 1024 });
  assert.equal(r.status, 0, String(r.stderr));
  return r.stdout;
};

/** The box (everything that is not the plain grey, in the lower half) and the spread of one row just inside its top edge. */
const boxOf = (raw) => {
  const off = (i) => Math.abs(raw[i] - 128) > 2 || Math.abs(raw[i + 1] - 128) > 2 || Math.abs(raw[i + 2] - 128) > 2;
  let minX = 1e9; let maxX = -1; let minY = 1e9; let maxY = -1;
  for (let y = Math.floor(H * 0.5); y < H; y += 1) for (let x = 0; x < W; x += 1) if (off((y * W + x) * 3)) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  if (maxX < 0) return null;
  const values = [];
  for (let x = minX + 8; x <= maxX - 8; x += 1) values.push(raw[((minY + 4) * W + x) * 3]);
  return { minX, maxX, minY, maxY, spread: Math.max(...values) - Math.min(...values) };
};

const LOOKS = [['dark-box', 'segoeuib.ttf'], ['light-box', 'segoeuib.ttf'], ['green-slate', 'verdana.ttf'], ['pen-note', 'segoepr.ttf']];

for (const [id, font] of LOOKS) {
  test(`${id}: no stripes inside the box while it fades in and out`, { skip: !hasFfmpeg || !has(font), timeout: 120000 }, () => {
    const ass = assFor(id, LATIN, true);
    assert.match(ass, /Style: Rounded,/, 'the box is a drawn shape');
    // The fade is 140 ms at the start of the cue (1.0 s) and at its end (about 2.78 s).
    for (const t of [1.03, 1.07, 1.12, 2.7, 2.75]) {
      const box = boxOf(burn(ass, t));
      assert.ok(box, `${id}: a box at ${t}`);
      assert.ok(box.spread <= 2, `${id} at ${t} s: the box colour varies by ${box.spread} across a row just inside its top edge`);
    }
  });
}

test('dark box: the drawn box is where the per-letter box was (same size, same place)', { skip: !hasFfmpeg || !has('segoeuib.ttf'), timeout: 120000 }, () => {
  const drawn = boxOf(burn(assFor('dark-box', LATIN, true), 1.8));
  const perLetter = boxOf(burn(assFor('dark-box', LATIN, false), 1.8));
  for (const key of ['minX', 'maxX', 'minY', 'maxY']) assert.ok(Math.abs(drawn[key] - perLetter[key]) <= 3, `${key}: drawn ${drawn[key]}, per letter ${perLetter[key]}`);
});

test('a line that cannot be measured has no fade, so it has no stripes either', { skip: !hasFfmpeg || !has('segoeuib.ttf'), timeout: 120000 }, () => {
  const urdu = assFor('dark-box', URDU, true);
  assert.ok(!urdu.includes('fad('), 'an Urdu line cuts in');
  assert.ok(!assFor('dark-box', LATIN, false).includes('fad('), 'no measurer: no fade');
  for (const t of [1.03, 1.07, 2.7]) {
    const box = boxOf(burn(urdu, t));
    assert.ok(box && box.spread <= 2, `Urdu at ${t} s: spread ${box && box.spread}`);
  }
});

test('looks that never faded, and looks without a box, are written as before', () => {
  for (const id of ['newsroom', 'terminal']) assert.ok(!assFor(id, LATIN, true).includes('Style: Rounded,'), id);
  assert.match(assFor('studio-plain', LATIN, true), /fad\(140,140\)/);
});
