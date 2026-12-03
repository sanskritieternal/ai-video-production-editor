import test from 'node:test';
import assert from 'node:assert/strict';

import { lookFromStyle, lookIdOfStyle, MAX_TILE_PICTURE_CHARS, searchStyles } from './styleLooks.ts';

const style = (over: Record<string, unknown> = {}) => ({ id: 'VS-07', name: 'Chalk Board', group: 'Hand made', summary: 'White lines on slate', line: 'white chalk drawing on a dark slate board, dusty smudges', avoid: '', samplePicture: undefined, variationPictures: undefined, ...over }) as Parameters<typeof lookFromStyle>[0] & Parameters<typeof searchStyles>[0][number];

test('a Library style becomes a custom look with a stable id, its look line and its avoid line (APP-246)', () => {
  assert.equal(lookIdOfStyle('VS-07'), 'sg-vs-07');
  assert.equal(lookIdOfStyle(' VS 7 '), 'sg-vs-7');
  const look = lookFromStyle(style({ avoid: ' neon, text ' }));
  assert.deepEqual(look, { id: 'sg-vs-07', label: 'Chalk Board', prompt: 'white chalk drawing on a dark slate board, dusty smudges', avoid: 'neon, text' });
  assert.equal('avoid' in lookFromStyle(style()), false, 'no avoid line, no key');
});

test('a small sample picture goes on the tile, a big one does not (it would make the project heavy)', () => {
  const small = 'data:image/jpeg;base64,' + 'A'.repeat(1000);
  const big = 'data:image/jpeg;base64,' + 'A'.repeat(MAX_TILE_PICTURE_CHARS);
  assert.equal(lookFromStyle(style({ samplePicture: small })).imageUrl, small);
  assert.equal(lookFromStyle(style({ samplePicture: big })).imageUrl, undefined);
  assert.equal(lookFromStyle(style({ samplePicture: 'not a picture' })).imageUrl, undefined);
});

test('searching the styles reads name, group, summary and look line, keeps the Library order and leaves out a style with no look line', () => {
  const list = [style({ id: 'VS-10', name: 'Ink Wash', group: 'Painted', summary: 'black ink', line: 'ink wash' }), style({ id: 'VS-02', name: 'Neon Noir', group: 'Night', summary: 'wet streets', line: 'neon noir city' }), style({ id: 'VS-03', name: 'Empty', line: '  ' })];
  assert.deepEqual(searchStyles(list, '').map((s) => s.id), ['VS-02', 'VS-10'], 'numeric order, the empty one is left out');
  assert.deepEqual(searchStyles(list, 'painted').map((s) => s.id), ['VS-10']);
  assert.deepEqual(searchStyles(list, 'wet streets').map((s) => s.id), ['VS-02']);
  assert.deepEqual(searchStyles(list, 'zzz'), []);
});

import { LIBRARY_STYLE_GROUP, placeholderPicture, presetFromStyle, presetsFromStyles } from './styleLooks.ts';

test('a Library style is a preset of the image page picker, with the same id as its look on the World page (APP-246)', () => {
  const preset = presetFromStyle(style({ avoid: 'neon' }));
  assert.deepEqual({ ...preset, image: preset!.image.slice(0, 19) }, { id: 'sg-vs-07', label: 'Chalk Board', prompt: 'white chalk drawing on a dark slate board, dusty smudges', avoid: 'neon', group: LIBRARY_STYLE_GROUP, image: 'data:image/svg+xml;' });
  assert.equal(presetFromStyle(style({ line: '   ' })), null, 'a style with no look line is not a preset');
  const small = 'data:image/jpeg;base64,' + 'A'.repeat(500);
  assert.equal(presetFromStyle(style({ samplePicture: small }))!.image, small, 'its sample picture is the tile when it has one');
});

test('the presets come in the Library order and the placeholder tile carries the first letters', () => {
  const list = presetsFromStyles([style({ id: 'VS-10', name: 'Ten' }), style({ id: 'VS-02', name: 'Two' }), style({ id: 'VS-03', name: 'Empty', line: '' })]);
  assert.deepEqual(list.map((preset) => preset.id), ['sg-vs-02', 'sg-vs-10']);
  assert.match(decodeURIComponent(placeholderPicture('Chalk Board')), />CB</);
  assert.match(decodeURIComponent(placeholderPicture('!!!')), />S</);
});
