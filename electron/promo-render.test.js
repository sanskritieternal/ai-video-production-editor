// APP-156, slice B1: the promo renderer draws through the shared studio render (frames in, MP4 out), so the export is the same picture as the preview.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { renderStudioVideo, resolveFfmpegPath } = require('./studio-render');
const { drawPromoFrame } = require('../src/promo/promoRender.ts');

const FFMPEG = resolveFfmpegPath();
const W = 270;
const H = 480;
const TEMPLATE = {
  id: 't', name: 'T', category: 'ecommerce', aspect: '9:16', durationSec: 2, background: '#102030', fields: [],
  scenes: [{ start: 0, end: 2, layers: [{ kind: 'shape', x: 0, y: 40, w: 100, h: 20, color: '{{brand}}', animation: { type: 'fade', enter: 0.5 } }] }],
};

test('a promo template renders to a playable MP4 whose frames are the preview frames', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-render-test-'));
  try {
    const out = path.join(dir, 'p.mp4');
    const args = ['-y', '-v', 'error', '-nostdin', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', '10', '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-t', '2', out];
    const result = await renderStudioVideo({ width: W, height: H, fps: 10, totalSeconds: 2, ffmpegArgs: args, drawFrame: (ctx, _i, t) => drawPromoFrame(ctx, { template: TEMPLATE, values: { brand: '#FF3366' }, t, width: W, height: H }) });
    assert.equal(result.frames, 20);
    const raw = spawnSync(FFMPEG, ['-v', 'error', '-ss', '1.5', '-i', out, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 10 * 1024 * 1024 }).stdout;
    const at = (x, y) => [raw[(y * W + x) * 3], raw[(y * W + x) * 3 + 1], raw[(y * W + x) * 3 + 2]];
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 12); // h264 shifts colours a little
    assert.ok(near(at(135, 240), [0xFF, 0x33, 0x66]), `the brand stripe in the video: ${at(135, 240)}`);
    assert.ok(near(at(5, 5), [0x10, 0x20, 0x30]), `the background in the video: ${at(5, 5)}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
