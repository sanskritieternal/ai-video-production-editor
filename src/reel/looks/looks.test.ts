import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createCanvas } from '@napi-rs/canvas';
import { drawReelFrame } from './drawReelFrame.ts';
import { currentLine, layoutWords, wordStarts, isKey } from './sceneKit.ts';
import { ownScriptToLines, planLines } from '../linePlanner.ts';
import type { ReelLookId, ReelTimedLine } from '../reelTypes.ts';

/**
 * Frame tests. Fonts differ from one computer to the next, so nothing here pins a hash to a stored value:
 * the tests check that a frame is the same every time it is drawn, differs when time or look differs,
 * and has the colours of its look where they belong.
 */

const W = 270;
const H = 480;
const lines = (text: string): ReelTimedLine[] => planLines(ownScriptToLines(text, 6), { totalSeconds: 12 });
const EN = lines('Stop scrolling right now. Productivity is simpler than most people believe. Follow for more tips.');
const UR = lines('سکرولنگ بند کریں۔ یہ ایک آسان طریقہ ہے جو روزانہ ایک گھنٹہ بچاتا ہے۔');

const frame = (look: ReelLookId, set: ReelTimedLine[], t: number, rtl = false) => {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  drawReelFrame(ctx as unknown as CanvasRenderingContext2D, { width: W, height: H, look, lines: set, t, rtl });
  return { data: ctx.getImageData(0, 0, W, H).data, hash: createHash('sha1').update(canvas.toBuffer('image/png')).digest('hex') };
};
const pixel = (data: Uint8ClampedArray, x: number, y: number) => { const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
const countNear = (data: Uint8ClampedArray, [r, g, b]: number[], tolerance = 24) => {
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (Math.abs(data[i] - r) <= tolerance && Math.abs(data[i + 1] - g) <= tolerance && Math.abs(data[i + 2] - b) <= tolerance) n += 1;
  return n;
};

test('a frame is drawn identically every time, in both looks and both directions', () => {
  for (const look of ['paper-notes', 'bold-type'] as const) {
    const t = EN[1].start + 0.6;
    assert.equal(frame(look, EN, t).hash, frame(look, EN, t).hash, look);
    const tu = UR[1].start + 0.6;
    assert.equal(frame(look, UR, tu, true).hash, frame(look, UR, tu, true).hash, `${look} rtl`);
  }
});

test('the two looks differ, and so do two moments of the same look', () => {
  const t = EN[1].start + 0.6;
  assert.notEqual(frame('paper-notes', EN, t).hash, frame('bold-type', EN, t).hash);
  for (const look of ['paper-notes', 'bold-type'] as const) {
    assert.notEqual(frame(look, EN, EN[0].start + 0.5).hash, frame(look, EN, EN[2].start + 0.5).hash, look);
    assert.notEqual(frame(look, EN, EN[1].start + 0.05).hash, frame(look, EN, EN[1].end - 0.05).hash, `${look}: words appear over the line`);
  }
});

test('paper notes: paper colour at the corner, a card in the middle, marker on a key word', () => {
  const { data } = frame('paper-notes', EN, EN[0].end - 0.05);
  assert.deepEqual(pixel(data, 2, 2), [0xf4, 0xec, 0xd8]);
  assert.ok(countNear(data, [0xff, 0xfd, 0xf6], 6) > 2000, 'card');
  assert.ok(countNear(data, [0xff, 0xd5, 0x4a], 10) > 150, 'marker');
});

test('paper notes: the call to action card is tinted and its marker is green', () => {
  const set = EN.map((line, i) => (i === EN.length - 1 ? { ...line, role: 'cta' as const } : line));
  const { data } = frame('paper-notes', set, set[set.length - 1].end - 0.05);
  assert.ok(countNear(data, [0xf1, 0xfb, 0xf4], 6) > 2000, 'tinted card');
  assert.ok(countNear(data, [0x8f, 0xe0, 0xb0], 10) > 100, 'green marker');
});

test('bold type: dark picture, white words, accent on the key and the spoken word', () => {
  const { data } = frame('bold-type', EN, EN[1].end - 0.4);
  const [r, g, b] = pixel(data, 2, 2);
  assert.ok(r < 30 && g < 30 && b < 45, 'dark corner');
  assert.ok(countNear(data, [0xff, 0xff, 0xff], 8) > 20, 'white words');
  assert.ok(countNear(data, [0xff, 0xd5, 0x4a], 10) > 40, 'accent words');
});

test('nothing is drawn but the background before the first line and after the last', () => {
  for (const look of ['paper-notes', 'bold-type'] as const) {
    const before = frame(look, EN, -1);
    const after = frame(look, EN, 99);
    assert.equal(before.hash, after.hash, look);
    assert.equal(countNear(before.data, [0xff, 0xff, 0xff], 8), 0, `${look} draws no text when idle`);
  }
});

test('right-to-left lines draw in both looks without leaving the picture', () => {
  for (const look of ['paper-notes', 'bold-type'] as const) {
    const { data } = frame(look, UR, UR[0].end - 0.05, true);
    let inkOutside = 0;
    const bg = pixel(data, 1, 1);
    for (let y = 0; y < H; y += 1) for (const x of [0, W - 1]) {
      const p = pixel(data, x, y);
      if (Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2]) > 120) inkOutside += 1;
    }
    assert.ok(inkOutside < H * 0.05, `${look}: text touches the edge`);
  }
});

test('currentLine picks the line being said, keeps it a moment, then lets go', () => {
  assert.equal(currentLine(EN, -1), null);
  assert.equal(currentLine(EN, EN[0].start + 0.1)?.line.index, 0);
  assert.equal(currentLine(EN, EN[1].start + 0.1)?.line.index, 1);
  assert.equal(currentLine(EN, EN[EN.length - 1].end + 5), null);
});

test('word starts rise through the line and begin at the line start', () => {
  const starts = wordStarts(EN[1]);
  assert.equal(starts[0], EN[1].start);
  for (let i = 1; i < starts.length; i += 1) assert.ok(starts[i] > starts[i - 1]);
  assert.ok(starts[starts.length - 1] < EN[1].end);
});

test('isKey ignores case and punctuation', () => {
  const line = { ...EN[0], keyWords: ['scrolling'] };
  assert.ok(isKey(line, 'Scrolling,'));
  assert.ok(!isKey(line, 'Stop'));
});

test('layoutWords wraps at the width, centres rows, and puts the first right-to-left word on the right', () => {
  const ctx = createCanvas(W, H).getContext('2d') as unknown as CanvasRenderingContext2D;
  ctx.font = '40px sans-serif';
  const words = ['alpha', 'beta', 'gamma', 'delta', 'epsilon'];
  const ltr = layoutWords(ctx, words, 200, 135, 0, 50, false, 10);
  assert.ok(ltr.placed.every((p) => p.x >= 135 - 100 - 1 && p.x + p.width <= 135 + 100 + 1), 'inside the width');
  assert.ok(new Set(ltr.placed.map((p) => p.row)).size >= 2, 'wrapped');
  const rtl = layoutWords(ctx, words, 400, 135, 0, 50, true, 10);
  const first = rtl.placed.find((p) => p.index === 0)!;
  const second = rtl.placed.find((p) => p.index === 1)!;
  assert.ok(first.x > second.x, 'first word is to the right of the second');
});
