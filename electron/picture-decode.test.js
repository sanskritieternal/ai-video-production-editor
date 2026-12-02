// A picture must be decoded before it is drawn: the canvas module sets an image's size at once but its pixels later, so a picture drawn straight after its
// source is set is drawn blank (found 2026-12-02 when an explainer picture mapped to no ink). decodeImage waits for the load, refuses a file that is not a
// picture without waiting, and the promo export now shows its picture in the very first frame.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { createCanvas } = require('@napi-rs/canvas');
const { decodeImage } = require('./picture-decode');
const { renderPromo } = require('./promo-render');
const { resolveFfmpegPath } = require('./studio-render');

const errors = { structure: (reason) => new Error(`structure: ${reason}`), unreadable: () => new Error('unreadable') };
const png = () => {
  const canvas = createCanvas(320, 200);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 320, 200);
  ctx.fillStyle = '#C0392B'; ctx.fillRect(60, 40, 200, 120);
  return new Uint8Array(canvas.toBuffer('image/png'));
};
const redPixels = (image) => {
  const canvas = createCanvas(320, 200);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const d = ctx.getImageData(0, 0, 320, 200).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 90 && d[i + 2] < 90) n += 1;
  return n;
};

test('a decoded image draws its picture the moment it is returned, every time', async () => {
  for (let k = 0; k < 3; k += 1) assert.equal(redPixels(await decodeImage(png(), errors)), 200 * 120, `try ${k}`);
});

test('a file that is not a picture is refused at once, not waited for; one that is cut short is named', async () => {
  const t0 = Date.now();
  await assert.rejects(decodeImage(new Uint8Array([1, 2, 3, 4]), errors), /structure: |unreadable/);
  assert.ok(Date.now() - t0 < 1000, `refused in ${Date.now() - t0} ms`);
  const whole = png();
  await assert.rejects(decodeImage(whole.slice(0, whole.length - 30), errors), /structure: it is cut short/);
});

test('the promo export has its picture in the very first frame, not only after the decoder has caught up', { timeout: 120000 }, async () => {
  const FFMPEG = resolveFfmpegPath();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'picture-decode-test-'));
  try {
    const template = {
      id: 't', name: 'T', category: 'ecommerce', aspect: '9:16', durationSec: 2, background: '#102030', fields: [{ id: 'photo', kind: 'image', label: 'P' }],
      scenes: [{ start: 0, end: 2, layers: [{ kind: 'image', x: 0, y: 0, w: 100, h: 50, src: '{{photo}}', fit: 'cover' }] }],
    };
    const out = path.join(dir, 'p.mp4');
    await renderPromo({ template, values: {}, images: { photo: png() }, outPath: out, fps: 5 });
    const raw = spawnSync(FFMPEG, ['-v', 'error', '-i', out, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 20 * 1024 * 1024 }).stdout;
    const i = (400 * 1080 + 540) * 3;
    assert.ok(raw[i] > 150 && raw[i + 1] < 90 && raw[i + 2] < 90, `the first frame shows the picture: ${[raw[i], raw[i + 1], raw[i + 2]]}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
