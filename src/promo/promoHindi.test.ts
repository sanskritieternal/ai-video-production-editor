import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createCanvas } from '@napi-rs/canvas';
import { captionBand, promoCaptionPlacement } from './promoCaptions.ts';
import { checkContrast } from './promoContrast.ts';
import { exampleValues, loadPromoTemplates } from './promoLoader.ts';
import { PROMO_FONT, layoutText } from './promoRender.ts';
import { PROMO_SIZES, type PromoTemplate, type PromoTextLayer, type PromoValues } from './promoTypes.ts';

// APP-156: every template must take Hindi text as well as English. The Hindi example values live in promoHindiExamples.json (by template id and field id);
// these tests draw them with the real canvas and measure whether they fit: a line wider than its box, a text taller than its box, two texts that overlap
// and a text that reaches the strip burned-in captions use are all failures. The same measures are taken for the English examples.

// The Hindi text is drawn with the font the app bundles (resources/fonts/promo), registered with the canvas module the way the export does, so the
// measures below are the same on every computer whatever fonts it has.
const require = createRequire(import.meta.url);
const { promoFontsDir, registerPromoFonts } = require('../../electron/promo-fonts.js') as { promoFontsDir: (o?: { resourcesPath?: string }) => string | null; registerPromoFonts: (o?: { dir?: string | null }) => string[] };
const bundledFonts = registerPromoFonts({ dir: promoFontsDir({ resourcesPath: '' }) });

const here = path.dirname(fileURLToPath(import.meta.url));
const templateFolder = path.join(here, 'templates');
const raws = fs.readdirSync(templateFolder).filter((name) => name.endsWith('.json')).sort().map((name) => ({ source: name, data: JSON.parse(fs.readFileSync(path.join(templateFolder, name), 'utf8')) }));
const loaded = loadPromoTemplates(raws);
const templates = loaded.templates as PromoTemplate[];
const hindi = JSON.parse(fs.readFileSync(path.join(here, 'promoHindiExamples.json'), 'utf8')) as Record<string, Record<string, string>>;

const DEVANAGARI = /[\u0900-\u097F]/;
const isWord = (kind: string) => kind !== 'color' && kind !== 'image';
const hindiValues = (template: PromoTemplate): PromoValues => ({ ...exampleValues(template), ...hindi[template.id] });

test('every template has Hindi example values for every field that holds words, and for no other field', () => {
  assert.equal(templates.length, 18);
  for (const template of templates) {
    const own = hindi[template.id];
    assert.ok(own, `${template.id}: Hindi values`);
    const wanted = template.fields.filter((field) => isWord(field.kind)).map((field) => field.id);
    assert.deepEqual(wanted.filter((id) => !own[id]), [], `${template.id}: fields without a Hindi value`);
    assert.deepEqual(Object.keys(own).filter((id) => !wanted.includes(id)), [], `${template.id}: Hindi values for fields that do not take words`);
  }
  assert.deepEqual(Object.keys(hindi).filter((id) => !templates.some((template) => template.id === id)), [], 'values for a template that is not there');
});

test('the Hindi values are Hindi: most hold Devanagari letters, and the rest are numbers, addresses or codes that read the same in any language', () => {
  for (const template of templates) {
    const own = hindi[template.id];
    const values = Object.values(own);
    const withLetters = values.filter((value) => DEVANAGARI.test(value));
    assert.ok(withLetters.length >= values.length * 0.6, `${template.id}: only ${withLetters.length} of ${values.length} values hold Hindi letters`);
    for (const [id, value] of Object.entries(own)) {
      if (DEVANAGARI.test(value)) continue;
      assert.ok(!/[A-Za-z]{4,}.* [A-Za-z]{3,}/.test(value) || /example\.com|@|[A-Z]{3,}/.test(value), `${template.id}.${id}: "${value}" is English words in the Hindi set`);
    }
  }
});

test('with the Hindi text the 4.5:1 rule still holds on every template', () => {
  for (const template of templates) assert.deepEqual(checkContrast(template, hindiValues(template)), [], template.id);
});

