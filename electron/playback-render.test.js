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
  assert.ok(args.includes('scale=1280:720:flags=bicubic,format=yuv420p'));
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
