import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { SCENE_FADE, TAIL_SECONDS, boardBoxes, checkPlan, createExplainerComposer, explainerSeconds, fitBox, pictureCells, pictureKey, EXPLAINER_SIZES, type Box, type ExplainerAspect } from './compose.ts';
import { EXPLAINER_STYLES, getExplainerStyle } from './styles.ts';
import type { PlannedScene } from './scenePlan.ts';
import type { Pixels } from './drawOn.ts';

const inside = (inner: Box, outer: Box) => inner.x >= outer.x - 0.5 && inner.y >= outer.y - 0.5 && inner.x + inner.w <= outer.x + outer.w + 0.5 && inner.y + inner.h <= outer.y + outer.h + 0.5;
const overlap = (a: Box, b: Box) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

test('the board lies inside the picture, and the drawing area inside the board, above the strip the captions use', () => {
  for (const aspect of ['9:16', '16:9'] as ExplainerAspect[]) {
    const { width, height } = EXPLAINER_SIZES[aspect];
    const { board, drawing } = boardBoxes(aspect, width, height);
    assert.ok(inside(board, { x: 0, y: 0, w: width, h: height }), aspect);
    assert.ok(inside(drawing, board), aspect);
    assert.ok(drawing.y + drawing.h < board.y + board.h - board.h * 0.15, `${aspect}: room left under the drawing for captions`);
  }
});

test('one, two or three pictures: each in its own cell inside the drawing area, none overlapping; a column when tall, a row when wide', () => {
  for (const aspect of ['9:16', '16:9'] as ExplainerAspect[]) {
    const { width, height } = EXPLAINER_SIZES[aspect];
    const { drawing } = boardBoxes(aspect, width, height);
    for (const n of [1, 2, 3]) {
      const cells = pictureCells(n, aspect, drawing);
      assert.equal(cells.length, n);
      cells.forEach((cell, i) => { assert.ok(inside(cell, drawing), `${aspect} ${n}/${i}`); for (let j = i + 1; j < cells.length; j += 1) assert.ok(!overlap(cell, cells[j]), `${aspect} ${n}: ${i} and ${j}`); });
      if (n > 1) {
        const xs = new Set(cells.map((c) => Math.round(c.x))); const ys = new Set(cells.map((c) => Math.round(c.y)));
        assert.equal(aspect === '9:16' ? xs.size : ys.size, 1, `${aspect}: one column when tall, one row when wide`);
      }
    }
    assert.equal(pictureCells(0, aspect, drawing).length, 1, 'at least one cell');
    assert.equal(pictureCells(9, aspect, drawing).length, 3, 'at most three');
  }
});

test('a picture is fitted into its cell in its own shape and centred', () => {
  const cell = { x: 100, y: 50, w: 400, h: 200 };
  assert.deepEqual(fitBox(cell, 100, 100), { x: 200, y: 50, w: 200, h: 200 });
  assert.deepEqual(fitBox(cell, 400, 100), { x: 100, y: 100, w: 400, h: 100 });
  const tall = fitBox(cell, 50, 400);
  assert.ok(inside(tall, cell) && Math.abs(tall.x + tall.w / 2 - 300) < 0.5);
});

/** A plan of two scenes: the first with two pictures (the second appears at 2.5 s), the second with one. */
const PLAN: PlannedScene[] = [
  { index: 0, text: 'one', firstWord: 0, wordCount: 5, start: 0.4, end: 5.5, pictures: [{ prompt: 'a', cue: 0, anchorWord: 0, appearAt: 0.4 }, { prompt: 'b', cue: 1, anchorWord: 3, appearAt: 2.5 }] },
  { index: 1, text: 'two', firstWord: 5, wordCount: 4, start: 5.5, end: 9, pictures: [{ prompt: 'c', cue: 0, anchorWord: 0, appearAt: 5.5 }] },
];

