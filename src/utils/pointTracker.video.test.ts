import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { trackPoint, type GrayFrame } from './pointTracker.ts';

// The tracker on real video: ffmpeg draws a textured square moving on a busy background, the frames come back as raw grey pixels,
// and the tracked path is compared with the path that was drawn.
const require = createRequire(import.meta.url);
let ffmpeg: string | null = null;
try { ffmpeg = require('ffmpeg-static') as string; } catch { /* skipped below */ }

test('trackPoint follows a moving square in a real video made by ffmpeg (audit L-17)', { skip: !ffmpeg }, () => {
  const width = 320; const height = 180; const fps = 10; const seconds = 3;
  // The square starts with its centre at (60, 60) and moves 40 px right and 30 px down per second.
  const result = spawnSync(ffmpeg as string, ['-loglevel', 'error', '-f', 'lavfi', '-i', `testsrc2=size=${width}x${height}:rate=${fps}:duration=${seconds}`,
    '-f', 'lavfi', '-i', 'mandelbrot=size=40x40:rate=10', '-filter_complex',
    `[1:v]format=gray,scale=33:33[sq];[0:v]format=gray[bg];[bg][sq]overlay=x='60-16+40*t':y='60-16+30*t':shortest=1,format=gray`,
    '-t', String(seconds), '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 200 * 1024 * 1024 });
  assert.equal(result.status, 0, String(result.stderr));
  const bytes = new Uint8Array(result.stdout);
  const size = width * height;
  const frames: GrayFrame[] = [];
  for (let i = 0; i + size <= bytes.length; i += size) frames.push({ width, height, data: bytes.slice(i, i + size) });
  assert.ok(frames.length >= 25, `${frames.length} frames`);
  const track = trackPoint(frames, { x: 60, y: 60 }, { half: 10, search: 10 });
  assert.ok(track.every((point) => !point.lost), 'the square is never lost');
  const last = track[frames.length - 1];
  const t = (frames.length - 1) / fps;
  const expectedX = 60 + 40 * t; const expectedY = 60 + 30 * t;
  assert.ok(Math.abs(last.x - expectedX) <= 3 && Math.abs(last.y - expectedY) <= 3, `ended at (${last.x}, ${last.y}), drawn at (${expectedX.toFixed(1)}, ${expectedY.toFixed(1)})`);
});
