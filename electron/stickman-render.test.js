// APP-157, step 5: the stickman export with the real ffmpeg. The clips are plain colours the test makes (red, green, blue), so what comes out is measured on the
// video itself: its size and length, each scene's colour at its middle, a clip of another shape centred on the white ground, a short clip held and a long one cut,
// a scene with no clip showing the plain ground, the voice, the captions. A clip that cannot be read, or a plan that cannot be made, is refused with a reason.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { renderStickman } = require('./stickman-render');
const { registerStickmanIpc } = require('./stickman-ipc');
const { resolveFfmpegPath } = require('./studio-render');
const { layoutVoiceTrack } = require('../src/reel/reelVoice.ts');
const { splitScenes, tokens } = require('../src/explainer/scenePlan.ts');
const { makePlan, sceneLines } = require('../src/explainer/explainerSession.ts');
const { sceneDurations } = require('../src/explainer/stickman.ts');
const { explainerSeconds } = require('../src/explainer/compose.ts');

const FFMPEG = resolveFfmpegPath();
const dirs = [];
test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stickman-test-')); dirs.push(d); return d; };

const SCRIPT = 'A boy finds a lost kite in the park and ties it to a long string.\n\nThe wind lifts the kite high and he runs along the path laughing out loud.\n\nThe string slips away and the kite floats over the hills far from home.\n\nAt dusk he walks home and promises to make another one tomorrow.';

const clip = (dir, name, colour, size, seconds) => {
  const file = path.join(dir, name);
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=${colour}:s=${size}:d=${seconds}:r=24`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', file]);
  assert.equal(r.status, 0, String(r.stderr));
  return file;
};
const tone = (dir, name, seconds) => {
  const file = path.join(dir, name);
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=330:duration=${seconds}`, '-ar', '44100', '-ac', '1', file]);
  assert.equal(r.status, 0, String(r.stderr));
  return file;
};
const info = (file) => spawnSync(FFMPEG, ['-i', file], { encoding: 'utf8' }).stderr;
const frameOf = (file, t) => spawnSync(FFMPEG, ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 40 * 1024 * 1024 }).stdout;
const colourAt = (buf, w, x, y) => { const i = (y * w + x) * 3; return [buf[i], buf[i + 1], buf[i + 2]]; };
const near = (got, want, tolerance = 40) => got.every((v, i) => Math.abs(v - want[i]) <= tolerance);
const expectColour = (buf, w, x, y, want, label) => { const got = colourAt(buf, w, x, y); assert.ok(near(got, want), `${label}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`); };
const RED = [255, 0, 0]; const GREEN = [0, 255, 0]; const BLUE = [0, 0, 255]; const WHITE = [255, 255, 255];

/** The voice (one clip for each scene), the plan timed by it, and the clips: what the page will hand over. */
const build = (dir) => {
  const scenes = splitScenes(SCRIPT);
  assert.equal(scenes.length, 4);
  const lengths = [4, 4, 4, 4];
  const track = layoutVoiceTrack(sceneLines(scenes), scenes.map((_s, i) => ({ url: tone(dir, `scene${i}.wav`, lengths[i]), duration: lengths[i] })));
  assert.equal(track.words.length, tokens(SCRIPT).length);
  const plan = makePlan({ scenes, cues: scenes.map(() => []) }, track);
  const total = Math.max(explainerSeconds(plan), track.totalSeconds);
  const durations = sceneDurations(plan, total);
  // scene 0: a red clip SHORTER than its scene (held); scene 1: a green clip in the wrong shape (tall); scene 2: no clip; scene 3: a blue clip LONGER than its scene (cut)
  const clipFiles = {
    0: clip(dir, 'red.mp4', 'red', '640x360', 1),
    1: clip(dir, 'green.mp4', '0x00FF00', '360x640', 2),
    3: clip(dir, 'blue.mp4', 'blue', '640x360', Math.ceil(durations[3]) + 3),
  };
  return { plan, track, total, durations, clipFiles };
};
const middle = (plan, durations, i) => (i === 0 ? 0 : plan[i].start) + durations[i] / 2;

test('the clips are laid along the narration: each scene shows its clip, a short one is held, a long one cut, a missing one is the plain ground', { timeout: 300000 }, async () => {
  const dir = tmp();
  const { plan, track, total, durations, clipFiles } = build(dir);
  const out = path.join(dir, 'out.mp4');
  const result = await renderStickman({ plan, clipFiles, aspect: '16:9', outPath: out, audio: { track: { ...track }, captionStyleId: 'dark-box' } });
  assert.equal(result.sound, true);
  assert.equal(result.captions, true);
  assert.deepEqual(result.missing, [2]);
  const text = info(out);
  assert.match(text, /Video: h264.*1280x720/);
  assert.equal((text.match(/Audio:/g) || []).length, 1);
  const seconds = Number(/Duration: (\d+):(\d+):([\d.]+)/.exec(text).slice(1).reduce((sum, part, i) => sum * (i < 2 ? 60 : 1) + Number(part), 0));
  assert.ok(Math.abs(seconds - total) < 0.25, `length ${seconds} against ${total}`);
  const w = 1280; const h = 720;
  const at = (i) => frameOf(out, middle(plan, durations, i));
  // the middle of a scene is past the clip's own length for scene 0 (1 s clip, a scene of several seconds): the last picture is held
  assert.ok(durations[0] > 2, `scene 0 lasts ${durations[0]}`);
  expectColour(at(0), w, 100, 100, RED, 'scene 0: red, held after its one second');
  const tall = at(1);
  expectColour(tall, w, 640, 100, GREEN, 'scene 1: green in the middle');
  expectColour(tall, w, 5, 360, WHITE, 'scene 1: the tall clip sits on the white ground, with bars each side');
  expectColour(at(2), w, 100, 100, WHITE, 'scene 2 has no clip: the plain ground');
  expectColour(at(3), w, 100, 100, BLUE, 'scene 3: the long blue clip, cut to its scene');
  assert.ok(h === 720);
});

