import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { renderStyledAss } from '../captionStyles/captionStylesAss.ts';
import { applyCaptionPlacement, getCaptionStyle } from '../captionStyles/captionStyles.ts';
import { buildReelCaptions } from '../reel/reelExport.ts';
import type { ReelVoiceTrack } from '../reel/reelVoice.ts';
import { captionBand, captionEdgePercent, CAPTION_BAND_PERCENT, promoCaptionPlacement } from './promoCaptions.ts';
import { exampleValues, loadPromoTemplates } from './promoLoader.ts';
import { drawPromoFrame } from './promoRender.ts';
import { validatePromoTemplate } from './promoSchema.ts';
import { PROMO_SIZES, type PromoTemplate } from './promoTypes.ts';

// APP-233: the captions of an exported promo are the Reel Maker's, placed for a bare picture, and a promo draws its own text on the same picture.
// Each template says where its captions may go (`captions`, or the Reel Maker's own place when it says nothing); these tests MEASURE the frames and
// fail when a template draws anything inside the strip its captions use.

const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), 'templates');
const raws = fs.readdirSync(folder).filter((name) => name.endsWith('.json')).sort().map((name) => ({ source: name, data: JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8')) }));
const loaded = loadPromoTemplates(raws);
const templates = loaded.templates as PromoTemplate[];

/** The frames are drawn small: this is a test of where ink is, not of how it looks. */
const WIDTH = 216;

const frameData = (template: PromoTemplate, t: number, background: boolean) => {
  const size = PROMO_SIZES[template.aspect];
  const height = Math.round((WIDTH * size.height) / size.width);
  const canvas = createCanvas(WIDTH, height);
  const ctx = canvas.getContext('2d');
  // Only the template's TEXT counts: a caption over a card, a button or a photo is fine, a caption over the template's words is the bug. So the
  // frame is drawn with the text layers alone, and compared with the same scenes with every layer taken out (the bare background).
  const source: PromoTemplate = {
    ...template,
    scenes: template.scenes.map((scene) => ({ ...scene, layers: background ? [] : scene.layers.filter((layer) => layer.kind === 'text') })),
  };
  drawPromoFrame(ctx as unknown as CanvasRenderingContext2D, { template: source, values: exampleValues(template), t, width: WIDTH, height });
  return { data: ctx.getImageData(0, 0, WIDTH, height).data, height };
};

/** Pixels inside the strip (percent of the height, from the top) that differ from the bare background at time t. */
const inkInBand = (template: PromoTemplate, t: number, band: { top: number; bottom: number }): number => {
  const withLayers = frameData(template, t, false);
  const bare = frameData(template, t, true);
  const from = Math.max(0, Math.floor((withLayers.height * band.top) / 100));
  const to = Math.min(withLayers.height, Math.ceil((withLayers.height * band.bottom) / 100));
  let ink = 0;
  for (let y = from; y < to; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const i = (y * WIDTH + x) * 4;
      if (Math.abs(withLayers.data[i] - bare.data[i]) + Math.abs(withLayers.data[i + 1] - bare.data[i + 1]) + Math.abs(withLayers.data[i + 2] - bare.data[i + 2]) > 24) ink += 1;
    }
  }
  return ink;
};

const sampleTimes = (template: PromoTemplate): number[] => {
  const times: number[] = [];
  for (let t = 0.1; t < template.durationSec; t += 0.4) times.push(Math.round(t * 100) / 100);
  return times;
};

test('every template keeps its own text clear of the strip its captions use, at every moment', () => {
  assert.ok(templates.length >= 18, 'the eighteen templates are loaded');
  const problems: string[] = [];
  for (const template of templates) {
    const placement = promoCaptionPlacement(template);
    const band = captionBand(template.aspect, placement);
    const times = sampleTimes(template);
    const hits = times.filter((t) => inkInBand(template, t, band) > 0);
    if (hits.length) problems.push(`${template.id} (${template.aspect}, captions ${placement.position}${placement.offset ? ` ${placement.offset}` : ''}, strip ${band.top.toFixed(0)}% to ${band.bottom.toFixed(0)}%): ink at ${hits.length} of ${times.length} moments, from ${hits[0]} s to ${hits[hits.length - 1]} s`);
  }
  assert.deepEqual(problems, [], 'these templates draw inside the strip their captions use');
});

test('the check sees ink: a template that puts a line across its default caption strip fails it', () => {
  const crowded: PromoTemplate = {
    id: 'crowded', name: 'Crowded', category: 'business', aspect: '9:16', durationSec: 3, background: '#102030',
    fields: [], scenes: [{ start: 0, end: 3, layers: [{ kind: 'text', x: 6, y: 74, w: 88, h: 8, text: 'Right where a caption goes', size: 5, color: '#FFFFFF', align: 'left', valign: 'top' }] }],
  };
  const band = captionBand(crowded.aspect, promoCaptionPlacement(crowded));
  assert.ok(inkInBand(crowded, 1, band) > 0, 'the default strip of a vertical promo is 68% to 80% of the height');
  const moved: PromoTemplate = { ...crowded, captions: { position: 'bottom', offset: -17 } };
  assert.equal(inkInBand(moved, 1, captionBand(moved.aspect, promoCaptionPlacement(moved))), 0, 'captions moved to the bottom edge are clear of that line');
});

test('the strip sits where the Reel Maker puts a caption: the numbers come from the same function as the subtitle file', () => {
  assert.equal(captionEdgePercent('9:16', { position: 'bottom' }), 20);
  assert.equal(captionEdgePercent('16:9', { position: 'bottom' }), 6.5);
  assert.equal(captionEdgePercent('9:16', { position: 'top' }), 8);
  assert.ok(Math.abs(captionEdgePercent('9:16', { position: 'bottom', offset: -17 }) - 3) < 1e-9);
  assert.deepEqual(captionBand('9:16', { position: 'bottom' }), { top: 100 - 20 - CAPTION_BAND_PERCENT, bottom: 80 });
  // The subtitle file's bottom margin for a vertical 1920-high picture is the strip's edge: 3% of 1920 is 58 px.
  const track: ReelVoiceTrack = { clips: [], lines: [{ text: 'Hello there' } as never], words: [{ word: 'Hello', start: 0, end: 0.5 }, { word: 'there', start: 0.5, end: 1 }] as never, totalSeconds: 2 };
  const ass = buildReelCaptions(track, 'dark-box', 1080, 1920, false, undefined, { position: 'bottom', offset: -17 })!;
  const styleLine = ass.split('\n').find((line) => line.startsWith('Style: Default,'))!.split(',');
  assert.equal(Number(styleLine[21]), Math.round(1920 * 0.03), 'MarginV of the Default style');
  assert.equal(Number(styleLine[18]), 2, 'bottom-centre alignment');
  const plain = buildReelCaptions(track, 'dark-box', 1080, 1920)!.split('\n').find((line) => line.startsWith('Style: Default,'))!.split(',');
  assert.equal(Number(plain[21]), Math.round(1920 * 0.2), 'without a placement the Reel Maker place is kept');
  const top = applyCaptionPlacement(getCaptionStyle('dark-box'), { position: 'top', offset: 1 });
  assert.equal(renderStyledAss([], { width: 1080, height: 1920 }, top).split('\n').find((line) => line.startsWith('Style: Default,'))!.split(',')[18], '8', 'top-centre alignment');
});

test('a look keeps its own place when the template says nothing, and the template wins when it does', () => {
  const yellow = getCaptionStyle('yellow-pop');
  assert.equal(yellow.position, 'middle');
  assert.equal(applyCaptionPlacement(yellow, null), yellow);
  assert.equal(applyCaptionPlacement(yellow, undefined), yellow);
  const placed = applyCaptionPlacement(yellow, { position: 'bottom', offset: -17 });
  assert.equal(placed.position, 'bottom');
  assert.equal(placed.offset, -17);
  assert.equal(yellow.position, 'middle', 'the look itself is not changed');
  const middle = applyCaptionPlacement(getCaptionStyle('cinema-low'), { position: 'middle' });
  assert.equal(middle.position, 'middle');
  assert.equal(middle.offset, undefined);
});

test('the template file may say where captions go; a wrong place is refused with the reason', () => {
  const base = { id: 'x', name: 'X', category: 'business', aspect: '9:16', durationSec: 2, background: '#000000', fields: [], scenes: [{ start: 0, end: 2, layers: [] }] };
  assert.equal(validatePromoTemplate(base).ok, true, 'captions are optional');
  assert.equal(validatePromoTemplate({ ...base, captions: { position: 'bottom', offset: -17 } }).ok, true);
  assert.equal(validatePromoTemplate({ ...base, captions: { position: 'top' } }).ok, true);
  assert.equal(validatePromoTemplate({ ...base, captions: { position: 'middle' } }).ok, true);
  const reasons = (captions: unknown) => { const r = validatePromoTemplate({ ...base, captions }); return r.ok ? [] : r.problems.map((p) => `${p.path}: ${p.message}`); };
  assert.match(reasons('bottom').join('|'), /captions must be an object/);
  assert.match(reasons({ position: 'left' }).join('|'), /captions\.position: position must be one of top, middle, bottom/);
  assert.match(reasons({ position: 'bottom', offset: 'low' }).join('|'), /offset must be a number/);
  assert.match(reasons({ position: 'middle', offset: 3 }).join('|'), /no edge to move from/);
  assert.match(reasons({ position: 'bottom', offset: -19.5 }).join('|'), /0\.5% from the edge/, 'a caption on the edge of a vertical picture is refused');
  assert.match(reasons({ position: 'bottom', offset: 50 }).join('|'), /offset must be at most 40/);
});
