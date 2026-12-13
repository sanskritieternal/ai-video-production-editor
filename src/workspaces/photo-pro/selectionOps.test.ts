import test from 'node:test';
import assert from 'node:assert/strict';

import {
  TONAL_RANGES, alphaBounds, borderSelectionAlpha, colourRange, combineAlpha, growSelectionAlpha, luminosityRange, magicWand, parseHexColour, shrinkSelectionAlpha, smoothSelectionAlpha,
} from './selectionOps.ts';

/** One character per pixel: r red, s slightly darker red, b blue, . transparent. */
const COLOURS: Record<string, number[]> = { r: [200, 0, 0, 255], s: [180, 0, 0, 255], b: [0, 0, 200, 255], '.': [0, 0, 0, 0] };
const image = (rows: string[]) => ({ width: rows[0].length, height: rows.length, data: new Uint8ClampedArray(rows.join('').split('').flatMap((c) => COLOURS[c])) });
const mask = (rows: string[]) => new Uint8ClampedArray(rows.join('').split('').map((c) => (c === '#' ? 255 : 0)));
const show = (alpha: Uint8ClampedArray, width: number) => Array.from({ length: alpha.length / width }, (_, y) => Array.from(alpha.slice(y * width, (y + 1) * width), (v) => (v >= 128 ? '#' : '.')).join(''));

const picture = image([
  'rrbrr',
  'rsbrr',
  'bbb.r',
]);

test('magic wand: tolerance and contiguity', () => {
  const run = (x: number, y: number, tolerance: number, contiguous = true) => show(magicWand(picture.data, 5, 3, x, y, { tolerance, contiguous }), 5);
  assert.deepEqual(run(0, 0, 0), ['##...', '#....', '.....']);
  assert.deepEqual(run(0, 0, 20), ['##...', '##...', '.....']);
  assert.deepEqual(run(0, 0, 19), ['##...', '#....', '.....']);
  assert.deepEqual(run(0, 0, 20, false), ['##.##', '##.##', '....#']);
  assert.deepEqual(run(3, 2, 10), ['.....', '.....', '...#.'], 'transparent is its own colour');
  assert.deepEqual(run(0, 0, 255), ['#####', '#####', '#####']);
  assert.ok(magicWand(picture.data, 5, 3, -1, 0, { tolerance: 255 }).every((v) => v === 0));
  assert.throws(() => magicWand(picture.data, 4, 3, 0, 0, { tolerance: 0 }), /expected/);
});

test('magic wand does not wrap around the image edge and fills long winding areas', () => {
  const winding = image(['rrrr', 'bbbr', 'rrrr', 'rbbb', 'rrrr']);
  assert.deepEqual(show(magicWand(winding.data, 4, 5, 0, 0, { tolerance: 0 }), 4), ['####', '...#', '####', '#...', '####']);
  const split = image(['br', 'rb']);
  assert.deepEqual(show(magicWand(split.data, 2, 2, 1, 0, { tolerance: 0 }), 2), ['.#', '..']);
});

test('colour range: full near the colour, fading towards the fuzziness, never transparent', () => {
  const out = colourRange(picture.data, 5, 3, [200, 0, 0], 30);
  assert.equal(out[0], 255);
  assert.ok(out[6] > 0 && out[6] < 255, `partial: ${out[6]}`);
  assert.equal(out[2], 0);
  assert.equal(out[13], 0);
  assert.equal(colourRange(picture.data, 5, 3, [200, 0, 0], 40)[6], 255);
  assert.equal(colourRange(picture.data, 5, 3, [0, 0, 0], 255)[13], 0);
  assert.deepEqual(parseHexColour('#C80000'), [200, 0, 0]);
  assert.equal(parseHexColour('red'), null);
});

test('grow and shrink with round corners', () => {
  const dot = mask(['.....', '.....', '..#..', '.....', '.....']);
  assert.deepEqual(show(growSelectionAlpha(dot, 5, 5, 1), 5), ['.....', '.###.', '.###.', '.###.', '.....']);
  assert.deepEqual(show(growSelectionAlpha(dot, 5, 5, 2), 5), ['.###.', '#####', '#####', '#####', '.###.']);
  const block = mask(['.......', '.#####.', '.#####.', '.#####.', '.#####.', '.#####.', '.......']);
  assert.deepEqual(show(shrinkSelectionAlpha(block, 7, 7, 1), 7), ['.......', '.......', '..###..', '..###..', '..###..', '.......', '.......']);
  assert.ok(shrinkSelectionAlpha(block, 7, 7, 3).every((v) => v === 0));
  assert.deepEqual(show(shrinkSelectionAlpha(mask(['##.', '##.', '##.']), 3, 3, 1), 3), ['#..', '#..', '#..'], 'the image edge is not outside');
  assert.ok(shrinkSelectionAlpha(new Uint8ClampedArray(9).fill(255), 3, 3, 2).every((v) => v === 255));
  assert.ok(growSelectionAlpha(new Uint8ClampedArray(9), 3, 3, 2).every((v) => v === 0));
});