test('the bundled Devanagari font is registered with the canvas module, so these tests need no font of the computer', () => {
  assert.deepEqual(bundledFonts, ['Noto Sans Devanagari']);
});

test('Hindi letters draw as letters: two different words of the same length do not draw alike (an empty box is the same box for every letter)', () => {
  const draw = (text: string): Buffer => {
    const canvas = createCanvas(600, 160);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 600, 160);
    ctx.fillStyle = '#000000';
    ctx.font = `700 90px ${PROMO_FONT}`;
    ctx.fillText(text, 10, 110);
    return Buffer.from(ctx.getImageData(0, 0, 600, 160).data.buffer);
  };
  const first = draw('कखगघ');
  const second = draw('चछजझ');
  assert.ok(!first.equals(second), 'two different Hindi words came out identical: the letters are drawn as empty boxes');
  const blank = draw('');
  assert.ok(!first.equals(blank), 'the Hindi word drew nothing');
});

type Rect = { left: number; right: number; top: number; bottom: number };

type Measured = { sceneIndex: number; layer: PromoTextLayer; text: string; lines: string[]; widest: number; block: number; box: { x: number; y: number; w: number; h: number }; ink: Rect };

/** Lays every text layer out the way the drawing does and measures it, in pixels of the exported picture. */
const measure = (template: PromoTemplate, values: PromoValues): Measured[] => {
  const size = PROMO_SIZES[template.aspect];
  const ctx = createCanvas(size.width, size.height).getContext('2d') as unknown as CanvasRenderingContext2D;
  const out: Measured[] = [];
  template.scenes.forEach((scene, sceneIndex) => scene.layers.forEach((layer) => {
    if (layer.kind !== 'text') return;
    const layout = layoutText(ctx, layer, values, size.width, size.height);
    if (!layout) return;
    const widest = Math.max(...layout.lines.map((line) => ctx.measureText(line).width));
    const align = layer.align ?? 'left';
    const left = align === 'center' ? layout.x - widest / 2 : align === 'right' ? layout.x - widest : layout.x;
    // The ink runs from the top of the first line to the foot of the last: the last line does not carry the extra leading below it.
    const bottom = layout.top + layout.step * (layout.lines.length - 1) + layout.size * 1.15;
    out.push({ sceneIndex, layer, text: layout.lines.join(' / '), lines: layout.lines, widest, block: layout.block, box: layout.box, ink: { left, right: left + widest, top: layout.top, bottom } });
  }));
  return out;
};

const sceneOf = (template: PromoTemplate, measured: Measured) => template.scenes[measured.sceneIndex];
const overlapInTime = (template: PromoTemplate, a: Measured, b: Measured) => {
  const sa = sceneOf(template, a);
  const sb = sceneOf(template, b);
  return Math.min(sa.end, sb.end) - Math.max(sa.start, sb.start) > 0.05;
};

const problemsOf = (template: PromoTemplate, values: PromoValues): string[] => {
  const size = PROMO_SIZES[template.aspect];
  const problems: string[] = [];
  const measured = measure(template, values);
  const band = captionBand(template.aspect, promoCaptionPlacement(template));
  const bandTop = (band.top / 100) * size.height;
  const bandBottom = (band.bottom / 100) * size.height;
  for (const m of measured) {
    const where = `${template.id} scene ${m.sceneIndex} "${m.text.slice(0, 50)}"`;
    if (m.widest > m.box.w + 1) problems.push(`${where}: a line is ${Math.round(m.widest)} px wide in a box ${Math.round(m.box.w)} px wide (a word is longer than the box)`);
    if (m.block > m.box.h + 1) problems.push(`${where}: the text is ${Math.round(m.block)} px tall in a box ${Math.round(m.box.h)} px tall (${m.lines.length} lines)`);
    if (m.ink.left < -1 || m.ink.right > size.width + 1 || m.ink.top < -1 || m.ink.bottom > size.height + 1) problems.push(`${where}: runs off the picture`);
    if (m.ink.bottom > bandTop && m.ink.top < bandBottom) problems.push(`${where}: reaches the strip burned-in captions use (${Math.round(m.ink.bottom)} px, the strip starts at ${Math.round(bandTop)} px)`);
  }
  for (let i = 0; i < measured.length; i += 1) {
    for (let k = i + 1; k < measured.length; k += 1) {
      const a = measured[i];
      const b = measured[k];
      if (!overlapInTime(template, a, b)) continue;
      const across = Math.min(a.ink.right, b.ink.right) - Math.max(a.ink.left, b.ink.left);
      const down = Math.min(a.ink.bottom, b.ink.bottom) - Math.max(a.ink.top, b.ink.top);
      if (across > 2 && down > 2) problems.push(`${template.id}: "${a.text.slice(0, 30)}" (scene ${a.sceneIndex}) and "${b.text.slice(0, 30)}" (scene ${b.sceneIndex}) overlap by ${Math.round(across)} x ${Math.round(down)} px`);
    }
  }
  return problems;
};

