import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkContrast } from './promoContrast.ts';
import { exampleValues, loadPromoTemplates } from './promoLoader.ts';
import { PROMO_CATEGORY_LABELS, filterTemplates, posterTime } from './promoGallery.ts';
import { drawPromoFrame } from './promoRender.ts';
import { createCanvas } from '@napi-rs/canvas';
import { PROMO_SIZES, type PromoTemplate } from './promoTypes.ts';

const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), 'templates');
const files = fs.readdirSync(folder).filter((name) => name.endsWith('.json')).sort();
const raws = files.map((name) => ({ source: name, data: JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8')) }));
const loaded = loadPromoTemplates(raws);

const STARTERS = ['product-drop', 'app-launch', 'creator-intro', 'agency-showreel', 'local-business', 'free-tool-launch'];

test('the six starter templates are there, all valid, one file each named after its id', () => {
  assert.deepEqual(loaded.problems, []);
  assert.deepEqual(files.map((name) => name.replace(/\.json$/, '')).sort(), [...STARTERS].sort());
  for (const { source, data } of raws) assert.equal((data as { id: string }).id, source.replace(/\.json$/, ''), source);
});

test('they differ from each other: shapes, lengths and more than one category', () => {
  const names = new Set(loaded.templates.map((t) => t.name));
  assert.equal(names.size, STARTERS.length, 'names are unique');
  assert.ok(new Set(loaded.templates.map((t) => t.category)).size >= 5, 'five or more categories');
  assert.ok(loaded.templates.some((t) => t.aspect === '16:9') && loaded.templates.some((t) => t.aspect === '9:16'), 'both shapes');
  assert.ok(Math.max(...loaded.templates.map((t) => t.durationSec)) >= 30 && Math.min(...loaded.templates.map((t) => t.durationSec)) <= 15, 'a short one and a long one');
  for (const category of new Set(loaded.templates.map((t) => t.category))) assert.ok(filterTemplates(loaded.templates, category, { favourites: [], recent: [] }).length > 0 && PROMO_CATEGORY_LABELS[category]);
});

test('with its own example text every template reads well: the 4.5:1 rule holds on every text', () => {
  for (const template of loaded.templates) assert.deepEqual(checkContrast(template, exampleValues(template)), [], template.id);
});

test('every field of a template is used by it (an image field is used by the layer that shows it)', () => {
  for (const template of loaded.templates) {
    const used = new Set<string>();
    (JSON.stringify(template.scenes) + template.background).replace(/\{\{\s*([A-Za-z0-9_-]+)\s*\}\}/g, (_all, id: string) => { used.add(id); return ''; });
    assert.deepEqual(template.fields.filter((field) => !used.has(field.id)).map((field) => field.id), [], `${template.id}: fields nothing uses`);
  }
});

test('the words a template fixes are plain letters: a symbol the canvas font lacks (a star, an arrow) draws as an empty box', () => {
  const SAFE = /^[\x20-\x7E‘’“”…]*$/;
  for (const template of loaded.templates) {
    for (const scene of template.scenes) for (const layer of scene.layers) {
      if (layer.kind !== 'text') continue;
      const fixed = layer.text.replace(/\{\{[^}]+\}\}/g, '');
      assert.ok(SAFE.test(fixed), `${template.id}: "${fixed}" holds a symbol that may not draw`);
    }
    for (const field of template.fields) assert.ok(SAFE.test(field.example ?? ''), `${template.id}.${field.id}: example`);
  }
});

test('each template draws a frame at its still moment and at the end, with nothing thrown and not an empty picture', () => {
  for (const template of loaded.templates as PromoTemplate[]) {
    const size = PROMO_SIZES[template.aspect];
    const width = 120;
    const height = Math.round((width * size.height) / size.width);
    for (const t of [posterTime(template), template.durationSec - 0.2]) {
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      drawPromoFrame(ctx as unknown as CanvasRenderingContext2D, { template, values: exampleValues(template), t, width, height });
      const data = ctx.getImageData(0, 0, width, height).data;
      const colours = new Set<number>();
      for (let i = 0; i < data.length; i += 4) colours.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      assert.ok(colours.size >= 3, `${template.id} at ${t}: only ${colours.size} colours`);
    }
  }
});

test('the long template has every kind of scene the plan lists: problem, free answer, logo, proof, three feature screens, a big number and a call to action', () => {
  const long = loaded.templates.find((t) => t.id === 'free-tool-launch')!;
  assert.ok(long.durationSec >= 36);
  assert.ok(long.scenes.length >= 9);
  assert.equal(long.fields.filter((field) => field.kind === 'image').length, 4, 'a logo and three screens');
});