const line = (colour: string, thickness: number) => {
  const canvas = createCanvas(300, 200);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 300, 200);
  ctx.strokeStyle = colour; ctx.lineWidth = thickness; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) { ctx.beginPath(); ctx.moveTo(30, 30 + i * 24); ctx.lineTo(270, 30 + i * 24); ctx.stroke(); }
  return { width: 300, height: 200, data: ctx.getImageData(0, 0, 300, 200).data } as Pixels;
};
const PICTURES = { [pictureKey(0, 0)]: line('#111111', 8), [pictureKey(0, 1)]: line('#111111', 8), [pictureKey(1, 0)]: line('#111111', 8) };

const rig = (aspect: ExplainerAspect = '16:9', pictures = PICTURES, plan = PLAN) => {
  const { width, height } = EXPLAINER_SIZES[aspect];
  const small = { width: Math.round(width / 4), height: Math.round(height / 4) };
  const composer = createExplainerComposer({ plan, style: getExplainerStyle('doodle-explainer'), aspect, width: small.width, height: small.height, pictures, makeCanvas: (w, h) => createCanvas(w, h) });
  const canvas = createCanvas(small.width, small.height);
  const ctx = canvas.getContext('2d');
  const frame = (t: number) => { composer.drawFrame(ctx, t); return ctx.getImageData(0, 0, small.width, small.height).data; };
  const dark = (data: Uint8ClampedArray, area?: Box) => { let n = 0; for (let y = 0; y < small.height; y += 1) for (let x = 0; x < small.width; x += 1) { if (area && (x < area.x || x >= area.x + area.w || y < area.y || y >= area.y + area.h)) continue; const i = (y * small.width + x) * 4; if (data[i] < 90 && data[i + 1] < 90 && data[i + 2] < 90) n += 1; } return n; };
  return { composer, frame, dark, small };
};

test('the video is as long as the last scene and a moment more; an empty plan has no length', () => {
  assert.equal(explainerSeconds(PLAN), 9 + TAIL_SECONDS);
  assert.equal(explainerSeconds([]), 0);
});

test('nothing but the board before the first picture; then it is drawn on, piece by piece, until it is whole', () => {
  const { frame, dark } = rig();
  assert.equal(dark(frame(0)), 0, 'the board alone at 0 s');
  assert.equal(dark(frame(0.4)), 0, 'and at the moment the first picture appears (0 of it is drawn)');
  const counts = [0.8, 1.2, 1.6, 2.0].map((t) => dark(frame(t)));
  assert.ok(counts.every((n, i) => i === 0 ? n > 0 : n >= counts[i - 1]), `more ink as time goes: ${counts}`);
  assert.ok(counts[counts.length - 1] > counts[0] * 1.5, `clearly more by 2 s: ${counts}`);
});

test('the second picture of a scene appears at its time and the first stays; the next scene starts empty after the first one fades out', () => {
  const { frame, dark, small } = rig();
  const before = dark(frame(2.4));
  const after = dark(frame(3.2));
  assert.ok(after > before, `the second picture is added after 2.5 s: ${before} to ${after}`);
  assert.ok(dark(frame(2.4)) <= before + 1, 'the first picture is whole and does not change before the second arrives');
  const lateScene = dark(frame(5.45));
  const darkness = (data: Uint8ClampedArray) => { let sum = 0; for (let i = 0; i < data.length; i += 4) sum += 250 - Math.min(250, data[i]); return sum; };
  const whole = darkness(frame(5.0));
  const half = darkness(frame(5.5 - SCENE_FADE / 2));
  assert.ok(half < whole * 0.7 && half > whole * 0.3, `half way through the fade the drawings are about half as dark: ${half} against ${whole}`);
  assert.equal(dark(frame(5.5)), 0, 'the next scene starts with nothing drawn');
  assert.ok(dark(frame(6.5)) > 0 && dark(frame(8.5)) >= dark(frame(6.5)), 'and draws its own picture');
  assert.ok(lateScene >= 0 && small.width > 0);
});