test('with the English examples every text fits its box, stays on the picture, clear of the caption strip and of the other texts', () => {
  const problems = templates.flatMap((template) => problemsOf(template, exampleValues(template)));
  assert.deepEqual(problems, []);
});

test('with the Hindi examples every text fits its box, stays on the picture, clear of the caption strip and of the other texts', () => {
  const problems = templates.flatMap((template) => problemsOf(template, hindiValues(template)));
  assert.deepEqual(problems, []);
});

test('the measure sees a text that does not fit: a long line in a small box, and two texts on top of each other', () => {
  const crowded: PromoTemplate = {
    id: 'crowded', name: 'Crowded', category: 'business', aspect: '9:16', durationSec: 4, background: '#102030', fields: [],
    scenes: [{ start: 0, end: 4, layers: [
      { kind: 'text', x: 8, y: 20, w: 40, h: 4, text: 'A line that is much too long for this small box', size: 6, color: '#FFFFFF' },
      { kind: 'text', x: 8, y: 21, w: 40, h: 8, text: 'Another one', size: 6, color: '#FFFFFF' },
    ] }],
  };
  const found = problemsOf(crowded, {});
  assert.ok(found.some((p) => /tall in a box/.test(p)), found.join(' | '));
  assert.ok(found.some((p) => /overlap/.test(p)), found.join(' | '));
});

test('a Hindi text is laid out on at least 1.4 times its size per line, an English text on the line height the template sets', () => {
  const ctx = createCanvas(1080, 1920).getContext('2d') as unknown as CanvasRenderingContext2D;
  const layer: PromoTextLayer = { kind: 'text', x: 8, y: 10, w: 84, h: 30, text: '{{words}}', size: 5, color: '#FFFFFF', lineHeight: 1.15 };
  const english = layoutText(ctx, layer, { words: 'One two three four five six seven eight nine ten eleven twelve' }, 1080, 1920)!;
  assert.ok(english.lines.length >= 2);
  assert.ok(Math.abs(english.step - 5 * 10.8 * 1.15) < 1e-6, `English step ${english.step}`);
  const hindiLayout = layoutText(ctx, layer, { words: 'बिक्री ठहर गई थी और नई दुकान को ऑनलाइन कोई ढूँढ नहीं पा रहा था। बिक्री ठहर गई थी और नई दुकान' }, 1080, 1920)!;
  assert.ok(hindiLayout.lines.length >= 2);
  assert.ok(Math.abs(hindiLayout.step - 5 * 10.8 * 1.4) < 1e-6, `Hindi step ${hindiLayout.step}`);
  const roomy = layoutText(ctx, { ...layer, lineHeight: 1.7 }, { words: 'हिंदी का एक लंबा वाक्य जो कई पंक्तियों में आता है और आगे भी चलता है' }, 1080, 1920)!;
  assert.ok(Math.abs(roomy.step - 5 * 10.8 * 1.7) < 1e-6, 'a template that asks for more room keeps it');
});
