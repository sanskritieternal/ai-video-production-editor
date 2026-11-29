import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createCanvas } from '@napi-rs/canvas';
import { drawReelFrame } from './drawReelFrame.ts';
import { DATA_LOOKS } from './dataLooks.ts';
import { spanOf, unitOf } from './sceneKit.ts';
import { DEFAULT_CAPTION_STYLE } from '../reelExport.ts';
import { ownScriptToLines, planLines } from '../linePlanner.ts';
import { REEL_FORMATS, type ReelLookId } from '../reelTypes.ts';
import { getCaptionStyle } from '../../captionStyles/captionStyles.ts';

const lines = planLines(ownScriptToLines('Weeks feel too busy. Acme Planner fits on one page. Visit acme dot example today.', 6), { totalSeconds: 10 });

const draw = (look: ReelLookId, width: number, height: number, t: number, brand?: string, set = lines) => {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  drawReelFrame(ctx as unknown as CanvasRenderingContext2D, { width, height, look, lines: set, t, rtl: false, brand });
  return { data: ctx.getImageData(0, 0, width, height).data, hash: createHash('sha1').update(canvas.toBuffer('image/png')).digest('hex') };
};

test('13 looks in all: the two first ones and eleven data looks, each with its own id, name and caption look', () => {
  assert.equal(DATA_LOOKS.length, 11);
  assert.equal(new Set(DATA_LOOKS.map((l) => l.id)).size, 11);
  assert.equal(new Set(DATA_LOOKS.map((l) => l.name)).size, 11);
  for (const look of DATA_LOOKS) {
    assert.ok(getCaptionStyle(DEFAULT_CAPTION_STYLE[look.id]), `${look.id} has a caption look`);
    assert.match(look.bg.kind === 'grid' ? look.bg.a : (look.bg as { a: string }).a, /^#[0-9a-f]{6}$/i);
  }
  assert.equal(Object.keys(DEFAULT_CAPTION_STYLE).length, 13);
});

test('every data look draws a stable frame that differs from the others and has its text on it', () => {
  const t = lines[1].start + 0.7;
  const hashes = new Set<string>();
  for (const look of DATA_LOOKS) {
    const a = draw(look.id, 270, 480, t);
    assert.equal(a.hash, draw(look.id, 270, 480, t).hash, `${look.id} is stable`);
    hashes.add(a.hash);
    const empty = draw(look.id, 270, 480, 0.0, undefined, []);
    assert.notEqual(a.hash, empty.hash, `${look.id} draws words`);
    const corner = [empty.data[0], empty.data[1], empty.data[2]];
    let different = 0;
    for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - corner[0]) + Math.abs(a.data[i + 1] - corner[1]) + Math.abs(a.data[i + 2] - corner[2]) > 60) different += 1;
    assert.ok(different > 200, `${look.id} has visible text (${different} pixels)`);
  }
  assert.equal(hashes.size, 11, 'all eleven frames differ');
});

test('the brand colour is the background of Brand colour and the highlight of the others', () => {
  const t = lines[1].start + 0.7;
  const a = draw('brand-bar', 135, 240, 0, '#ff0000');
  assert.deepEqual([a.data[0], a.data[1], a.data[2]], [255, 0, 0]);
  assert.notEqual(draw('midnight', 270, 480, t, '#00ff88').hash, draw('midnight', 270, 480, t).hash);
  assert.equal(draw('midnight', 270, 480, t, 'not-a-colour').hash, draw('midnight', 270, 480, t).hash, 'a bad colour is ignored');
});

test('formats: 9:16, 1:1 and 16:9 have the sizes the export uses, and every look draws in each', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(REEL_FORMATS).map(([k, v]) => [k, [v.width, v.height]])), { '9:16': [1080, 1920], '1:1': [1080, 1080], '16:9': [1920, 1080] });
  assert.equal(unitOf(1080, 1920), 1080);
  assert.equal(unitOf(1920, 1080), 607.5);
  assert.equal(spanOf(1080, 1920), 1080);
  assert.equal(spanOf(1920, 1080), 972);
  const ids: ReelLookId[] = ['paper-notes', 'bold-type', ...DATA_LOOKS.map((l) => l.id)];
  const t = lines[1].start + 0.7;
  for (const look of ids) {
    for (const [w, h] of [[160, 90], [108, 108]] as const) {
      const f = draw(look, w, h, t);
      assert.ok(f.data.length === w * h * 4 && f.hash.length === 40, `${look} ${w}x${h}`);
    }
  }
});

test('text keeps to the middle column on a wide frame: nothing is drawn in the outer fifth', () => {
  const W = 480; const H = 270;
  const { data } = draw('midnight', W, H, lines[1].start + 1.0);
  const bg = [data[0], data[1], data[2]];
  let outside = 0;
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    if (x > W * 0.2 && x < W * 0.8) continue;
    const i = (y * W + x) * 4;
    if (Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) > 90) outside += 1;
  }
  assert.ok(outside < 40, `outer pixels with text: ${outside}`);
});
