const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const cache = require('./playback-cache');
const render = require('./playback-render');

const KEY = '0123456789abcd-aaaaaa';
const KEY_B = '0123456789abcd-bbbbbb';
const makeDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'playback-render-'));

const fakeIpc = () => {
  const handlers = new Map();
  return { handle: (name, fn) => handlers.set(name, fn), call: (name, args) => handlers.get(name)({}, args) };
};

const makeFrames = (dir, count, size = '320x180') => {
  execFileSync(render.resolveFfmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `testsrc=size=${size}:rate=30`, '-frames:v', String(count), path.join(dir, 'f%03d.jpg')]);
  return fs.readdirSync(dir).filter((name) => name.endsWith('.jpg')).sort().map((name) => fs.readFileSync(path.join(dir, name)));
};

const probe = (file) => spawnSync(render.resolveFfmpegPath(), ['-hide_banner', '-i', file, '-map', '0:v:0', '-c', 'copy', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;

test('buildRenderArgs: JPEG pictures in, H.264 MP4 out, even size, no sound', () => {
  const args = render.buildRenderArgs({ width: 1281, height: 721, fps: 29.97, outPath: 'x.mp4.part' });
  assert.deepEqual(args.slice(args.indexOf('-f'), args.indexOf('-f') + 2), ['-f', 'image2pipe']);
  assert.ok(args.includes('-an'));
  assert.ok(args.includes('libx264'));
  const filter = args[args.indexOf('-vf') + 1];
  assert.ok(filter.startsWith('scale=1280:720:flags=bicubic'), 'even size');
  assert.ok(filter.includes('out_color_matrix=bt709') && filter.includes('out_range=tv') && filter.endsWith('format=yuv420p'), 'BT.709 limited range');
  assert.equal(args[args.indexOf('-colorspace') + 1], 'bt709', 'the file says BT.709');
  assert.equal(args[args.indexOf('-framerate') + 1], '29.97');
  assert.equal(args.at(-1), 'x.mp4.part');
  assert.equal(render.evenSize(undefined, 640), 640);
  assert.equal(render.evenSize(99999, 640), 8192);
});

test('estimateRenderBytes grows with size and length', () => {
  const small = render.estimateRenderBytes({ width: 640, height: 360, fps: 30, seconds: 10 });
  const big = render.estimateRenderBytes({ width: 1920, height: 1080, fps: 30, seconds: 10 });
  assert.ok(big > small * 5);
  assert.equal(render.estimateRenderBytes({ width: 1920, height: 1080, fps: 30, seconds: 0 }), 0);
});

test('a real render: frames in, a committed H.264 file out, the part file gone', async () => {
  const scratch = makeDir();
  const cacheDir = path.join(scratch, 'cache');
  const frames = makeFrames(scratch, 30);
  const ipc = fakeIpc();
  const awake = [];
  cache.registerPlaybackCacheIpc({ ipcMain: ipc, getDir: () => cacheDir, render: { batchGuard: { acquire: () => awake.push('on'), release: () => awake.push('off'), freeSpace: async () => ({ ok: true, freeBytes: 1e12 }) } } });
  const started = await ipc.call('playbackRender:start', { key: KEY, width: 320, height: 180, fps: 30, seconds: 1 });
  assert.equal(started.ok, true);
  for (const frame of frames) assert.equal((await ipc.call('playbackRender:frame', { id: started.id, data: new Uint8Array(frame) })).ok, true);
  const done = await ipc.call('playbackRender:finish', { id: started.id });
  assert.equal(done.ok, true, done.error);
  assert.equal(done.frames, 30);
  assert.ok(done.bytes > 1000);
  assert.deepEqual(awake, ['on', 'off']);
  const listed = await ipc.call('playbackCache:list', {});
  assert.deepEqual(listed.files.map((file) => file.key), [KEY]);
  assert.equal(fs.existsSync(cache.partPath(cacheDir, KEY)), false);
  const info = probe(cache.filePath(cacheDir, KEY));
  assert.match(info, /Video: h264/);
  assert.match(info, /320x180/);
  assert.match(info, /Duration: 00:00:01\.00/);
  fs.rmSync(scratch, { recursive: true, force: true });
});

test('cancel kills ffmpeg, removes the part file and lets the machine sleep again', async () => {
  const scratch = makeDir();
  const cacheDir = path.join(scratch, 'cache');
  const frames = makeFrames(scratch, 3);
  const ipc = fakeIpc();
  const awake = [];
  cache.registerPlaybackCacheIpc({ ipcMain: ipc, getDir: () => cacheDir, render: { batchGuard: { acquire: () => awake.push('on'), release: () => awake.push('off') } } });
  const started = await ipc.call('playbackRender:start', { key: KEY_B, width: 320, height: 180, fps: 30, seconds: 1 });
  await ipc.call('playbackRender:frame', { id: started.id, data: frames[0] });
  const cancelled = await ipc.call('playbackRender:cancel', { id: started.id });
  assert.equal(cancelled.cancelled, true);
  assert.deepEqual(awake, ['on', 'off']);
  // On Windows the file is removed once ffmpeg has really ended, so give it a moment.
  for (let i = 0; i < 50 && fs.existsSync(cache.partPath(cacheDir, KEY_B)); i += 1) await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(fs.existsSync(cache.partPath(cacheDir, KEY_B)), false);
  const late = await ipc.call('playbackRender:frame', { id: started.id, data: frames[1] });
  assert.equal(late.ok, false);
  assert.equal((await ipc.call('playbackRender:cancel', { id: 'nope' })).cancelled, false);
  fs.rmSync(scratch, { recursive: true, force: true });
});

test('refused: a bad key, not enough room, no picture, a picture that is not one', async () => {
  const scratch = makeDir();
  const cacheDir = path.join(scratch, 'cache');
  const ipc = fakeIpc();
  const awake = [];
  const guard = { acquire: () => awake.push('on'), release: () => awake.push('off'), freeSpace: async () => ({ ok: true, freeBytes: 10 * 1024 * 1024 }) };
  cache.registerPlaybackCacheIpc({ ipcMain: ipc, getDir: () => cacheDir, render: { batchGuard: guard } });
  assert.equal((await ipc.call('playbackRender:start', { key: '../../x', width: 320, height: 180, fps: 30, seconds: 1 })).ok, false);
  const noRoom = await ipc.call('playbackRender:start', { key: KEY, width: 1920, height: 1080, fps: 30, seconds: 60 });
  assert.equal(noRoom.ok, false);
  assert.match(noRoom.error, /Not enough free space/);
  assert.deepEqual(awake, []);
  guard.freeSpace = async () => ({ ok: true, freeBytes: 1e12 });
  const started = await ipc.call('playbackRender:start', { key: KEY, width: 320, height: 180, fps: 30, seconds: 1 });
  assert.equal((await ipc.call('playbackRender:frame', { id: started.id, data: 'text' })).ok, false);
  const empty = await ipc.call('playbackRender:finish', { id: started.id });
  assert.equal(empty.ok, false);
  assert.deepEqual(awake, ['on', 'off']);
  assert.equal(fs.existsSync(cache.filePath(cacheDir, KEY)), false);
  fs.rmSync(scratch, { recursive: true, force: true });
});

test('a render that gets no picture for a while stops by itself', async () => {
  const scratch = makeDir();
  const ipc = fakeIpc();
  const awake = [];
  cache.registerPlaybackCacheIpc({ ipcMain: ipc, getDir: () => path.join(scratch, 'cache'), render: { idleMs: 80, batchGuard: { acquire: () => awake.push('on'), release: () => awake.push('off') } } });
  const started = await ipc.call('playbackRender:start', { key: KEY, width: 320, height: 180, fps: 30, seconds: 1 });
  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.deepEqual(awake, ['on', 'off']);
  assert.equal((await ipc.call('playbackRender:frame', { id: started.id, data: Buffer.from([1]) })).ok, false);
  fs.rmSync(scratch, { recursive: true, force: true });
});

// A browser plays an H.264 file without colour tags as BT.709. The pictures come from a canvas as JPEG (BT.601, full range), so the render
// must convert them to BT.709 limited range itself and say so in the file, or the cached picture is hue-shifted against the live one.
test('a rendered section keeps its colours: JPEG pictures come back within a few levels as BT.709', () => {
  const dir = makeDir();
  try {
    const colours = [[200, 60, 60], [60, 200, 60], [60, 60, 200], [128, 128, 128], [230, 200, 40]];
    for (const [r, g, b] of colours) {
      const hex = '0x' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
      const jpg = path.join(dir, 'in.jpg');
      execFileSync(render.resolveFfmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=' + hex + ':size=320x180:rate=30', '-frames:v', '1', '-q:v', '1', jpg]);
      const jpeg = fs.readFileSync(jpg);
      const out = path.join(dir, 'out.mp4');
      const args = render.buildRenderArgs({ width: 320, height: 180, fps: 30, outPath: out });
      const run = spawnSync(render.resolveFfmpegPath(), args, { input: Buffer.concat([jpeg, jpeg, jpeg]), encoding: 'buffer' });
      assert.equal(run.status, 0, String(run.stderr));
      const raw = execFileSync(render.resolveFfmpegPath(), ['-hide_banner', '-loglevel', 'error', '-i', out, '-frames:v', '1', '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24', '-f', 'rawvideo', '-']);
      const at = (90 * 320 + 160) * 3;
      const got = [raw[at], raw[at + 1], raw[at + 2]];
      for (let i = 0; i < 3; i += 1) assert.ok(Math.abs(got[i] - [r, g, b][i]) <= 6, 'colour ' + [r, g, b] + ' came back as ' + got);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
