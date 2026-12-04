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

// ---- variations, the keep-out line and the agent's way to name a Library look (APP-246, third step) -----------------------------------

import {
  LIBRARY_VARIATION_GROUP, findLibraryLook, listLibraryLooks, mergeAvoid, presetFromVariation, resolveLibraryLooks, variationLookId, variationLooksOf,
} from './styleLooks.ts';
import type { StyleVariation } from './types.ts';

const variations: StyleVariation[] = [
  { id: 'dawn-pastel', name: 'Dawn Pastel', changes: 'Colours and light', words: 'pale dawn palette, soft first light' },
  { id: 'golden-dusk', name: 'Golden Dusk', changes: 'Colours and light', words: 'amber sunset palette, long warm shadows' },
  { id: 'unused', name: 'Unused', changes: 'Nothing', words: 'never offered' },
];
const varied = (over: Record<string, unknown> = {}) => ({ ...style(), variationIds: ['dawn-pastel', 'golden-dusk'], variationLines: { 'dawn-pastel': 'chalk drawing, written dawn line' } as Record<string, string>, ...over }) as ReturnType<typeof style> & { variationIds: string[]; variationLines?: Record<string, string> };
const small = 'data:image/jpeg;base64,' + 'A'.repeat(500);
const small2 = 'data:image/jpeg;base64,' + 'B'.repeat(500);

test('a variation of a Library style gets a stable id that cannot be the id of a style, and its own look line (APP-246)', () => {
  assert.equal(variationLookId('VS-07', 'dawn-pastel'), 'sg-vs-07--dawn-pastel');
  assert.equal(variationLookId(' VS 7 ', 'Golden Dusk'), 'sg-vs-7--golden-dusk');
  const looks = variationLooksOf(varied({ avoid: 'neon' }), variations);
  assert.deepEqual(looks.map((look) => look.id), ['sg-vs-07--dawn-pastel', 'sg-vs-07--golden-dusk'], 'only the variations the style offers, in the Library order');
  assert.equal(looks[0].label, 'Chalk Board - Dawn Pastel');
  assert.equal(looks[0].prompt, 'chalk drawing, written dawn line', 'the line the style file wrote');
  assert.equal(looks[1].prompt, 'white chalk drawing on a dark slate board, dusty smudges, amber sunset palette, long warm shadows', 'no written line: the style line with the variation words added');
  assert.equal(looks[0].avoid, 'neon', 'a variation keeps the style\'s keep-out line');
  assert.equal(looks[0].variationName, 'Dawn Pastel');
  assert.equal(variationLooksOf(varied({ variationIds: [] }), variations).length, 0);
});

test('a variation uses its own sample picture, else the style\'s, else none; a very big one is left off the tile', () => {
  const both = variationLooksOf(varied({ samplePicture: small, variationPictures: { 'dawn-pastel': small2 } }), variations);
  assert.equal(both[0].imageUrl, small2, 'its own picture');
  assert.equal(both[1].imageUrl, small, 'the style\'s picture when the variation has none');
  assert.equal(variationLooksOf(varied(), variations)[0].imageUrl, undefined);
  const big = 'data:image/jpeg;base64,' + 'A'.repeat(MAX_TILE_PICTURE_CHARS);
  assert.equal(variationLooksOf(varied({ variationPictures: { 'dawn-pastel': big } }), variations)[0].imageUrl, undefined, 'a picture too big for a tile is left off');
  assert.equal('avoid' in variationLooksOf(varied(), variations)[0], false);
});

test('a variation is a preset of the image page picker in its own group, with the same id as its look on the World page', () => {
  const preset = presetFromVariation(variationLooksOf(varied({ avoid: 'neon' }), variations)[1]);
  assert.equal(preset.id, 'sg-vs-07--golden-dusk');
  assert.equal(preset.group, LIBRARY_VARIATION_GROUP);
  assert.equal(preset.avoid, 'neon');
  assert.match(decodeURIComponent(preset.image), />GD</, 'the tile shows the letters of the variation, not of the style');
});

test('the style\'s keep-out line is added after what was typed, once, without changing the typed text', () => {
  assert.equal(mergeAvoid('', ''), '');
  assert.equal(mergeAvoid('blurry hands', ''), 'blurry hands', 'no style line: the typed text exactly');
  assert.equal(mergeAvoid('', 'neon, text.'), 'neon, text');
  assert.equal(mergeAvoid('Blurry hands; low light', 'neon, Text '), 'Blurry hands; low light, neon, Text', 'the typed text keeps its own separators');
  assert.equal(mergeAvoid('no NEON signs', 'neon, text'), 'no NEON signs, text', 'a term the typed text already says is not repeated');
  assert.equal(mergeAvoid(undefined, 'a, A, b'), 'a, b', 'the same term twice in the style line counts once');
});

test('a Library look is found by look id, Library id or name, for a style and for a variation (APP-246)', () => {
  const source = { styles: [varied({ id: 'VS-10', name: 'Ten Style' }), varied({ id: 'VS-02', name: 'Two Style' }), varied({ id: 'VS-03', name: 'No Line', line: '' })], variations };
  assert.equal(findLibraryLook('sg-vs-02', source)?.label, 'Two Style');
  assert.equal(findLibraryLook(' VS-02 ', source)?.id, 'sg-vs-02', 'the Library id, any case');
  assert.equal(findLibraryLook('two style', source)?.id, 'sg-vs-02', 'the name, any case');
  assert.equal(findLibraryLook('sg-vs-10--golden-dusk', source)?.label, 'Ten Style - Golden Dusk');
  assert.equal(findLibraryLook('VS-10/Golden-Dusk', source)?.id, 'sg-vs-10--golden-dusk');
  assert.equal(findLibraryLook('Ten Style - Golden Dusk', source)?.id, 'sg-vs-10--golden-dusk', 'the name the picker shows');
  assert.equal(findLibraryLook('sg-vs-10--unused', source), null, 'a variation the style does not offer');
  assert.equal(findLibraryLook('sg-vs-03', source), null, 'a style with no look line is not a look');
  assert.equal(findLibraryLook('film noir', source), null);
  assert.equal(findLibraryLook('  ', source), null);
  const look = findLibraryLook('sg-vs-10--dawn-pastel', source)!;
  assert.deepEqual(Object.keys(look).sort(), ['id', 'label', 'prompt'], 'a plain look: no bookkeeping fields leak into the project');
});

