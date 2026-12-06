import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createCanvas } from '@napi-rs/canvas';
import { drawReelFrame } from './drawReelFrame.ts';
import { currentLine, layoutWords, wordStarts, isKey, revealShift, DEFAULT_FONTS, type Placed } from './sceneKit.ts';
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
  ctx.font = `40px ${DEFAULT_FONTS.body}`;
  const words = ['alpha', 'beta', 'gamma', 'delta', 'epsilon'];
  const ltr = layoutWords(ctx, words, 200, 135, 0, 50, false, 10);
  assert.ok(ltr.placed.every((p) => p.x >= 135 - 100 - 1 && p.x + p.width <= 135 + 100 + 1), 'inside the width');
  assert.ok(new Set(ltr.placed.map((p) => p.row)).size >= 2, 'wrapped');
  const rtl = layoutWords(ctx, words, 400, 135, 0, 50, true, 10);
  const first = rtl.placed.find((p) => p.index === 0)!;
  const second = rtl.placed.find((p) => p.index === 1)!;
  assert.ok(first.x > second.x, 'first word is to the right of the second');
});

// ---- A line fills word by word and stays centred (APP-167, "Big words centring while a line fills") --------------------------------------

/** The rows of bright text in a frame: the first and last bright pixel of each run of rows, as { top, bottom, left, right }. */
const textBands = (data: Uint8ClampedArray) => {
  const bands: Array<{ top: number; bottom: number; left: number; right: number }> = [];
  let open: { top: number; bottom: number; left: number; right: number } | null = null;
  for (let y = 0; y < H; y += 1) {
    let left = W; let right = -1;
    for (let x = 0; x < W; x += 1) { const i = (y * W + x) * 4; if (data[i] + data[i + 1] + data[i + 2] > 450) { if (x < left) left = x; if (x > right) right = x; } }
    if (right >= 0) { if (!open) { open = { top: y, bottom: y, left, right }; bands.push(open); } else { open.bottom = y; open.left = Math.min(open.left, left); open.right = Math.max(open.right, right); } }
    else open = null;
  }
  return bands;
};

test('big words: what is on screen stays centred while the line fills in, sideways and up and down', () => {
  const set = lines('Productivity is simpler than most people believe. Drink water before you check your phone.');
  const line = set[0];
  const starts = wordStarts(line);
  assert.ok(starts.length >= 5);
  let checked = 0;
  for (const look of ['bold-type', 'black-gold'] as const) {
    for (let i = 0; i < starts.length; i += 1) {
      // The word has popped in and the slide has settled: 0.35 s after it, as long as the next word has not arrived by then (some are 0.24 s apart).
      const settled = starts[i] + 0.35;
      if (i + 1 < starts.length && starts[i + 1] <= settled) continue;
      const t = settled;
      checked += 1;
      const { data } = frame(look as ReelLookId, set, t);
      const bands = textBands(data).filter((band) => band.bottom - band.top > 6);
      assert.ok(bands.length >= 1, `${look}: text at word ${i + 1}`);
      for (const band of bands) assert.ok(Math.abs(band.left - (W - 1 - band.right)) <= W * 0.05, `${look}, word ${i + 1}: a row is off to one side (${band.left} px from the left edge, ${W - 1 - band.right} from the right)`);
      const middle = (bands[0].top + bands[bands.length - 1].bottom) / 2;
      assert.ok(Math.abs(middle - H * (look === 'bold-type' ? 0.5 : 0.5)) <= H * 0.12, `${look}, word ${i + 1}: the block sits high or low (middle at ${Math.round(middle)} of ${H})`);
    }
  }
  assert.ok(checked >= 4, `enough settled moments were looked at (${checked})`);
});

test('revealShift: nothing before the first word, centred rows while it fills, no shift once every word is there, eased between', () => {
  const placed: Placed[] = [
    { word: 'A', x: 100, y: 0, width: 60, index: 0, row: 0 }, { word: 'B', x: 170, y: 0, width: 60, index: 1, row: 0 },
    { word: 'C', x: 100, y: 50, width: 130, index: 2, row: 1 },
  ];
  const starts = [1, 2, 3];
  const none = revealShift(placed, starts, 0.5, 165, 50, 2);
  assert.equal(none.dx(0), 0); assert.equal(none.dy, 0);
  // Only word A: its row is centred (60 wide, middle at 130, picture middle 165: move 35) and one of two rows shows (down by half a row).
  const first = revealShift(placed, starts, 1.5, 165, 50, 2);
  assert.equal(first.dx(0), 35); assert.equal(first.dy, 25);
  // Both words of row 0: the row spans 100 to 230, middle 165: no move.
  const second = revealShift(placed, starts, 2.5, 165, 50, 2);
  assert.equal(second.dx(0), 0); assert.equal(second.dy, 25);
  // Everything shown: no shift at all.
  const all = revealShift(placed, starts, 4, 165, 50, 2);
  assert.equal(all.dx(0), 0); assert.equal(all.dx(1), 0); assert.equal(all.dy, 0);
  // Eased: halfway between where word B arrives (the row moves from 35 to 0) and where it has settled.
  const mid = revealShift(placed, starts, 2 + 0.07, 165, 50, 2).dx(0);
  assert.ok(mid > 0 && mid < 35, `the row is on its way (${mid})`);
});
