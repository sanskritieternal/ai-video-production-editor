import test from 'node:test';
import assert from 'node:assert/strict';

import { MAX_REPEAT, TEXTURE_PRESETS, drawTexture, normalizeTexture, secondColour, shade, type Draw2D } from './sceneTextures.ts';

const recorder = () => {
  const calls: Array<{ colour: string; x: number; y: number; w: number; h: number } | { arc: number[]; colour: string }> = [];
  const ctx: Draw2D & { path: number } = {
    fillStyle: '#000000',
    path: 0,
    fillRect(x, y, w, h) { calls.push({ colour: String(this.fillStyle), x, y, w, h }); },
    beginPath() { this.path += 1; },
    arc(x, y, r) { this.path += 0; calls.push({ arc: [x, y, r], colour: String(this.fillStyle) }); },
    fill() {},
  };
  return { ctx, calls };
};

test('normalizeTexture keeps good values and drops the rest', () => {
  assert.equal(normalizeTexture(undefined), undefined);
  assert.equal(normalizeTexture({ preset: 'lava' }), undefined);
  assert.deepEqual(normalizeTexture({ preset: 'checker' }), { preset: 'checker', repeat: 4 });
  assert.deepEqual(normalizeTexture({ preset: 'bricks', color2: '#AA5533', repeat: 99 }), { preset: 'bricks', color2: '#aa5533', repeat: MAX_REPEAT });
  assert.deepEqual(normalizeTexture({ preset: 'dots', color2: 'red', repeat: 0 }), { preset: 'dots', repeat: 1 });
});

test('shade goes toward black or white and keeps the format', () => {
  assert.equal(shade('#808080', -1), '#000000');
  assert.equal(shade('#808080', 1), '#ffffff');
  assert.equal(shade('#ff0000', -0.5), '#800000');
  assert.equal(shade('nonsense', 0), '#b4b4b8');
});

test('the second colour is the given one, or a contrasting shade of the base', () => {
  assert.equal(secondColour('#cccccc', { preset: 'checker', color2: '#112233' }), '#112233');
  assert.notEqual(secondColour('#cccccc', { preset: 'checker' }), '#cccccc');
  const light = secondColour('#e0e0e0', { preset: 'checker' });
  const dark = secondColour('#101010', { preset: 'checker' });
  assert.ok(parseInt(light.slice(1, 3), 16) < 0xe0, 'a light base gets a darker partner');
  assert.ok(parseInt(dark.slice(1, 3), 16) > 0x10, 'a dark base gets a lighter partner');
});

test('every preset paints the whole tile with the base colour first and uses the second colour', () => {
  for (const preset of TEXTURE_PRESETS) {
    const { ctx, calls } = recorder();
    drawTexture(ctx, 256, '#aa8844', { preset: preset.id, color2: '#221100' });
    const first = calls[0] as { colour: string; x: number; y: number; w: number; h: number };
    assert.deepEqual([first.colour, first.x, first.y, first.w, first.h], ['#aa8844', 0, 0, 256, 256], `${preset.id} starts with the base colour`);
    assert.ok(calls.some((c) => c.colour === '#221100'), `${preset.id} uses the second colour`);
    assert.ok(calls.length > 1, `${preset.id} draws more than the ground`);
  }
});

test('the checker has two squares of the second colour, the dots are round', () => {
  const checker = recorder();
  drawTexture(checker.ctx, 256, '#ffffff', { preset: 'checker', color2: '#000000' });
  assert.equal(checker.calls.filter((c) => c.colour === '#000000').length, 2);
  const dots = recorder();
  drawTexture(dots.ctx, 256, '#ffffff', { preset: 'dots', color2: '#000000' });
  assert.equal(dots.calls.filter((c) => 'arc' in c).length, 16);
});

test('the noise is the same every time', () => {
  const one = recorder();
  const two = recorder();
  drawTexture(one.ctx, 128, '#999999', { preset: 'noise' });
  drawTexture(two.ctx, 128, '#999999', { preset: 'noise' });
  assert.deepEqual(one.calls, two.calls);
});
