import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { buildRevealMap, createRevealPainter, drawPen, drawRevealFrame, drawSeconds, findBackground, findInk, groundTolerance, penAt, revealedCount, type Pixels } from './drawOn.ts';

/** A picture drawn on a canvas, as pixels. */
const picture = (width: number, height: number, draw: (ctx: any) => void, ground = '#FFFFFF'): Pixels => {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = ground; ctx.fillRect(0, 0, width, height);
  draw(ctx);
  return { width, height, data: ctx.getImageData(0, 0, width, height).data };
};
const at = (image: Pixels, x: number, y: number) => { const i = (y * image.width + x) * 4; return [image.data[i], image.data[i + 1], image.data[i + 2], image.data[i + 3]]; };

/** A black line from left to right, a blue filled circle to the right of it, and a red square under both. */
const SCENE = () => picture(200, 120, (ctx) => {
  ctx.strokeStyle = '#000000'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(10, 20); ctx.lineTo(90, 20); ctx.stroke();
  ctx.fillStyle = '#1D4ED8'; ctx.beginPath(); ctx.arc(150, 30, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#DC2626'; ctx.fillRect(70, 80, 40, 24);
});

test('the ground is the colour of the border, and ink is whatever is not that colour, in any ground colour', () => {
  assert.deepEqual(findBackground(SCENE()), [255, 255, 255]);
  const cream = picture(100, 60, (ctx) => { ctx.fillStyle = '#222'; ctx.fillRect(30, 20, 40, 10); }, '#F5EFD8');
  assert.deepEqual(findBackground(cream), [245, 239, 216]);
  const { ink, count } = findInk(cream);
  assert.equal(ink[25 * 100 + 50], 1, 'the dark bar is ink');
  assert.equal(ink[5 * 100 + 5], 0, 'the cream is not');
  assert.equal(count, 40 * 10, 'exactly the bar');
  assert.equal(findInk(picture(50, 50, () => {})).count, 0, 'an empty picture has no ink');
  const seeThrough = { width: 4, height: 1, data: new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 100]) };
  assert.deepEqual(Array.from(findInk(seeThrough, { background: [255, 255, 255] }).ink), [0, 1, 0, 0], 'see-through pixels are ground');
});

test('the reveal map holds exactly the ink, each ink pixel once, with the same share of the time, and the ground never', () => {
  const image = SCENE();
  const map = buildRevealMap(image);
  const { count } = findInk(image);
  assert.equal(map.inkPixels, count);
  assert.equal(map.order.length, count);
  assert.equal(new Set(map.order).size, count, 'each pixel once');
  assert.equal(map.pieces, 3, 'the line, the circle and the square');
  assert.equal(map.time[5 * image.width + 5], -1, 'ground has no time');
  for (let k = 0; k < count; k += 1) assert.ok(Math.abs(map.time[map.order[k]] - (k + 1) / count) < 1e-6);
  assert.ok(Math.abs(map.time[map.order[count - 1]] - 1) < 1e-6);
});

