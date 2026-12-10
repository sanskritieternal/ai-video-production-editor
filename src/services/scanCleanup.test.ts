import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { removeSpecks, type PagePixels, flattenPaper, removeRules } from './scanCleanup.ts';

const blank = (width: number, height: number): PagePixels => ({ data: new Uint8ClampedArray(width * height * 4).fill(255), width, height });
const fill = (page: PagePixels, x: number, y: number, w: number, h: number) => {
  for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) { const at = (j * page.width + i) * 4; page.data[at] = 0; page.data[at + 1] = 0; page.data[at + 2] = 0; }
};
const dark = (page: PagePixels, x: number, y: number) => page.data[(y * page.width + x) * 4] < 128;

/** Letter-sized blocks, a full stop and a dot close above a stroke. */
const textPage = () => {
  const page = blank(400, 400);
  for (let row = 0; row < 5; row += 1) for (let i = 0; i < 12; i += 1) fill(page, 20 + i * 28, 40 + row * 60, 6, 20);
  fill(page, 370, 56, 4, 4); // a full stop, on its own: larger than a speck
  fill(page, 22, 36, 2, 2); // a dot just above a stroke: smaller, but next to ink
  return page;
};
const speckle = (page: PagePixels, count: number) => {
  for (let i = 0; i < count; i += 1) fill(page, 10 + (i % 19) * 20, 350 + Math.floor(i / 19) * 12, 2, 2);
};

test('specks on a speckled page are painted out; letters, full stops and dots beside a letter stay', () => {
  const page = textPage();
  speckle(page, 60);
  assert.equal(removeSpecks(page), 57 + 3);
  assert.ok(!dark(page, 10, 350) && !dark(page, 30, 362));
  assert.ok(dark(page, 22, 45) && dark(page, 371, 57) && dark(page, 22, 36));
});

test('a page with only a few small marks is left exactly as it is', () => {
  const page = textPage();
  speckle(page, 5);
  const before = Buffer.from(page.data).toString('base64');
  assert.equal(removeSpecks(page), 0);
  assert.equal(Buffer.from(page.data).toString('base64'), before);
});

test('an empty page and a grey page are no trouble', () => {
  assert.equal(removeSpecks(blank(50, 50)), 0);
  const grey = blank(50, 50);
  grey.data.fill(180);
  assert.equal(removeSpecks(grey), 0);
});

// ---- the OCR worker's side of two columns ------------------------------------------------------------------------------------------

const require = createRequire(import.meta.url);
const { linesOf } = require('../../electron/local-ocr-worker.js') as { linesOf: (data: unknown) => Array<{ text: string; x0: number; x1: number; y0: number; y1: number; confidence: number }> };

test('an OCR line that runs across a wide gap comes as two pieces of the same height; ordinary spaces keep a line whole', () => {
  const word = (text: string, x0: number, x1: number, confidence = 90) => ({ text, confidence, bbox: { x0, x1, y0: 12, y1: 38 } });
  const line = (words: ReturnType<typeof word>[]) => ({ text: words.map((w) => w.text).join(' '), confidence: 88, bbox: { x0: words[0].bbox.x0, x1: words[words.length - 1].bbox.x1, y0: 10, y1: 40 }, words });
  const lines = linesOf({ blocks: [{ paragraphs: [{ lines: [line([word('left', 100, 160), word('side', 170, 230), word('right', 600, 680, 70), word('side', 690, 750, 80)]), line([word('one', 100, 150), word('line', 175, 230)])] }] }] });
  assert.deepEqual(lines, [
    { text: 'left side', x0: 100, x1: 230, y0: 10, y1: 40, confidence: 90 },
    { text: 'right side', x0: 600, x1: 750, y0: 10, y1: 40, confidence: 75 },
    { text: 'one line', x0: 100, x1: 230, y0: 10, y1: 40, confidence: 88 },
  ]);
});

// ---- ruled lines and dark paper (APP-141) ------------------------------------------------------------------------------------------

const paint = (page: ReturnType<typeof blank>, x0: number, y0: number, w: number, h: number, level = 0) => {
  for (let y = y0; y < y0 + h; y += 1) for (let x = x0; x < x0 + w; x += 1) { const i = (y * page.width + x) * 4; page.data[i] = level; page.data[i + 1] = level; page.data[i + 2] = level; }
};
const at = (page: ReturnType<typeof blank>, x: number, y: number) => page.data[(y * page.width + x) * 4];

test('the lines of a ruled grid are painted out and what is written between them stays', () => {
  const page = blank(600, 600);
  for (const y of [100, 200, 300]) paint(page, 50, y, 500, 2);
  for (const x of [50, 300, 548]) paint(page, x, 100, 2, 200);
  paint(page, 100, 140, 12, 20);
  assert.ok(removeRules(page) >= 6);
  assert.equal(at(page, 200, 200), 255);
  assert.equal(at(page, 300, 250), 255);
  assert.equal(at(page, 105, 150), 0, 'a letter is untouched');
});

test('a page with rules in one direction only, or with a wide dark block, is left as it is', () => {
  const page = blank(600, 600);
  for (const y of [100, 200, 300]) paint(page, 50, y, 500, 2);
  paint(page, 50, 350, 500, 100);
  const before = Array.from(page.data);
  assert.equal(removeRules(page), 0);
  assert.deepEqual(Array.from(page.data), before);
});

test('a brown page inside a white margin gets white paper and keeps its marks; an ordinary page is not touched', () => {
  const page = blank(600, 600);
  paint(page, 40, 40, 520, 520, 110);
  paint(page, 200, 200, 4, 30, 30);
  assert.equal(flattenPaper(page), true);
  assert.equal(at(page, 300, 300), 255);
  assert.ok(at(page, 201, 215) < 60);
  const plain = blank(100, 100);
  paint(plain, 10, 10, 4, 20);
  assert.equal(flattenPaper(plain), false);
});
