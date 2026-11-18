import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeThumbnail, planBake, renderGenerated, slugify } from './bake-look-library.mjs';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

test('names become safe file and id slugs', () => {
  assert.equal(slugify('Dust & Brass — 1970s!'), 'dust-brass-1970s');
  assert.equal(slugify('***'), 'look');
});

test('only png, jpeg and webp thumbnails are decoded', () => {
  assert.equal(decodeThumbnail(PNG).ext, 'png');
  assert.equal(decodeThumbnail('data:image/jpeg;base64,AAAA').ext, 'jpg');
  assert.equal(decodeThumbnail('data:text/html;base64,AAAA'), null);
  assert.equal(decodeThumbnail(undefined), null);
});

test('looks already built in by name are skipped, new ones get unique ids', () => {
  const { added, skipped } = planBake([
    { id: 'custom:1', label: 'cinematic botanical documentary', prompt: 'x' },
    { id: 'custom:2', label: 'Dust and Brass', prompt: 'desert palette', avoid: ' chrome ', imageUrl: PNG },
    { id: 'custom:3', label: 'Dust and brass', prompt: 'same name again' },
    { id: 'custom:4', label: 'Documentary!', prompt: 'p' },
    { id: 'custom:5', label: 'No prompt' },
  ], { labels: ['Cinematic Botanical Documentary', 'Documentary'], ids: ['documentary', 'user-documentary'] });
  assert.deepEqual(skipped, ['cinematic botanical documentary', 'Dust and brass']);
  assert.deepEqual(added.map((item) => item.entry), [
    { id: 'user-dust-and-brass', label: 'Dust and Brass', prompt: 'desert palette', avoid: 'chrome', image: 'dust-and-brass.png' },
    { id: 'user-documentary-2', label: 'Documentary!', prompt: 'p', image: null },
  ]);
});

test('the generated module is stable and imports each thumbnail', () => {
  const entries = [
    { id: 'user-a', label: 'A "quoted"', prompt: 'p', avoid: 'x', image: 'a.png' },
    { id: 'user-b', label: 'B', prompt: 'q', image: null },
  ];
  const out = renderGenerated(entries);
  assert.equal(out, renderGenerated(entries));
  assert.ok(out.includes("import userStyle0 from '../assets/styles/user/a.png';"));
  assert.ok(out.includes("import defaultStyle from '../assets/styles/default-style.png';"));
  assert.ok(out.includes('label: "A \\"quoted\\"",'));
  assert.ok(out.includes('image: defaultStyle,'));
  assert.ok(renderGenerated([]).includes('export const USER_STYLE_PRESETS: StylePreset[] = [\n];'));
});