test('pieces are drawn in reading order, and a line grows from its start to its end', () => {
  const image = SCENE();
  const map = buildRevealMap(image);
  const timeAt = (x: number, y: number) => map.time[y * image.width + x];
  assert.ok(timeAt(50, 20) < timeAt(150, 30) && timeAt(150, 30) < timeAt(90, 92), 'the line, then the circle (higher, to the right), then the square (lower)');
  const along = [14, 30, 50, 70, 88].map((x) => timeAt(x, 20));
  assert.ok(along.every((t, i) => i === 0 || t > along[i - 1]), `the line grows from its left end: ${along.map((t) => t.toFixed(3))}`);
  const twoCircles = picture(200, 80, (ctx) => { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(150, 40, 20, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(50, 40, 20, 0, 7); ctx.fill(); });
  const m2 = buildRevealMap(twoCircles);
  assert.ok(m2.time[40 * 200 + 50] < m2.time[40 * 200 + 150], 'the circle on the left first');
});

test('at time u exactly u of the ink is shown, never less than before, and a filled shape fills from its start outwards', () => {
  const image = SCENE();
  const map = buildRevealMap(image);
  let before = 0;
  for (let u = 0; u <= 1.0001; u += 0.05) {
    const n = revealedCount(map, u);
    assert.ok(n >= before, `not going back at ${u}`);
    assert.ok(Math.abs(n / map.inkPixels - Math.min(1, u)) < 0.002, `fraction at ${u}: ${n / map.inkPixels}`);
    before = n;
  }
  assert.equal(revealedCount(map, 0), 0);
  assert.equal(revealedCount(map, 1), map.inkPixels);
  assert.equal(revealedCount(map, 7), map.inkPixels, 'past the end is the whole');
  assert.equal(revealedCount(map, -1), 0);
  const disc = picture(100, 100, (ctx) => { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(50, 50, 30, 0, 7); ctx.fill(); });
  const dm = buildRevealMap(disc);
  const top = dm.time[21 * 100 + 50]; const centre = dm.time[50 * 100 + 50]; const bottom = dm.time[79 * 100 + 50];
  assert.ok(top < centre && centre < bottom, 'a filled disc fills from its top outwards');
});

test('the painter shows the ink pixels with their own colours, nothing else, and arrives at the whole picture; many small steps equal one big one; going back starts again', () => {
  const image = SCENE();
  const map = buildRevealMap(image);
  const painter = createRevealPainter(image, map);
  assert.equal(painter.advance(0), 0);
  assert.ok(painter.data.every((v) => v === 0), 'nothing at the start');
  painter.advance(1);
  let wrong = 0; let inkShown = 0;
  for (let p = 0; p < image.width * image.height; p += 1) {
    const i = p * 4;
    if (map.time[p] >= 0) { inkShown += 1; if (painter.data[i + 3] !== 255 || painter.data[i] !== image.data[i] || painter.data[i + 1] !== image.data[i + 1] || painter.data[i + 2] !== image.data[i + 2]) wrong += 1; } else if (painter.data[i + 3] !== 0) wrong += 1;
  }
  assert.equal(wrong, 0);
  assert.equal(inkShown, map.inkPixels);
  const steps = createRevealPainter(image, map);
  for (let k = 0; k <= 60; k += 1) steps.advance(k / 100);
  const jump = createRevealPainter(image, map);
  jump.advance(0.6);
  assert.deepEqual(Array.from(steps.data), Array.from(jump.data), 'steps give the same picture as one jump');
  steps.advance(0.2);
  const fresh = createRevealPainter(image, map); fresh.advance(0.2);
  assert.deepEqual(Array.from(steps.data), Array.from(fresh.data), 'going back clears what came later');
});

test('the pen is at the front of the drawing: on the ink just drawn, moving on from frame to frame, jumping only between pieces', () => {
  const image = SCENE();
  const map = buildRevealMap(image);
  assert.equal(penAt(map, 0), null);
  const line = penAt(map, 0.05)!;
  assert.ok(line.y > 15 && line.y < 26 && line.x < 90, `the pen starts on the line: ${JSON.stringify(line)}`);
  const end = penAt(map, 1)!;
  assert.ok(Number.isFinite(end.x) && Number.isFinite(end.y));
  // follow it over the whole drawing: how far does it move between neighbouring frames (60 frames)?
  let previous = penAt(map, 1 / 60)!; let longJumps = 0; let longest = 0;
  for (let k = 2; k <= 60; k += 1) {
    const p = penAt(map, k / 60)!;
    const d = Math.hypot(p.x - previous.x, p.y - previous.y);
    longest = Math.max(longest, d);
    if (d > 40) longJumps += 1;
    previous = p;
  }
  assert.ok(longJumps <= map.pieces, `only moving to the next piece is a long jump: ${longJumps} of ${map.pieces} pieces, longest ${longest.toFixed(0)}`);
});

test('a picture with no ink gives an empty plan and no pen; a busy picture takes longer than a plain one, and the speed scales it', () => {
  const none = buildRevealMap(picture(40, 40, () => {}));
  assert.equal(none.inkPixels, 0); assert.equal(none.pieces, 0);
  assert.equal(penAt(none, 0.5), null);
  const painter = createRevealPainter(picture(40, 40, () => {}), none);
  assert.equal(painter.advance(1), 0);
  assert.ok(drawSeconds(2000) >= 1.5 && drawSeconds(5_000_000) <= 9);
  assert.ok(drawSeconds(300000) > drawSeconds(30000));
  assert.ok(drawSeconds(100000, 'slow') > drawSeconds(100000, 'normal') && drawSeconds(100000, 'normal') > drawSeconds(100000, 'fast'));
  assert.equal(drawSeconds(1_000_000, 'slow'), 9, 'capped');
});

test('drawing a frame puts the ink in its box, scaled, with the pen on the front; the pen is left out when asked and at the end', () => {
  const image = SCENE();
  const map = buildRevealMap(image);
  const painter = createRevealPainter(image, map);
  const scratch = createCanvas(image.width, image.height);
  const out = createCanvas(400, 240);
  const ctx = out.getContext('2d');
  const frame = (u: number, options = {}) => { ctx.fillStyle = '#F5EFD8'; ctx.fillRect(0, 0, 400, 240); drawRevealFrame(ctx, painter, map, u, { x: 0, y: 0, w: 400, h: 240 }, scratch as any, options); return ctx.getImageData(0, 0, 400, 240).data; };
  const px = (data: Uint8ClampedArray, x: number, y: number) => { const i = (y * 400 + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  const done = frame(1);
  assert.ok(px(done, 100, 40).every((v) => v < 30), 'the black line, scaled up twice');
  assert.deepEqual(px(done, 5, 5), [245, 239, 216], 'the ground shows the paper, not the picture\'s white');
  const blue = px(done, 300, 60);
  assert.ok(blue[2] > 150 && blue[0] < 80, `the circle is blue: ${blue}`);
  const early = frame(0.03);
  assert.deepEqual(px(early, 300, 60), [245, 239, 216], 'the circle is not there yet');
  const withPen = frame(0.4); const withoutPen = frame(0.4, { pen: false });
  let differing = 0; for (let i = 0; i < withPen.length; i += 4) if (Math.abs(withPen[i] - withoutPen[i]) + Math.abs(withPen[i + 1] - withoutPen[i + 1]) > 40) differing += 1;
  assert.ok(differing > 300, `the pen is drawn: ${differing} pixels differ`);
  assert.deepEqual(Array.from(frame(1)), Array.from(frame(1, { pen: false })), 'no pen at the end');
  const pen = createCanvas(300, 200); drawPen(pen.getContext('2d'), 40, 160, { scale: 1 });
  assert.ok(pen.getContext('2d').getImageData(0, 0, 300, 200).data.some((v, i) => i % 4 === 3 && v > 0), 'drawPen draws');
});

test('a real-size picture is mapped in reasonable time', { timeout: 60000 }, () => {
  const big = picture(1024, 1024, (ctx) => {
    ctx.strokeStyle = '#111'; ctx.lineWidth = 6;
    for (let i = 0; i < 40; i += 1) { ctx.beginPath(); ctx.arc(200 + (i % 8) * 90, 200 + Math.floor(i / 8) * 150, 30 + (i % 5) * 6, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#16A34A'; ctx.fillRect(100, 900, 800, 60);
  });
  const t0 = Date.now();
  const map = buildRevealMap(big);
  const painter = createRevealPainter(big, map);
  for (let k = 0; k <= 150; k += 1) painter.advance(k / 150);
  const ms = Date.now() - t0;
  assert.ok(map.inkPixels > 50000, `ink ${map.inkPixels}`);
  assert.ok(ms < 5000, `mapping and 150 frames of painting took ${ms} ms`);
});

// ---- APP-544: a textured, vignetted dark ground (a chalkboard from an image model) --------------------------------------------------

/** A chalkboard: a dark ground that is darker at the corners, with chalk dust (isolated lighter specks), and two chalk strokes. */
const chalkboard = (width = 400, height = 300) => {
  let seed = 12345;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const dx = (x - width / 2) / (width / 2); const dy = (y - height / 2) / (height / 2);
    const vignette = Math.round(11 - 11 * Math.min(1, (dx * dx + dy * dy) / 2.2));
    let level = vignette;
    if (random() < 0.045) level = vignette + 30 + Math.floor(random() * 45); // dust, lighter by 30 to 75
    const i = (y * width + x) * 4; data[i] = level; data[i + 1] = level; data[i + 2] = level; data[i + 3] = 255;
  }
  const stroke = (x0: number, y0: number, x1: number, y1: number, level: number) => {
    for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) { const i = (y * width + x) * 4; data[i] = level; data[i + 1] = level; data[i + 2] = level; }
  };
  stroke(60, 100, 340, 105, 238); // a white chalk line, 280 by 6 pixels
  stroke(100, 200, 104, 260, 150); // a fainter grey one, 5 by 61 pixels
  return { image: { width, height, data } as Pixels, strokePixels: 281 * 6 + 5 * 61 };
};
const marginInk = (map: { width: number; height: number; time: Float32Array }) => {
  const mx = Math.round(map.width * 0.06); const my = Math.round(map.height * 0.06);
  let ink = 0; let total = 0;
  for (let y = 0; y < map.height; y += 1) for (let x = 0; x < map.width; x += 1) if (x < mx || x >= map.width - mx || y < my || y >= map.height - my) { total += 1; if (map.time[y * map.width + x] >= 0) ink += 1; }
  return ink / total;
};

test('APP-544: the ground of a chalkboard is not ink: the margin stays empty and only the chalk strokes are drawn', () => {
  const { image, strokePixels } = chalkboard();
  const tolerance = groundTolerance(image, findBackground(image));
  assert.ok(tolerance > 28 && tolerance <= 100, `the tolerance is raised for the rough ground, ${tolerance}`);
  const map = buildRevealMap(image);
  assert.ok(marginInk(map) < 0.001, `the margin is empty, ${marginInk(map)}`);
  assert.ok(map.pieces <= 10, `${map.pieces} pieces`);
  assert.ok(Math.abs(map.inkPixels - strokePixels) / strokePixels < 0.03, `${map.inkPixels} ink pixels for ${strokePixels} of chalk`);
});

test('APP-544: with the old fixed tolerance the same board speckles (the problem this fixes), and a given tolerance is still used as given', () => {
  const { image } = chalkboard();
  const old = findInk(image, { tolerance: 28 });
  assert.ok(old.count > 2000, `the old tolerance finds ${old.count} ink pixels`);
  const unfiltered = buildRevealMap(image, { tolerance: 28 });
  assert.ok(marginInk(unfiltered) < 0.05, 'the speck cleanup alone already removes most of it');
});

test('a clean ground keeps the default tolerance, so the other styles draw exactly as before', () => {
  assert.equal(groundTolerance(SCENE(), [255, 255, 255]), 28);
  const empty = { width: 0, height: 0, data: new Uint8ClampedArray(0) };
  assert.equal(groundTolerance(empty, [0, 0, 0]), 28);
});

test('specks of a few pixels are not strokes, but a picture of only dots keeps its dots', () => {
  const lineAndSpecks = picture(200, 120, (ctx) => {
    ctx.fillStyle = '#000000'; ctx.fillRect(20, 60, 100, 4);
    for (const [x, y] of [[5, 5], [180, 20], [150, 100], [60, 10]]) ctx.fillRect(x, y, 2, 2);
  });
  assert.equal(buildRevealMap(lineAndSpecks).pieces, 1, 'only the line');
  const dots = picture(100, 60, (ctx) => { ctx.fillStyle = '#000000'; ctx.fillRect(10, 10, 2, 2); ctx.fillRect(50, 30, 2, 2); });
  assert.equal(buildRevealMap(dots).pieces, 2, 'nothing but dots: they are kept');
});