test('grow matches a brute force distance on a scattered mask', () => {
  const w = 17; const h = 11;
  const source = new Uint8ClampedArray(w * h);
  for (const p of [3, 40, 95, 96, 150, 186]) source[p] = 255;
  for (const radius of [1, 3, 6]) {
    const out = growSelectionAlpha(source, w, h, radius);
    for (let p = 0; p < w * h; p += 1) {
      const near = [3, 40, 95, 96, 150, 186].some((q) => Math.hypot((p % w) - (q % w), Math.floor(p / w) - Math.floor(q / w)) ** 2 <= (radius + 0.5) ** 2);
      assert.equal(out[p] === 255, near, `radius ${radius} pixel ${p}`);
    }
  }
});

test('border: a ring centred on the edge', () => {
  const block = mask(['.......', '.#####.', '.#####.', '.#####.', '.#####.', '.#####.', '.......']);
  assert.deepEqual(show(borderSelectionAlpha(block, 7, 7, 2), 7), ['#######', '#######', '##...##', '##...##', '##...##', '#######', '#######']);
  assert.deepEqual(show(borderSelectionAlpha(block, 7, 7, 1), 7), ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#######']);
  assert.ok(borderSelectionAlpha(new Uint8ClampedArray(9), 3, 3, 3).every((v) => v === 0));
});

test('smooth removes specks and closes pinholes', () => {
  const w = 9; const h = 9;
  const m = new Uint8ClampedArray(w * h);
  for (let y = 2; y <= 6; y += 1) for (let x = 2; x <= 6; x += 1) m[y * w + x] = 255;
  m[4 * w + 4] = 0;
  m[0] = 255;
  const out = smoothSelectionAlpha(m, w, h, 1);
  assert.equal(out[4 * w + 4], 255, 'hole closed');
  assert.equal(out[0], 0, 'speck gone');
  assert.equal(out[4 * w + 2], 255, 'body kept');
});

test('luminosity range: shadows, highlights, custom and softness', () => {
  const px = (v: number, a = 255) => [v, v, v, a];
  const data = new Uint8ClampedArray([...px(10), ...px(128), ...px(240), ...px(10, 0), ...px(100)]);
  const sel = (low: number, high: number, soft = 0) => [...luminosityRange(data, 5, 1, low, high, soft)];
  assert.deepEqual(sel(...TONAL_RANGES.shadows), [255, 0, 0, 0, 0]);
  assert.deepEqual(sel(...TONAL_RANGES.midtones), [0, 255, 0, 0, 255]);
  assert.deepEqual(sel(...TONAL_RANGES.highlights), [0, 0, 255, 0, 0]);
  assert.deepEqual(sel(200, 100), [0, 255, 0, 0, 255], 'reversed bounds are sorted');
  const soft = sel(130, 255, 60);
  assert.ok(soft[1] > 0 && soft[1] < 255, `soft edge: ${soft[1]}`);
  assert.equal(soft[0], 0);
  assert.equal(luminosityRange(new Uint8ClampedArray(px(50, 100)), 1, 1, 0, 255)[0], 100);
});

test('combine modes and bounds', () => {
  const a = new Uint8ClampedArray([255, 255, 0, 0]);
  const b = new Uint8ClampedArray([255, 0, 255, 0]);
  assert.deepEqual([...combineAlpha(a, b, 'add')], [255, 255, 255, 0]);
  assert.deepEqual([...combineAlpha(a, b, 'subtract')], [0, 255, 0, 0]);
  assert.deepEqual([...combineAlpha(a, b, 'intersect')], [255, 0, 0, 0]);
  assert.equal(combineAlpha(a, b, 'new'), b);
  assert.equal(combineAlpha(null, b, 'add'), b);
  assert.deepEqual(alphaBounds(mask(['....', '..#.', '.#..']), 4, 3), { x: 1, y: 1, width: 2, height: 2 });
  assert.equal(alphaBounds(new Uint8ClampedArray(4), 2, 2), null);
});