test('the captions are burned in on top of the clips, and without them the same moment has none', { timeout: 300000 }, async () => {
  const dir = tmp();
  const { plan, track, clipFiles } = build(dir);
  const withCaptions = path.join(dir, 'with.mp4');
  const without = path.join(dir, 'without.mp4');
  await renderStickman({ plan, clipFiles, aspect: '16:9', outPath: withCaptions, audio: { track: { ...track }, captionStyleId: 'dark-box' } });
  await renderStickman({ plan, clipFiles, aspect: '16:9', outPath: without, audio: { track: { ...track } } });
  const t = plan[0].start + 1;
  const a = frameOf(withCaptions, t); const b = frameOf(without, t);
  let differing = 0;
  for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) differing += 1;
  assert.ok(differing > 2000, `${differing} pixels differ where a caption is spoken`);
});

test('a tall video has the tall size, and a video with no voice has no sound track', { timeout: 300000 }, async () => {
  const dir = tmp();
  const { plan, clipFiles } = build(dir);
  const out = path.join(dir, 'tall.mp4');
  const result = await renderStickman({ plan, clipFiles, aspect: '9:16', outPath: out });
  assert.equal(result.sound, false);
  assert.equal(result.captions, false);
  const text = info(out);
  assert.match(text, /Video: h264.*720x1280/);
  assert.equal((text.match(/Audio:/g) || []).length, 0);
});

test('a clip that cannot be read, or a plan that cannot be made, is refused with a reason and leaves no file', { timeout: 300000 }, async () => {
  const dir = tmp();
  const { plan, clipFiles } = build(dir);
  const broken = path.join(dir, 'broken.mp4');
  fs.writeFileSync(broken, Buffer.from('this is not a video'));
  const out = path.join(dir, 'x.mp4');
  await assert.rejects(renderStickman({ plan, clipFiles: { ...clipFiles, 1: broken }, aspect: '16:9', outPath: out }), /clip for scene 2 could not be read/);
  assert.equal(fs.existsSync(out), false);
  await assert.rejects(renderStickman({ plan: [], clipFiles, aspect: '16:9', outPath: out }), /plan cannot be made: the plan has no scenes/);
  await assert.rejects(renderStickman({ plan, clipFiles, aspect: '4:3', outPath: out }), /shape must be one of/);
  await assert.rejects(renderStickman({ plan, clipFiles, aspect: '16:9', outPath: 'relative.mp4' }), /absolute output path/);
  await assert.rejects(renderStickman({ plan: new Array(25).fill(plan[0]), clipFiles, aspect: '16:9', outPath: out }), /plan cannot be made/);
});

test('the bridge renders through stickman:render into the test folder with the clips and the voice as bytes, reports progress and the missing scene, and leaves no partial file', { timeout: 300000 }, async () => {
  const dir = tmp();
  const folder = tmp();
  process.env.STUDIO_PACKAGED_TEST = '1';
  process.env.STUDIO_TEST_REEL_DIR = folder;
  try {
    const { plan, track, clipFiles } = build(dir);
    const handlers = new Map();
    const sent = [];
    registerStickmanIpc({ ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, app: { getPath: () => os.tmpdir() }, dialog: { showSaveDialog: async () => { throw new Error('no dialog'); } }, BrowserWindow: { fromWebContents: () => null } });
    const call = (payload) => handlers.get('stickman:render')({ sender: { send: (channel, data) => sent.push([channel, data]) } }, { jobId: `j${Math.random()}`, suggestedName: 'x', ...payload });
    assert.match((await call({ plan: [], aspect: '16:9', clips: {} })).error, /plan has no scenes/);
    assert.match((await call({ plan, aspect: '4:3', clips: {} })).error, /shape must be one of/);
    assert.match((await call({ plan, aspect: '16:9', clips: { x: new Uint8Array([1]) } })).error, /not a scene number/);
    const clips = Object.fromEntries(Object.entries(clipFiles).map(([key, file]) => [key, new Uint8Array(fs.readFileSync(file))]));
    const done = await call({
      jobId: 's1', plan, aspect: '16:9', clips, suggestedName: 'The kite',
      audio: { track: { ...track, clips: track.clips.map((c) => ({ ...c, url: '', mime: 'audio/wav' })) }, clipBytes: track.clips.map((c) => new Uint8Array(fs.readFileSync(c.url))), captionStyleId: 'dark-box' },
    });
    assert.equal(done.ok, true, done.error);
    assert.equal(path.dirname(done.path), folder);
    assert.ok(fs.existsSync(done.path));
    assert.deepEqual(done.missing, [2]);
    assert.equal(done.sound, true);
    assert.equal(done.captions, true);
    assert.equal(fs.readdirSync(folder).filter((f) => f.endsWith('.rendering.mp4')).length, 0);
    assert.ok(sent.some(([channel, data]) => channel === 'stickman:progress' && data.jobId === 's1' && data.fraction > 0));
    const first = sent.filter(([channel, data]) => channel === 'stickman:progress' && data.jobId === 's1').map(([, data]) => data.fraction);
    assert.deepEqual(first.slice(0, 2), [-1, 0], 'the page is told the save window is open, then that the render starts');
    assert.deepEqual((await handlers.get('stickman:cancel')({}, { jobId: 'nothing' })), { ok: true });
  } finally { delete process.env.STUDIO_PACKAGED_TEST; delete process.env.STUDIO_TEST_REEL_DIR; }
});