test('the Library looks an agent names are copied into the project as looks of its own and the selection names the copy (APP-246)', () => {
  const source = { styles: [varied({ id: 'VS-02', name: 'Two Style', avoid: 'neon' })], variations };
  const world = { lookStyleIds: ['ink-wash', 'VS-02', 'Two Style - Golden Dusk', 'sg-vs-02', 'no-such-look', 'custom:mine'], customLooks: [{ id: 'custom:mine', label: 'Mine', prompt: 'my look' }] };
  const result = resolveLibraryLooks(world, source, ['ink-wash']);
  assert.deepEqual(result.lookStyleIds, ['ink-wash', 'sg-vs-02', 'sg-vs-02--golden-dusk', 'no-such-look', 'custom:mine'], 'built-in and own looks stay, Library looks become their copy, the same style twice counts once, an unknown entry is kept so it can be reported');
  assert.deepEqual(result.customLooks.map((look) => look.id), ['custom:mine', 'sg-vs-02', 'sg-vs-02--golden-dusk']);
  assert.equal(result.customLooks[1].avoid, 'neon');
  assert.deepEqual(result.added, ['Two Style', 'Two Style - Golden Dusk']);
  assert.equal(world.customLooks.length, 1, 'the input is not changed');
});

test('a Library look that is already in the project is not copied again and keeps what the project has', () => {
  const source = { styles: [varied({ id: 'VS-02', name: 'Two Style' })], variations };
  const edited = { id: 'sg-vs-02', label: 'Two Style', prompt: 'edited in this project' };
  const result = resolveLibraryLooks({ lookStyleIds: ['VS-02'], customLooks: [edited] }, source);
  assert.deepEqual(result.customLooks, [edited]);
  assert.deepEqual(result.lookStyleIds, ['sg-vs-02']);
  assert.deepEqual(result.added, []);
  assert.deepEqual(resolveLibraryLooks({}, source), { lookStyleIds: [], customLooks: [], added: [] });
});

test('the agent can list the Library looks by search and group, and the variations of one style', () => {
  const source = {
    styles: [
      varied({ id: 'VS-02', name: 'Two Style', group: 'Painted', summary: 'wet paint' }),
      varied({ id: 'VS-10', name: 'Ten Style', group: 'Night', summary: 'neon streets', line: 'neon night look' }),
      varied({ id: 'VS-11', name: 'Empty', line: '' }),
    ],
    variations,
  };
  const all = listLibraryLooks(source);
  assert.deepEqual(all.scriptGenerator.map((entry) => entry.id), ['sg-vs-02', 'sg-vs-10'], 'the Library order, a style with no line is left out');
  assert.equal(all.scriptGeneratorTotal, 2);
  assert.deepEqual(all.scriptGenerator[0], { id: 'sg-vs-02', libraryId: 'VS-02', name: 'Two Style', group: 'Painted', summary: 'wet paint', variations: 2 });
  assert.deepEqual(listLibraryLooks(source, { query: 'neon' }).scriptGenerator.map((entry) => entry.id), ['sg-vs-10']);
  assert.deepEqual(listLibraryLooks(source, { group: 'painted' }).scriptGenerator.map((entry) => entry.id), ['sg-vs-02']);
  const limited = listLibraryLooks(source, { limit: 1 });
  assert.equal(limited.scriptGenerator.length, 1);
  assert.equal(limited.scriptGeneratorTotal, 2, 'the total says there is more than the list shows');
  const detail = listLibraryLooks(source, { style: 'VS-02' }).variationsOf!;
  assert.equal(detail.style, 'Two Style');
  assert.deepEqual(detail.variations.map((entry) => entry.id), ['sg-vs-02--dawn-pastel', 'sg-vs-02--golden-dusk']);
  assert.equal(listLibraryLooks(source, { style: 'nothing' }).variationsOf, undefined);
});

import { buildWorldLook } from '../services/styleLock.ts';

test('the keep-out line of a Library style, and of its variation, reaches the picture prompt of the project as things never to show (APP-246)', () => {
  const base = varied({ avoid: 'neon, any text' });
  const [dawn] = variationLooksOf(base, variations);
  const plain = { id: dawn.id, label: dawn.label, prompt: dawn.prompt, avoid: dawn.avoid };
  const world = buildWorldLook({ lookStyleIds: [lookFromStyle(base).id, plain.id], customLooks: [lookFromStyle(base), plain] }, []);
  assert.match(world.style, /white chalk drawing/);
  assert.match(world.style, /written dawn line/);
  const never = Array.isArray(world.never) ? world.never.join(', ') : String(world.never);
  assert.match(never, /neon/);
  assert.match(never, /any text/);
  // A style with an empty keep-out line (all 100 seeded styles today) adds nothing.
  const empty = buildWorldLook({ lookStyleIds: ['sg-vs-07'], customLooks: [lookFromStyle(varied())] }, []);
  assert.doesNotMatch(Array.isArray(empty.never) ? empty.never.join(', ') : String(empty.never), /neon/);
});
