import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkContrast, contrastRatio, describeContrast, parseHex } from './promoContrast.ts';
import { exampleValues } from './promoLoader.ts';
import { validatePromoTemplate } from './promoSchema.ts';
import type { PromoTemplate } from './promoTypes.ts';

const productDrop = (): PromoTemplate => {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'templates', 'product-drop.json');
  const result = validatePromoTemplate(JSON.parse(fs.readFileSync(file, 'utf8')));
  assert.ok(result.ok, JSON.stringify(result.problems));
  return result.ok ? result.template : (undefined as never);
};

test('colours are read as #rgb, #rrggbb or #rrggbbaa, and nothing else', () => {
  assert.deepEqual(parseHex('#fff'), [255, 255, 255]);
  assert.deepEqual(parseHex('#102030'), [16, 32, 48]);
  assert.deepEqual(parseHex('#10203080'), [16, 32, 48]);
  assert.equal(parseHex('red'), null);
  assert.equal(parseHex(''), null);
});

test('the contrast ratio is the WCAG one: 21 for black on white, 1 for the same colour', () => {
  assert.ok(Math.abs((contrastRatio('#000000', '#FFFFFF') ?? 0) - 21) < 0.01);
  assert.equal(contrastRatio('#336699', '#336699'), 1);
  assert.equal(contrastRatio('#fff', 'nope'), null);
  assert.ok(Math.abs((contrastRatio('#777777', '#FFFFFF') ?? 0) - 4.48) < 0.05, 'grey 777 on white is just under 4.5');
});

test('Product Drop with its own example values reads well everywhere', () => {
  const template = productDrop();
  assert.deepEqual(checkContrast(template, exampleValues(template)), []);
});

test('a brand colour that white text cannot be read on is caught, naming the text and the ratio', () => {
  const template = productDrop();
  const problems = checkContrast(template, { ...exampleValues(template), brand: '#FFE066' });
  assert.ok(problems.length > 0);
  assert.ok(problems.some((p) => p.text === '$29'), 'the price on the brand tag');
  const lines = describeContrast(problems);
  assert.match(lines[0], /contrast \d+(\.\d+)?:1, it needs 4\.5:1/);
});

test('dark text on a dark background is caught, and an empty text is not checked', () => {
  const template = productDrop();
  assert.ok(checkContrast(template, { ...exampleValues(template), dark: '#222222', brand: '#C2185B' }).length === 0, 'white on dark is fine');
  const broken = checkContrast(template, { ...exampleValues(template), dark: '#FFFFFF' });
  assert.ok(broken.some((p) => p.text.includes('Why you will like it')));
  assert.equal(checkContrast(template, { ...exampleValues(template), benefit1: '', brand: '#C2185B' }).some((p) => p.text === ''), false);
});

test('text over a picture is not judged from the colours, but text on a shape over a picture is', () => {
  const base: PromoTemplate = {
    id: 'x', name: 'X', category: 'ecommerce', aspect: '9:16', durationSec: 2, background: '#FFFFFF',
    fields: [{ id: 'photo', kind: 'image', label: 'P' }],
    scenes: [{ start: 0, end: 2, layers: [
      { kind: 'image', x: 0, y: 0, w: 100, h: 100, src: '{{photo}}' },
      { kind: 'text', x: 10, y: 10, w: 40, h: 10, text: 'On the photo', size: 5, color: '#FFFFFF' },
      { kind: 'shape', x: 10, y: 50, w: 40, h: 10, color: '#FFFFFF' },
      { kind: 'text', x: 10, y: 50, w: 40, h: 10, text: 'On a white tag', size: 5, color: '#FFFFFF' },
    ] }],
  };
  const found = checkContrast(base, {});
  assert.deepEqual(found.map((p) => p.text), ['On a white tag']);
});
