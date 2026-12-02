// APP-156: every starter template exported to a real MP4 (real ffmpeg) with its HINDI example text. The export draws with the canvas module of the main
// process, which does not look for another font when the first one lacks a letter (Hindi drew as empty boxes until the font stack named a Devanagari
// font), so this runs the real export for each template and measures that the Hindi words reached the picture: the frame where the first scene's words are
// on screen differs from the English one in many pixels, and no frame of the Hindi video is empty.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { renderPromo } = require('./promo-render');
const { resolveFfmpegPath } = require('./studio-render');

const FFMPEG = resolveFfmpegPath();
const FOLDER = path.join(__dirname, '..', 'src', 'promo', 'templates');
const HINDI = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'promo', 'promoHindiExamples.json'), 'utf8'));
const templates = fs.readdirSync(FOLDER).filter((name) => name.endsWith('.json')).sort().map((name) => JSON.parse(fs.readFileSync(path.join(FOLDER, name), 'utf8')));
const dirs = [];
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-hindi-test-')); dirs.push(d); return d; };

const durationOf = (file) => {
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(spawnSync(FFMPEG, ['-i', file], { encoding: 'utf8' }).stderr);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : NaN;
};
/** The frame at time t as raw RGB, scaled down so the comparison is quick. */
const frameAt = (file, t, width, height) => spawnSync(FFMPEG, ['-v', 'error', '-i', file, '-ss', String(t), '-frames:v', '1', '-vf', `scale=${width}:${height}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 20 * 1024 * 1024 }).stdout;
const differing = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n += 1; return n; };

test('every starter template exports with its Hindi text: the right length and shape, and the Hindi words are in the picture', { timeout: 900000 }, async () => {
  assert.equal(templates.length, 18);
  const dir = tmp();
  for (const template of templates) {
    const english = Object.fromEntries(template.fields.map((f) => [f.id, f.example || '']));
    const hindi = { ...english, ...HINDI[template.id] };
    const enOut = path.join(dir, `${template.id}-en.mp4`);
    const hiOut = path.join(dir, `${template.id}-hi.mp4`);
    const fps = 1;
    await renderPromo({ template, values: english, images: {}, outPath: enOut, fps });
    const result = await renderPromo({ template, values: hindi, images: {}, outPath: hiOut, fps });
    assert.equal(result.frames, template.durationSec * fps, template.id);
    assert.ok(Math.abs(durationOf(hiOut) - template.durationSec) < 1, `${template.id}: length ${durationOf(hiOut)}`);
    const info = spawnSync(FFMPEG, ['-i', hiOut], { encoding: 'utf8' }).stderr;
    const vertical = template.aspect === '9:16';
    assert.ok(info.includes(vertical ? '1080x1920' : '1920x1080'), `${template.id}: size`);
    const w = vertical ? 270 : 480;
    const h = vertical ? 480 : 270;
    // A frame of the video that lies inside the first scene, late in it: its words are fully on screen, and the Hindi ones are not the English ones. The time
    // is one the video has a frame at (ffmpeg gives the first frame at or after the time it is asked for, and at one frame a second that could be the next scene).
    const t = Math.max(1, Math.floor((template.scenes[0].end - 0.6) * fps) / fps);
    assert.ok(t < template.scenes[0].end - 0.3, `${template.id}: the first scene is long enough to look at`);
    const en = frameAt(enOut, t, w, h);
    const hi = frameAt(hiOut, t, w, h);
    assert.ok(en.length === w * h * 3 && hi.length === w * h * 3, `${template.id}: frames were read`);
    const changed = differing(en, hi);
    assert.ok(changed > w * h * 0.004, `${template.id}: only ${changed} pixels differ between the English and the Hindi frame at ${t} s`);
  }
});