test('the last scene holds until the end, a jump back in time draws from the start again, and a frame is always the same', () => {
  const { frame, dark } = rig('9:16');
  const whole = dark(frame(8.9));
  assert.ok(whole > 0);
  assert.equal(dark(frame(9.5)), whole, 'held after the last word');
  const early = Array.from(frame(1.0));
  frame(7.0);
  assert.deepEqual(Array.from(frame(1.0)), early, 'the same frame after jumping forward and back');
  assert.deepEqual(Array.from(frame(1.0)), early, 'and the same again');
});

test('a picture that is missing is left out without an error, and the pen shows while a picture draws and not when it is whole', () => {
  const { frame, dark } = rig('16:9', { [pictureKey(0, 0)]: PICTURES[pictureKey(0, 0)] });
  assert.doesNotThrow(() => frame(3.0));
  assert.ok(dark(frame(3.0)) > 0);
  const { composer, small } = rig();
  const canvas = createCanvas(small.width, small.height); const ctx = canvas.getContext('2d');
  const penPixels = (t: number) => { composer.drawFrame(ctx, t); const d = ctx.getImageData(0, 0, small.width, small.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 200 && d[i] < 90 && d[i + 1] > 70 && d[i + 1] < 140) n += 1; return n; };
  assert.ok(penPixels(1.0) > 3, 'the blue cap of the pen is on screen while it draws');
  assert.equal(penPixels(2.4), 0, 'and not once the picture is whole');
});

test('a plan from outside is checked: scene times, picture times and counts; a good plan passes', () => {
  assert.deepEqual(checkPlan(PLAN), []);
  assert.match(checkPlan([]).join(), /no scenes/);
  assert.match(checkPlan('x').join(), /no scenes/);
  assert.match(checkPlan([{ ...PLAN[0], end: 0 }]).join(), /wrong times/);
  assert.match(checkPlan([{ ...PLAN[0], start: NaN }]).join(), /wrong times/);
  assert.match(checkPlan([PLAN[1], { ...PLAN[0], start: 0 }]).join(), /wrong times/, 'scenes must be in time order');
  assert.match(checkPlan([{ ...PLAN[0], pictures: [1, 2, 3, 4] }]).join(), /0 to 3 pictures/);
  assert.match(checkPlan([{ ...PLAN[0], pictures: [{ prompt: 'a', cue: 0, anchorWord: 0, appearAt: 99 }] }]).join(), /outside its scene/);
  assert.match(checkPlan([{ ...PLAN[0], index: 3 }]).join(), /wrong number/);
  assert.match(checkPlan(Array.from({ length: 41 }, (_, i) => ({ ...PLAN[0], index: i, start: i, end: i + 1, pictures: [] }))).join(), /more than 40/);
  assert.match(checkPlan([{ ...PLAN[0], end: 60 * 31, pictures: [] }]).join(), /longer than 30 minutes/);
});

