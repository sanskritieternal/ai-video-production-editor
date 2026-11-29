const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { renderStudioVideo, resolveFfmpegPath } = require('./studio-render');

const FFMPEG = resolveFfmpegPath();
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'studio-render-test-'));
const durationOf = (file) => {
  const result = spawnSync(FFMPEG, ['-i', file], { encoding: 'utf8' });
  const match = /Duration: (\d+):(\d+):([\d.]+)/.exec(result.stderr);
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : NaN;
};
const baseArgs = (out, seconds, w, h) => ['-y', '-v', 'error', '-nostdin', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', '10', '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-t', String(seconds), out];

test('renders the frames the caller draws into a playable file of the right length', async () => {
  const dir = tmp();
  const out = path.join(dir, 'a.mp4');
  const progress = [];
  const drawn = [];
  const result = await renderStudioVideo({
    width: 160, height: 288, fps: 10, totalSeconds: 1.5, ffmpegArgs: baseArgs(out, 1.5, 160, 288),
    drawFrame: (ctx, i, t) => { drawn.push([i, t]); ctx.fillStyle = i % 2 ? '#c00' : '#0c0'; ctx.fillRect(0, 0, 160, 288); },
    onProgress: (p) => progress.push(p),
  });
  assert.equal(result.frames, 15);
  assert.equal(drawn.length, 15);
  assert.deepEqual(drawn[3], [3, 0.3]);
  assert.equal(progress[progress.length - 1], 1);
  assert.ok(fs.statSync(out).size > 500);
  assert.ok(Math.abs(durationOf(out) - 1.5) < 0.2);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a cancel stops the render, rejects with AbortError and leaves no half file', async () => {
  const dir = tmp();
  const out = path.join(dir, 'b.mp4');
  const controller = new AbortController();
  await assert.rejects(
    renderStudioVideo({
      width: 160, height: 288, fps: 10, totalSeconds: 30, ffmpegArgs: baseArgs(out, 30, 160, 288), signal: controller.signal,
      drawFrame: (ctx, i) => { ctx.fillStyle = '#123'; ctx.fillRect(0, 0, 160, 288); if (i === 5) controller.abort(); },
    }),
    (error) => error.name === 'AbortError',
  );
  assert.equal(fs.existsSync(out), false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('an ffmpeg failure is reported with its message, and bad input is refused first', async () => {
  const dir = tmp();
  await assert.rejects(
    renderStudioVideo({ width: 64, height: 64, fps: 10, totalSeconds: 0.5, ffmpegArgs: baseArgs(path.join(dir, 'no-such-folder', 'c.mp4'), 0.5, 64, 64), drawFrame: () => {} }),
    /ffmpeg stopped with code/,
  );
  await assert.rejects(renderStudioVideo({ width: 0, height: 64, fps: 10, totalSeconds: 1, ffmpegArgs: [], drawFrame: () => {} }), /needs a size/);
  await assert.rejects(renderStudioVideo({ width: 64, height: 64, fps: 10, totalSeconds: 1, ffmpegArgs: [] }), /drawFrame/);
  fs.rmSync(dir, { recursive: true, force: true });
});
