// APP-211: a box look whose own font has no Arabic letters (Terminal, Pen Note, Green Slate) used to leave steps along the edge of its box on an Urdu or
// Arabic line, because libass draws the box of each run from that run's own font and the letters came from another face. The line is now drawn in one
// face (Arial). Measured with the real ffmpeg: for every column inside the box, where the picture stops being the plain grey at the top and at the
// bottom; a clean box has one top and one bottom.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const ffmpegStatic = require('ffmpeg-static');

const hasFfmpeg = Boolean(ffmpegStatic) && fs.existsSync(ffmpegStatic);
const hasArial = fs.existsSync(path.join('C:', 'Windows', 'Fonts', 'arial.ttf'));
const { renderStyledAss, drawsInBoxArabicFont, BOX_ARABIC_FONT } = require('../src/captionStyles/captionStylesAss.ts');
const { getCaptionStyle, CAPTION_STYLES } = require('../src/captionStyles/captionStyles.ts');

const dirs = [];
test.after(() => { for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true }); });

// The override tag the line starts with: a backslash, fn, the face.
const TAG = `${String.fromCharCode(92)}fn${BOX_ARABIC_FONT}`;
const URDU = 'صبح کی عادتیں دن کو آسان بناتی ہیں';
const ARABIC = 'عادات الصباح تجعل يومك أسهل بكثير';
const LATIN = 'Morning habits make the day easier';
const groupFor = (text) => [{ cue: { start: 0.1, end: 2.5, text }, words: text.split(' ').map((word, i) => ({ text: word, start: 0.1 + i * 0.3, end: 0.1 + i * 0.3 + 0.28 })) }];

const stepsOf = (ass, width, height) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-boxrtl-'));
  dirs.push(dir);
  fs.writeFileSync(path.join(dir, 'c.ass'), ass, 'utf8');
  const r = spawnSync(ffmpegStatic, ['-v', 'error', '-f', 'lavfi', '-i', `color=c=0x808080:s=${width}x${height}:d=3:r=10`, '-vf', 'ass=c.ass', '-ss', '1.0', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, maxBuffer: 400 * 1024 * 1024 });
  assert.equal(r.status, 0, String(r.stderr));
  const raw = r.stdout;
  const off = (i) => Math.abs(raw[i] - 128) > 3 || Math.abs(raw[i + 1] - 128) > 3 || Math.abs(raw[i + 2] - 128) > 3;
  let minX = 1e9; let maxX = -1;
  for (let i = 0; i + 2 < raw.length; i += 3) if (off(i)) { const x = (i / 3) % width; if (x < minX) minX = x; if (x > maxX) maxX = x; }
  assert.ok(maxX > 0, 'something is drawn');
  const tops = []; const bottoms = [];
  for (let x = minX + 6; x <= maxX - 6; x += 1) {
    let top = -1; let bottom = -1;
    for (let y = 0; y < height; y += 1) { if (off((y * width + x) * 3)) { if (top < 0) top = y; bottom = y; } }
    if (top >= 0) { tops.push(top); bottoms.push(bottom); }
  }
  const range = (a) => Math.max(...a) - Math.min(...a);
  return { top: range(tops), bottom: range(bottoms) };
};

test('the three box looks without Arabic letters draw a right-to-left line in one face; every other line is written as before', () => {
  const ids = CAPTION_STYLES.filter((style) => drawsInBoxArabicFont(style)).map((style) => style.id).sort();
  assert.deepEqual(ids, ['green-slate', 'pen-note', 'terminal']);
  for (const id of ids) {
    const style = getCaptionStyle(id);
    assert.ok(renderStyledAss(groupFor(URDU), { width: 1080, height: 1920 }, style).includes(TAG), `${id}: Urdu line`);
    assert.ok(!renderStyledAss(groupFor(LATIN), { width: 1080, height: 1920 }, style).includes(TAG), `${id}: a Latin line is untouched`);
  }
  for (const id of ['dark-box', 'light-box', 'newsroom', 'clean-white']) {
    assert.ok(!renderStyledAss(groupFor(URDU), { width: 1080, height: 1920 }, getCaptionStyle(id)).includes(TAG), `${id}: its own font has Arabic letters`);
  }
});

for (const id of ['terminal', 'pen-note', 'green-slate']) {
  for (const [name, text] of [['Urdu', URDU], ['Arabic', ARABIC]]) {
    for (const [width, height] of [[1080, 1920], [1920, 1080]]) {
      test(`${id}: the box round an ${name} line has a clean edge (${width}x${height})`, { skip: !hasFfmpeg || !hasArial, timeout: 120000 }, () => {
        const style = { ...getCaptionStyle(id), animation: 'none', wordsPerLine: 9 };
        const { top, bottom } = stepsOf(renderStyledAss(groupFor(text), { width, height }, style), width, height);
        assert.ok(top <= 2 && bottom <= 2, `top steps ${top}px, bottom steps ${bottom}px`);
      });
    }
  }
}