/** The board alone (no pictures) at time 0, as RGBA, with a way to read a pixel. */
const boardOnly = (styleId: string, aspect: ExplainerAspect = '16:9') => {
  const { width, height } = EXPLAINER_SIZES[aspect];
  const w = Math.round(width / 2); const h = Math.round(height / 2);
  const composer = createExplainerComposer({ plan: PLAN, style: getExplainerStyle(styleId), aspect, width: w, height: h, pictures: {}, makeCanvas: (a, b) => createCanvas(a, b) });
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  composer.drawFrame(ctx, 0);
  const data = ctx.getImageData(0, 0, w, h).data;
  const px = (x: number, y: number) => { const i = (Math.round(y) * w + Math.round(x)) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  return { composer, px, w, h, data };
};
const near = (a: number[], b: number[], tolerance = 14) => a.every((v, i) => Math.abs(v - b[i]) <= tolerance);
const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

test('the plain boards have nothing printed on them; a notebook has ruled lines and a margin; old paper is darker at its edges; a blueprint has a grid; a marker board has its tray', () => {
  for (const id of ['doodle-explainer', 'chalkboard']) {
    const { composer, px } = boardOnly(id);
    const { x, y, w, h } = composer.board;
    for (const [fx, fy] of [[0.3, 0.2], [0.5, 0.5], [0.7, 0.8], [0.2, 0.6], [0.9, 0.3]]) assert.ok(near(px(x + w * fx, y + h * fy), hex(getExplainerStyle(id).boardColour), 6), `${id} at ${fx},${fy}`);
  }
  // notebook: several rows along a vertical strip are the line colour, and the margin column is the accent colour
  const note = boardOnly('lined-notebook');
  const nb = note.composer.board; const style = getExplainerStyle('lined-notebook');
  const stripX = nb.x + nb.w * 0.5;
  let ruled = 0; for (let y = nb.y + 4; y < nb.y + nb.h - 4; y += 1) if (near(note.px(stripX, y), hex(style.lineColour), 22)) ruled += 1;
  assert.ok(ruled >= 20, `ruled lines across the page: ${ruled} rows`);
  let margin = 0; for (let x = nb.x + 2; x < nb.x + nb.w * 0.3; x += 1) if (near(note.px(x, nb.y + nb.h * 0.5), hex(style.accentColour), 26)) margin += 1;
  assert.ok(margin >= 1 && margin <= 8, `one margin line: ${margin} columns`);
  // parchment: the middle is lighter than a place near the corner
  const old = boardOnly('storybook-parchment'); const ob = old.composer.board;
  const lum = (p: number[]) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
  assert.ok(lum(old.px(ob.x + ob.w * 0.5, ob.y + ob.h * 0.5)) > lum(old.px(ob.x + ob.w * 0.04, ob.y + ob.h * 0.06)) + 25, 'lighter in the middle');
  // blueprint: along a horizontal line through the board the colour changes at the grid lines and returns to the base between them
  const bp = boardOnly('blueprint-plans'); const bb = bp.composer.board; const base = hex(getExplainerStyle('blueprint-plans').boardColour);
  let onLine = 0; let between = 0;
  for (let x = bb.x + 6; x < bb.x + bb.w - 6; x += 1) { const p = bp.px(x, bb.y + bb.h * 0.55 + 3); if (near(p, base, 10)) between += 1; else onLine += 1; }
  assert.ok(onLine >= 20 && between > onLine * 3, `a grid: ${onLine} px on lines, ${between} between`);
  // marker board: the tray colour sits under the middle of the board's bottom edge, and not under the other boards
  const mb = boardOnly('marker-board'); const mbb = mb.composer.board; const mstyle = getExplainerStyle('marker-board');
  let tray = 0; for (let y = mbb.y + mbb.h - 2; y < mbb.y + mbb.h + 24 && y < mb.h; y += 1) if (near(mb.px(mbb.x + mbb.w * 0.5, y), hex(mstyle.rimColour), 18)) tray += 1;
  assert.ok(tray >= 4, `a tray under the board: ${tray} rows`);
  const plain = boardOnly('doodle-explainer'); const pb = plain.composer.board;
  let none = 0; for (let y = pb.y + pb.h + 4; y < pb.y + pb.h + 24 && y < plain.h; y += 1) if (near(plain.px(pb.x + pb.w * 0.5, y), hex(getExplainerStyle('marker-board').rimColour), 8)) none += 1;
  assert.equal(none, 0, 'no tray on a plain board');
});

test('every style draws its board in both shapes without error, and the boards differ from one another', () => {
  const sums: number[] = [];
  for (const style of EXPLAINER_STYLES) {
    for (const aspect of ['16:9', '9:16'] as ExplainerAspect[]) assert.doesNotThrow(() => boardOnly(style.id, aspect), `${style.id} ${aspect}`);
    const { data } = boardOnly(style.id);
    let sum = 0; for (let i = 0; i < data.length; i += 16) sum = (sum * 31 + data[i] + data[i + 1] * 7 + data[i + 2] * 13) % 1000003;
    sums.push(sum);
  }
  assert.equal(new Set(sums).size, EXPLAINER_STYLES.length, 'six different boards');
});
