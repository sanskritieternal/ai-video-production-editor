const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { spawnSync } = require('child_process');
const ffmpegPath = require('ffmpeg-static').replace('app.asar', 'app.asar.unpacked');
const { normalizeFinishRequest, parseProbeText, buildNormalizeArgs, finishNodeVideos, cancelNodeFinish } = require('./nodes-finishing');

test('native finishing accepts only saved local video sources and clamps output settings', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nodes-finish-'));
  const first = path.join(root, 'one.mp4'); const second = path.join(root, 'two.mov');
  fs.writeFileSync(first, 'fixture'); fs.writeFileSync(second, 'fixture');
  const request = normalizeFinishRequest({ projectPath: root, jobId: 'job:unsafe', outputName: '../demo?.mov', sources: [{ id: '1', url: pathToFileURL(first).toString() }, { id: '2', path: second, slotDuration: 8 }], settings: { width: 1079, height: 99999, fps: 120 } });
  assert.equal(request.jobId, 'jobunsafe');
  assert.equal(request.outputName, 'demo-.mp4');
  assert.equal(request.width, 1078);
  assert.equal(request.height, 3840);
  assert.equal(request.fps, 60);
  assert.throws(() => normalizeFinishRequest({ projectPath: root, jobId: 'x', sources: [{ path: first }, { url: 'https://example.com/two.mp4' }] }), /saved into the project/);
});

test('probe parsing and normalization plan preserve audio or add silence explicitly', () => {
  assert.deepEqual(parseProbeText('Duration: 00:00:07.850\n Stream #0:1: Audio: aac'), { hasAudio: true, duration: 7.85 });
  const withAudio = buildNormalizeArgs({ source: { path: 'one.mp4', slotDuration: 8 }, probe: { hasAudio: true, duration: 7.85 }, targetPath: 'out.mp4', width: 1080, height: 1920, fps: 24 });
  assert.equal(withAudio.args.includes('anullsrc=channel_layout=stereo:sample_rate=48000'), false);
  assert.ok(withAudio.args.includes('0:a:0'));
  const silent = buildNormalizeArgs({ source: { path: 'one.mp4', slotDuration: null }, probe: { hasAudio: false, duration: 5 }, targetPath: 'out.mp4', width: 1920, height: 1080, fps: 30 });
  assert.ok(silent.args.includes('anullsrc=channel_layout=stereo:sample_rate=48000'));
  assert.ok(silent.args.includes('1:a:0'));
});

test('native finishing decodes mixed video/audio inputs and cancellation stops remaining work', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nodes-finish-live-'));
  const first = path.join(root, 'audio.mp4'); const second = path.join(root, 'silent.mp4');
  const createAudio = spawnSync(ffmpegPath, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=red:s=320x240:d=1:r=24', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', first]);
  const createSilent = spawnSync(ffmpegPath, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=blue:s=640x360:d=1:r=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', second]);
  assert.equal(createAudio.status, 0); assert.equal(createSilent.status, 0);
  const finished = await finishNodeVideos({ jobId: 'integration', projectPath: root, outputName: 'joined.mp4', sources: [{ path: first }, { path: second }], settings: { width: 640, height: 360, fps: 24 } }, { ffmpegPath });
  assert.equal(finished.ok, true); assert.ok(finished.outputPath && fs.existsSync(finished.outputPath));
  const decode = spawnSync(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-i', finished.outputPath, '-f', 'null', '-']);
  assert.equal(decode.status, 0);
  let cancellationRequested = false;
  const cancelled = await finishNodeVideos({ jobId: 'cancel-integration', projectPath: root, outputName: 'cancelled.mp4', sources: [{ path: first }, { path: second }], settings: { width: 640, height: 360, fps: 24 } }, { ffmpegPath, onProgress: (progress) => { if (!cancellationRequested && progress.stage === 'normalize') { cancellationRequested = true; assert.equal(cancelNodeFinish('cancel-integration').ok, true); } } });
  assert.equal(cancelled.ok, false); assert.equal(cancelled.cancelled, true);
  fs.rmSync(root, { recursive: true, force: true });
});
