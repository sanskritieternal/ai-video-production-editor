// APP-157, slice C3a: the explainer export with the real ffmpeg: two scenes of pictures drawn on to a voice, in both styles and both shapes. The pictures are
// drawings the test makes (black lines on white for the doodle style, white chalk on black for the chalkboard) and the voice is a tone, so everything is
// measured on the video that comes out: its size and length, the board's colour, ink that grows frame by frame, the next scene starting empty, the sound and
// the captions. A plan or a picture that cannot be used is refused with a reason before anything is asked or written.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { createCanvas } = require('@napi-rs/canvas');
const { renderExplainer } = require('./explainer-render');
const { registerExplainerIpc } = require('./explainer-ipc');
const { resolveFfmpegPath } = require('./studio-render');
const { layoutVoiceTrack } = require('../src/reel/reelVoice.ts');
const { splitScenes, planScenes, tokens } = require('../src/explainer/scenePlan.ts');

const FFMPEG = resolveFfmpegPath();
const dirs = [];
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'explainer-test-')); dirs.push(d); return d; };

const SCRIPT = 'Plants make their own food from sunlight. The leaves catch the light and the roots drink water. This is how a seed grows into a tree.\n\nAnimals cannot do this. They eat plants or other animals to get their energy.';

/** A drawing as PNG bytes: lines and a circle, in the given colours on the given ground. */
const drawing = (ink, ground, size = [640, 480]) => {
  const canvas = createCanvas(size[0], size[1]);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = ground; ctx.fillRect(0, 0, size[0], size[1]);
  ctx.strokeStyle = ink; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.arc(size[0] / 2, size[1] / 2, 120, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(100, size[1] - 60); ctx.lineTo(size[0] - 100, size[1] - 60); ctx.stroke();
  for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(size[0] / 2 + Math.cos(a) * 150, size[1] / 2 + Math.sin(a) * 150); ctx.lineTo(size[0] / 2 + Math.cos(a) * 200, size[1] / 2 + Math.sin(a) * 200); ctx.stroke(); }
  return new Uint8Array(canvas.toBuffer('image/png'));
};
const tone = (dir, name, seconds) => {
  const file = path.join(dir, name);
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=330:duration=${seconds}`, '-ar', '44100', '-ac', '1', file]);
  assert.equal(r.status, 0, String(r.stderr));
  return file;
};

/** The voice (one clip per scene), the plan timed by it, and the pictures: what the page will hand over. */
const build = (dir, ink, ground) => {
  const scenes = splitScenes(SCRIPT);
  assert.equal(scenes.length, 2);
  const lines = scenes.map((scene) => ({ text: scene.text, role: 'body', keyWords: [] }));
  const track = layoutVoiceTrack(lines, scenes.map((scene, i) => ({ url: tone(dir, `scene${i}.wav`, i === 0 ? 5 : 4), duration: i === 0 ? 5 : 4 })));
  assert.equal(track.words.length, tokens(SCRIPT).length, 'the voice has one word time for each word of the script');
  const cues = [
    [{ prompt: 'a plant', anchor: 'Plants' }, { prompt: 'a sun', anchor: 'light' }],
    [{ prompt: 'an animal', anchor: 'Animals' }],
  ];
  const plan = planScenes(scenes, cues, track.words);
  const pictures = {};
  plan.forEach((scene, i) => scene.pictures.forEach((_p, k) => { pictures[`${i}-${k}`] = drawing(ink, ground, k === 1 ? [480, 480] : [640, 480]); }));
  const clipBytes = track.clips.map((clip) => new Uint8Array(fs.readFileSync(clip.url)));
  return { plan, track, pictures, clipBytes };
};

const info = (file) => spawnSync(FFMPEG, ['-i', file], { encoding: 'utf8' }).stderr;
const durationOf = (file) => { const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(info(file)); return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : NaN; };
const frameOf = (file, t) => spawnSync(FFMPEG, ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 40 * 1024 * 1024 }).stdout;
/** Pixels satisfying a test, in the rows from `fromY` to `toY` of a frame `width` wide (the drawing area: the captions below it are left out). */
const countWhere = (raw, test, width = 1080, fromY = 0, toY = Infinity) => { let n = 0; const rows = raw.length / 3 / width; for (let y = Math.max(0, fromY); y < Math.min(rows, toY); y += 1) for (let x = 0; x < width; x += 1) { const i = (y * width + x) * 3; if (test(raw[i], raw[i + 1], raw[i + 2])) n += 1; } return n; };
const near = (a, b, tolerance = 16) => a.every((v, i) => Math.abs(v - b[i]) <= tolerance);
const sizeOf = (file) => (/(\d{3,4}x\d{3,4})/.exec(info(file).split('Video:')[1] || '') || [])[1];

test('the doodle style on a white board, 9:16: the board, ink that grows frame by frame, the next scene starting empty, the voice and the captions', { timeout: 300000 }, async () => {
  const dir = tmp();
  const { plan, track, pictures } = build(dir, '#111111', '#FFFFFF');
  const out = path.join(dir, 'doodle.mp4');
  const result = await renderExplainer({ plan, styleId: 'doodle-explainer', aspect: '9:16', pictures, audio: { track, captionStyleId: 'dark-box' }, outPath: out, fps: 10 });
  assert.equal(result.sound, true);
  assert.equal(result.captions, true);
  assert.equal(sizeOf(out), '1080x1920');
  assert.ok(Math.abs(durationOf(out) - result.seconds) < 0.5, `length ${durationOf(out)} against ${result.seconds}`);
  assert.equal((info(out).match(/Audio:/g) || []).length, 1);

  const first = plan[0];
  const second = plan[1];
  const board = frameOf(out, 0.1);
  const boardPixel = (raw, x, y) => [raw[(y * 1080 + x) * 3], raw[(y * 1080 + x) * 3 + 1], raw[(y * 1080 + x) * 3 + 2]];
  assert.ok(near(boardPixel(board, 540, 900), [0xFA, 0xFA, 0xF8]), `the board is off-white: ${boardPixel(board, 540, 900)}`);
  assert.ok(near(boardPixel(board, 5, 5), [0xE3, 0xE6, 0xEA]), `the frame around it: ${boardPixel(board, 5, 5)}`);
  const dark = (r, g, b) => r < 70 && g < 70 && b < 70;
  const times = [first.start + 0.05, first.start + 0.6, first.start + 1.2, first.start + 2.2, first.end - 0.6];
  const area = (raw) => countWhere(raw, dark, 1080, 80, 1330); // above the caption strip, so a caption's box is not counted as ink
  const inks = times.map((t) => area(frameOf(out, Math.max(0, t))));
  for (let i = 1; i < inks.length; i += 1) assert.ok(inks[i] >= inks[i - 1], `ink never goes down in the first scene: ${inks.join(', ')}`);
  assert.ok(inks[3] > inks[1] * 1.3, `it grows: ${inks.join(', ')}`);
  assert.ok(inks[0] < inks[4] * 0.2, `almost nothing at the first moment: ${inks.join(', ')}`);
  const startOfSecond = area(frameOf(out, second.start + 0.05));
  assert.ok(startOfSecond < inks[4] * 0.2, `the second scene starts empty: ${startOfSecond} against ${inks[4]}`);
  assert.ok(area(frameOf(out, second.end - 0.3)) > startOfSecond * 3, 'and its picture is drawn by its end');
});

test('the chalkboard style on a dark green board, 16:9: white chalk on the board, drawn on frame by frame, wide size, no captions without being asked', { timeout: 300000 }, async () => {
  const dir = tmp();
  const { plan, track, pictures } = build(dir, '#F5F5F5', '#000000');
  const out = path.join(dir, 'chalk.mp4');
  const result = await renderExplainer({ plan, styleId: 'chalkboard', aspect: '16:9', speed: 'fast', pictures, audio: { track }, outPath: out, fps: 10 });
  assert.equal(result.captions, false);
  assert.equal(sizeOf(out), '1920x1080');
  const board = frameOf(out, 0.1);
  const px = (raw, x, y) => [raw[(y * 1920 + x) * 3], raw[(y * 1920 + x) * 3 + 1], raw[(y * 1920 + x) * 3 + 2]];
  assert.ok(near(px(board, 960, 500), [0x24, 0x35, 0x2F]), `the board is dark green: ${px(board, 960, 500)}`);
  assert.ok(near(px(board, 5, 5), [0x8A, 0x5A, 0x36]), `the wooden frame: ${px(board, 5, 5)}`);
  const chalk = (r, g, b) => r > 215 && g > 215 && b > 215;
  const first = plan[0];
  const area = (raw) => countWhere(raw, chalk, 1920, 40, 800);
  const a = area(frameOf(out, first.start + 0.4));
  const b = area(frameOf(out, first.start + 1.4));
  const c = area(frameOf(out, first.end - 0.5));
  assert.ok(a < b && b < c, `chalk grows: ${a}, ${b}, ${c}`);
  assert.ok(area(frameOf(out, plan[1].start + 0.05)) < c * 0.2, 'the next scene starts empty');
});

test('a plan, a style, a picture or a place that cannot be used is refused with a reason before the save dialog; without a voice the video has no sound', { timeout: 300000 }, async () => {
  const dir = tmp();
  const { plan, pictures, track } = build(dir, '#111111', '#FFFFFF');
  const handlers = new Map();
  registerExplainerIpc({ ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, app: { getPath: () => os.tmpdir() }, dialog: { showSaveDialog: async () => { throw new Error('the save dialog must not open'); } }, BrowserWindow: { fromWebContents: () => null } });
  const call = (payload) => handlers.get('explainer:render')({ sender: { send: () => {} } }, { jobId: `j${Math.random()}`, suggestedName: 'x', ...payload });
  assert.match((await call({ plan, styleId: 'no-such', aspect: '16:9', pictures: {} })).error, /style is not known/);
  assert.match((await call({ plan: [], styleId: 'chalkboard', aspect: '16:9', pictures: {} })).error, /plan cannot be drawn: the plan has no scenes/);
  assert.match((await call({ plan, styleId: 'chalkboard', aspect: '4:3', pictures: {} })).error, /shape must be one of/);
  assert.match((await call({ plan, styleId: 'chalkboard', aspect: '16:9', speed: 'warp', pictures: {} })).error, /speed must be one of/);
  assert.match((await call({ plan, styleId: 'chalkboard', aspect: '16:9', pictures: { 'x-y': new Uint8Array([1]) } })).error, /not a picture place/);
  await assert.rejects(renderExplainer({ plan, styleId: 'chalkboard', aspect: '16:9', pictures: { '0-0': new Uint8Array([1, 2, 3, 4]) }, outPath: path.join(dir, 'x.mp4'), fps: 5 }), /picture 0-0 could not be read/);
  await assert.rejects(renderExplainer({ plan, styleId: 'chalkboard', aspect: '16:9', pictures, outPath: 'relative.mp4' }), /absolute output path/);
  const silent = path.join(dir, 'silent.mp4');
  const done = await renderExplainer({ plan: plan.slice(0, 1), styleId: 'doodle-explainer', aspect: '16:9', pictures, outPath: silent, fps: 5 });
  assert.equal(done.sound, false);
  assert.equal((info(silent).match(/Audio:/g) || []).length, 0);
  assert.ok(track.totalSeconds > 0);
});

test('the bridge renders through explainer:render into the test folder with the voice and the pictures as bytes, and leaves no partial file', { timeout: 300000 }, async () => {
  const dir = tmp();
  const folder = tmp();
  process.env.STUDIO_PACKAGED_TEST = '1';
  process.env.STUDIO_TEST_REEL_DIR = folder;
  try {
    const { plan, track, pictures, clipBytes } = build(dir, '#111111', '#FFFFFF');
    const handlers = new Map();
    const sent = [];
    registerExplainerIpc({ ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, app: { getPath: () => os.tmpdir() }, dialog: { showSaveDialog: async () => { throw new Error('no dialog'); } }, BrowserWindow: { fromWebContents: () => null } });
    const done = await handlers.get('explainer:render')({ sender: { send: (channel, data) => sent.push([channel, data]) } }, {
      jobId: 'e1', plan, styleId: 'doodle-explainer', aspect: '9:16', speed: 'fast', pictures, suggestedName: 'How plants grow',
      audio: { track: { ...track, clips: track.clips.map((clip) => ({ ...clip, url: '', mime: 'audio/wav' })) }, clipBytes, captionStyleId: 'dark-box' },
    });
    assert.equal(done.ok, true, done.error);
    assert.equal(path.dirname(done.path), folder);
    assert.ok(fs.existsSync(done.path));
    assert.equal(done.sound, true);
    assert.equal(done.captions, true);
    assert.equal(fs.readdirSync(folder).filter((f) => f.endsWith('.rendering.mp4')).length, 0);
    assert.ok(sent.some(([channel, data]) => channel === 'explainer:progress' && data.jobId === 'e1'));
  } finally { delete process.env.STUDIO_PACKAGED_TEST; delete process.env.STUDIO_TEST_REEL_DIR; }
});

test('the other four styles export too: ruled paper, old paper, a blueprint grid and a marker board come out in the video with their own colours', { timeout: 300000 }, async () => {
  const dir = tmp();
  const { plan, track, pictures } = build(dir, '#111111', '#FFFFFF');
  const one = plan.slice(0, 1);
  const px = (raw, w, x, y) => [raw[(y * w + x) * 3], raw[(y * w + x) * 3 + 1], raw[(y * w + x) * 3 + 2]];
  const checks = {
    'lined-notebook': { aspect: '9:16', w: 1080, at: [540, 1500], want: [0xFB, 0xF8, 0xEE] },
    'storybook-parchment': { aspect: '16:9', w: 1920, at: [960, 540], want: [0xF0, 0xE2, 0xC2] },
    'blueprint-plans': { aspect: '16:9', w: 1920, at: [975, 541], want: [0x12, 0x40, 0x8C] },
    'marker-board': { aspect: '16:9', w: 1920, at: [960, 540], want: [0xFF, 0xFF, 0xFF] },
  };
  for (const [styleId, c] of Object.entries(checks)) {
    const out = path.join(dir, `${styleId}.mp4`);
    const result = await renderExplainer({ plan: one, styleId, aspect: c.aspect, pictures: { '0-0': pictures['0-0'] }, audio: { track }, outPath: out, fps: 5 });
    assert.ok(result.seconds > 0);
    const raw = frameOf(out, 0.1);
    const here = px(raw, c.w, c.at[0], c.at[1]);
    assert.ok(near(here, c.want, 40), `${styleId}: board colour in the video ${here} against ${c.want}`);
    if (styleId === 'lined-notebook') {
      // ruled lines: along a vertical strip many rows are the blue-grey line colour
      let rows = 0; for (let y = 300; y < 1500; y += 1) if (near(px(raw, 1080, 700, y), [0xC5, 0xD3, 0xEC], 28)) rows += 1;
      assert.ok(rows >= 15, `ruled lines survive the encoding: ${rows} rows`);
    }
    if (styleId === 'blueprint-plans') {
      let lines = 0; for (let x = 200; x < 1700; x += 1) if (!near(px(raw, 1920, x, 700), [0x12, 0x40, 0x8C], 12)) lines += 1;
      assert.ok(lines >= 25, `the grid survives the encoding: ${lines} columns off the base colour`);
    }
  }
});
