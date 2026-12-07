import test from 'node:test';
import assert from 'node:assert/strict';
import { trackPoint, type GrayFrame } from './pointTracker.ts';

// A frame of fixed texture with a distinctive blob drawn at (bx, by).
const makeFrame = (bx: number, by: number, width = 120, height = 90, withBlob = true): GrayFrame => {
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) data[y * width + x] = 90 + ((x * 7 + y * 13) % 17) * 3; // static texture
  if (withBlob) {
    for (let dy = -6; dy <= 6; dy += 1) for (let dx = -6; dx <= 6; dx += 1) {
      const px = bx + dx; const py = by + dy;
      if (px < 0 || py < 0 || px >= width || py >= height) continue;
      data[py * width + px] = 255 - ((Math.abs(dx) * 31 + Math.abs(dy) * 17) % 140);
    }
  }
  return { width, height, data };
};

test('trackPoint follows a blob moving across the frames within a pixel (audit L-17)', () => {
  const path = [[30, 40], [34, 42], [38, 44], [42, 45], [47, 47], [52, 48], [56, 50], [60, 52]];
  const frames = path.map(([x, y]) => makeFrame(x, y));
  const result = trackPoint(frames, { x: 30, y: 40 }, { half: 8, search: 8 });
  assert.equal(result.length, frames.length);
  result.forEach((point, i) => {
    assert.ok(!point.lost, `frame ${i} not lost`);
    assert.ok(Math.abs(point.x - path[i][0]) <= 1 && Math.abs(point.y - path[i][1]) <= 1, `frame ${i}: tracked (${point.x}, ${point.y}) for (${path[i]})`);
  });
});

test('trackPoint says the track is lost when the thing disappears, and keeps it lost', () => {
  const frames = [makeFrame(40, 40), makeFrame(43, 41), makeFrame(0, 0, 120, 90, false), makeFrame(46, 42)];
  const result = trackPoint(frames, { x: 40, y: 40 }, { half: 8, search: 6, lostAbove: 0.1 });
  assert.equal(result[1].lost, false);
  assert.equal(result[2].lost, true, 'the blob is gone');
  assert.equal(result[3].lost, true, 'a lost track stays lost');
  assert.equal(result[3].x, result[1].x, 'the last good place is kept');
});

test('trackPoint copes with no frames, one frame and a start near the edge', () => {
  assert.deepEqual(trackPoint([], { x: 1, y: 1 }), []);
  assert.equal(trackPoint([makeFrame(5, 5)], { x: 5, y: 5 }).length, 1);
  const edge = trackPoint([makeFrame(3, 3), makeFrame(4, 4)], { x: 3, y: 3 }, { half: 8, search: 4 });
  assert.equal(edge.length, 2);
  assert.ok(edge.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y)));
});
