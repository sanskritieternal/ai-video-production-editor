// APP-156, slice B3: the Product Drop template exported to a real MP4 through the bridge (real ffmpeg), the picture the user added is in the video,
// text that cannot be read is refused before anything is asked or written, and a bad template is refused with its reason.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { createCanvas } = require('@napi-rs/canvas');
const { registerPromoIpc } = require('./promo-ipc');
const { renderPromo } = require('./promo-render');
const { resolveFfmpegPath } = require('./studio-render');

const FFMPEG = resolveFfmpegPath();
const TEMPLATE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'promo', 'templates', 'product-drop.json'), 'utf8'));
const VALUES = Object.fromEntries(TEMPLATE.fields.map((f) => [f.id, f.example || '']));
const dirs = [];
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-ipc-test-')); dirs.push(d); return d; };

const orangePng = () => {
  const canvas = createCanvas(400, 300);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#F57C00';
  ctx.fillRect(0, 0, 400, 300);
  return new Uint8Array(canvas.toBuffer('image/png'));
};
const durationOf = (file) => {
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(spawnSync(FFMPEG, ['-i', file], { encoding: 'utf8' }).stderr);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : NaN;
};
const frameAt = (file, t, width, height) => {
  const raw = spawnSync(FFMPEG, ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 20 * 1024 * 1024 }).stdout;
  return (x, y) => [raw[(y * width + x) * 3], raw[(y * width + x) * 3 + 1], raw[(y * width + x) * 3 + 2]];
};
const near = (a, b, tolerance = 14) => a.every((v, i) => Math.abs(v - b[i]) <= tolerance);

const harness = () => {
  const handlers = new Map();
  const sent = [];
  const ipcMain = { handle: (name, fn) => handlers.set(name, fn) };
  const dialog = { showSaveDialog: async () => { throw new Error('the save dialog must not open in this test'); } };
  const BrowserWindow = { fromWebContents: () => null };
  const app = { getPath: () => os.tmpdir() };
  registerPromoIpc({ ipcMain, app, dialog, BrowserWindow });
  const event = { sender: { send: (channel, data) => sent.push([channel, data]) } };
  return { call: (name, payload) => handlers.get(name)(event, payload), sent };
};

test('Product Drop renders to a 1080x1920 MP4 of the right length, with the user\'s picture and brand colour in it', { timeout: 240000 }, async () => {
  const dir = tmp();
  const out = path.join(dir, 'drop.mp4');
  const progress = [];
  const result = await renderPromo({ template: TEMPLATE, values: VALUES, images: { photo: orangePng() }, outPath: out, fps: 10, onProgress: (p) => progress.push(p) });
  assert.equal(result.frames, 150);
  assert.ok(Math.abs(durationOf(out) - 15) < 0.3, `length ${durationOf(out)}`);
  assert.ok(progress.length > 5 && progress[progress.length - 1] === 1);
  const first = frameAt(out, 2, 1080, 1920);
  assert.ok(near(first(540, 500), [0xF5, 0x7C, 0x00]), `the picture: ${first(540, 500)}`);
  assert.ok(near(first(200, 1040), [0xC2, 0x18, 0x5B]), `the price tag in the brand colour: ${first(200, 1040)}`);
  assert.ok(near(first(540, 1800), [0x11, 0x18, 0x27]), `the dark background: ${first(540, 1800)}`);
  const last = frameAt(out, 13.5, 1080, 1920);
  assert.ok(near(last(20, 20), [0xC2, 0x18, 0x5B]), `the last scene is on the brand colour: ${last(20, 20)}`);
});

test('the bridge renders into the test folder, reports progress, and moves the finished file into place', { timeout: 240000 }, async () => {
  const dir = tmp();
  process.env.STUDIO_PACKAGED_TEST = '1';
  process.env.STUDIO_TEST_REEL_DIR = dir;
  try {
    const { call, sent } = harness();
    const short = { ...TEMPLATE, durationSec: 3.5, scenes: TEMPLATE.scenes.filter((s) => s.end <= 3.5).map((s) => ({ ...s })) };
    const done = await call('promo:render', { jobId: 'j1', template: short, values: VALUES, images: { photo: orangePng() }, suggestedName: 'My product' });
    assert.equal(done.ok, true, done.error);
    assert.equal(path.dirname(done.path), dir);
    assert.ok(fs.existsSync(done.path));
    assert.equal(fs.readdirSync(dir).filter((f) => f.endsWith('.rendering.mp4')).length, 0, 'no partial file is left');
    assert.ok(sent.some(([channel, data]) => channel === 'promo:progress' && data.jobId === 'j1'));
  } finally { delete process.env.STUDIO_PACKAGED_TEST; delete process.env.STUDIO_TEST_REEL_DIR; }
});

test('text that cannot be read is refused before the save dialog, naming the text', async () => {
  const { call } = harness();
  const refused = await call('promo:render', { jobId: 'j2', template: TEMPLATE, values: { ...VALUES, brand: '#FFE066' }, images: {}, suggestedName: 'x' });
  assert.equal(refused.ok, false);
  assert.match(refused.error, /cannot be read on its background/);
  assert.match(refused.error, /\$29/);
});

test('a template with mistakes is refused with its reasons, and a picture that is not a picture is named', async () => {
  const { call } = harness();
  const bad = await call('promo:render', { jobId: 'j3', template: { ...TEMPLATE, aspect: 'square' }, values: VALUES, images: {}, suggestedName: 'x' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /The template is not valid: aspect: aspect must be one of/);
  const dir = tmp();
  // A file that is not a picture must fail at once; the canvas module's loadImage never finished for it.
  await assert.rejects(renderPromo({ template: TEMPLATE, values: VALUES, images: { photo: new Uint8Array([1, 2, 3, 4]) }, outPath: path.join(dir, 'x.mp4'), fps: 5 }), /picture for "photo" could not be read/);
  await assert.rejects(renderPromo({ template: TEMPLATE, values: VALUES, outPath: 'relative.mp4' }), /absolute output path/);
});

test('every starter template (all eighteen) renders to an MP4 of its own length and shape, with the stand-in pictures', { timeout: 900000 }, async () => {
  const folder = path.join(__dirname, '..', 'src', 'promo', 'templates');
  const dir = tmp();
  for (const name of fs.readdirSync(folder).filter((n) => n.endsWith('.json'))) {
    const template = JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8'));
    const values = Object.fromEntries(template.fields.map((f) => [f.id, f.example || '']));
    const out = path.join(dir, `${template.id}.mp4`);
    const result = await renderPromo({ template, values, images: {}, outPath: out, fps: 4 });
    assert.equal(result.frames, template.durationSec * 4, template.id);
    assert.ok(Math.abs(durationOf(out) - template.durationSec) < 0.6, `${template.id}: length ${durationOf(out)}`);
    const info = spawnSync(FFMPEG, ['-i', out], { encoding: 'utf8' }).stderr;
    const wanted = template.aspect === '9:16' ? '1080x1920' : '1920x1080';
    assert.ok(info.includes(wanted), `${template.id}: size ${wanted}`);
  }
});
