// APP-157, slice C2: the draw-on reveal through the shared studio renderer (frames in, real ffmpeg, MP4 out), checked frame by frame on the video that comes
// out: nothing is drawn at the start, more ink is on screen at every later frame, the blue pen is on screen while it draws and gone when the drawing is
// whole, and the last frame holds the whole picture.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { createCanvas } = require('@napi-rs/canvas');
const { renderStudioVideo, resolveFfmpegPath } = require('./studio-render');
const { buildRevealMap, createRevealPainter, drawRevealFrame } = require('../src/explainer/drawOn.ts');

const FFMPEG = resolveFfmpegPath();
const W = 480;
const H = 320;
const FPS = 10;
const SECONDS = 3;
const DRAW_SECONDS = 2.2; // the drawing is whole from 2.2 s on, the pen leaves

const doodle = () => {
  const canvas = createCanvas(400, 300);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 400, 300);
  ctx.strokeStyle = '#111111'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeRect(60, 150, 200, 110);
  ctx.beginPath(); ctx.moveTo(45, 155); ctx.lineTo(160, 60); ctx.lineTo(275, 155); ctx.stroke();
  ctx.beginPath(); ctx.arc(330, 70, 32, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(40, 280); ctx.bezierCurveTo(120, 250, 220, 300, 360, 270); ctx.stroke();
  return { width: 400, height: 300, data: ctx.getImageData(0, 0, 400, 300).data };
};

test('the draw-on video grows frame by frame: empty first, more ink at every step, the pen while it draws, the whole picture at the end', { timeout: 240000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drawon-test-'));
  try {
    const image = doodle();
    const map = buildRevealMap(image);
    const painter = createRevealPainter(image, map);
    const scratch = createCanvas(image.width, image.height);
    const out = path.join(dir, 'drawon.mp4');
    const args = ['-y', '-v', 'error', '-nostdin', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', '-t', String(SECONDS), out];
    const result = await renderStudioVideo({
      width: W, height: H, fps: FPS, totalSeconds: SECONDS, ffmpegArgs: args,
      drawFrame: (ctx, _i, t) => {
        ctx.fillStyle = '#F5EFD8'; ctx.fillRect(0, 0, W, H);
        drawRevealFrame(ctx, painter, map, Math.min(1, t / DRAW_SECONDS), { x: 0, y: 10, w: W, h: Math.round((W * 300) / 400) - 40 + 40 }, scratch, { pen: true });
      },
    });
    assert.equal(result.frames, FPS * SECONDS);

    const frame = (t) => spawnSync(FFMPEG, ['-v', 'error', '-ss', String(t), '-i', out, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 20 * 1024 * 1024 }).stdout;
    const count = (raw, test) => { let n = 0; for (let i = 0; i < raw.length; i += 3) if (test(raw[i], raw[i + 1], raw[i + 2])) n += 1; return n; };
    const dark = (r, g, b) => r < 70 && g < 70 && b < 70;
    const blue = (r, g, b) => b > 170 && r < 90 && g > 70 && g < 140; // the pen's cap, #2563EB
    const times = [0, 0.5, 1.0, 1.5, 2.0, 2.5];
    const inks = times.map((t) => count(frame(t), dark));
    const pens = times.map((t) => count(frame(t), blue));
    assert.equal(inks[0], 0, `nothing is drawn at 0 s: ${inks[0]}`);
    for (let i = 1; i < times.length; i += 1) assert.ok(inks[i] >= inks[i - 1], `ink never goes down: ${inks.join(', ')}`);
    assert.ok(inks[1] > 200, `something is drawn by 0.5 s: ${inks[1]}`);
    assert.ok(inks[3] > inks[1] * 1.5, `more than a third as much again by 1.5 s: ${inks.join(', ')}`);
    assert.ok(inks[5] > inks[4] * 0.95 && inks[4] > inks[3], `by 2.0 s it is nearly whole: ${inks.join(', ')}`);
    assert.ok(pens[1] > 50 && pens[2] > 50 && pens[3] > 50, `the blue pen cap is on screen while it draws: ${pens.join(', ')}`);
    assert.equal(pens[0], 0, 'no pen before it starts');
    assert.equal(pens[5], 0, `no pen when the drawing is whole: ${pens.join(', ')}`);
    // the first and last frames of the whole drawing are the same picture (it holds)
    const a = frame(2.5); const b = frame(2.9);
    let different = 0; for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) different += 1;
    assert.ok(different < 40, `the finished drawing holds still: ${different} pixels differ`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
