import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanBrandKits, createBrandKit, setBrandLogo, updateBrandLogo, removeBrandLogo, findBrandKit, placeBrandLogo, toExportLogos, setBrandClip, toExportBrand,
  type BrandKit, type BrandLogo,
} from './brandKits.ts';

const logo = (corner: BrandLogo['corner'], extra: Partial<BrandLogo> = {}): BrandLogo => ({
  corner, path: `C:\\data\\brand-kits\\kit-abc\\logo-${corner}.png`, url: `file:///C:/data/brand-kits/kit-abc/logo-${corner}.png`, name: `${corner}.png`,
  sizePercent: 12, marginPx: 40, opacity: 1, ...extra,
});
const now = new Date('2026-11-19T12:00:00Z');

test('a new kit gets a name that is not taken yet', () => {
  const first = createBrandKit('CA Daily English', [], 'kit-aaa', now);
  const second = createBrandKit('CA Daily English', [first], 'kit-bbb', now);
  assert.equal(first.name, 'CA Daily English');
  assert.equal(second.name, 'CA Daily English 2');
  assert.equal(createBrandKit('  ', [], 'kit-ccc', now).name, 'New brand kit');
});

test('a corner holds one logo: a second one replaces the first', () => {
  let kit = createBrandKit('Channel', [], 'kit-aaa', now);
  kit = setBrandLogo(kit, logo('top-right', { name: 'old.png' }), now);
  kit = setBrandLogo(kit, logo('top-left'), now);
  kit = setBrandLogo(kit, logo('top-right', { name: 'new.png' }), now);
  assert.deepEqual(kit.logos.map((entry) => `${entry.corner}:${entry.name}`), ['top-left:top-left.png', 'top-right:new.png']);
});

test('size, margin and opacity are kept inside their limits', () => {
  let kit = setBrandLogo(createBrandKit('Channel', [], 'kit-aaa', now), logo('top-left'), now);
  kit = updateBrandLogo(kit, 'top-left', { sizePercent: 500, marginPx: -20, opacity: 0 }, now);
  assert.deepEqual([kit.logos[0].sizePercent, kit.logos[0].marginPx, kit.logos[0].opacity], [60, 0, 0.05]);
  assert.equal(updateBrandLogo(kit, 'bottom-left', { sizePercent: 20 }, now), kit, 'an empty corner is left alone');
  assert.equal(removeBrandLogo(kit, 'top-left', now).logos.length, 0);
});

test('saved kits are cleaned: bad ids, duplicate corners and broken logos are dropped', () => {
  const kits = cleanBrandKits([
    { id: 'kit-aaa', name: 'Good', logos: [logo('bottom-right'), logo('top-left'), logo('top-left', { name: 'dup.png' }), { corner: 'middle', path: 'x', url: 'y' }, { corner: 'top-right' }] },
    { id: '../escape', name: 'Bad id', logos: [] },
    { id: 'kit-aaa', name: 'Same id again', logos: [] },
    'not a kit',
  ]);
  assert.equal(kits.length, 1);
  assert.deepEqual(kits[0].logos.map((entry) => entry.corner), ['top-left', 'bottom-right']);
  assert.equal(findBrandKit(kits, 'kit-aaa')?.name, 'Good');
  assert.equal(findBrandKit(kits, 'kit-zzz'), null);
  assert.equal(findBrandKit(kits, null), null);
  assert.deepEqual(cleanBrandKits(undefined), []);
});

test('a logo is placed from its corner by size and margin, scaled to the frame', () => {
  // 1920x1080: 12% wide = 230 px, margin 100 px.
  assert.deepEqual(placeBrandLogo({ corner: 'top-left', sizePercent: 12, marginPx: 100 }, 1920, 1080), { width: 230, margin: 100, x: 100, y: 100 });
  assert.deepEqual(placeBrandLogo({ corner: 'top-right', sizePercent: 12, marginPx: 100 }, 1920, 1080), { width: 230, margin: 100, x: 1590, y: 100 });
  assert.deepEqual(placeBrandLogo({ corner: 'bottom-right', sizePercent: 12, marginPx: 100 }, 1920, 1080, 80), { width: 230, margin: 100, x: 1590, y: 900 });
  // 4K: the same settings give twice the pixels, so it looks the same.
  assert.deepEqual(placeBrandLogo({ corner: 'top-left', sizePercent: 12, marginPx: 100 }, 3840, 2160), { width: 461, margin: 200, x: 200, y: 200 });
  // A vertical 1080x1920 frame: the margin follows the height, the width follows the width.
  assert.deepEqual(placeBrandLogo({ corner: 'bottom-left', sizePercent: 20, marginPx: 54 }, 1080, 1920, 100), { width: 216, margin: 96, x: 96, y: 1724 });
});

test('the export gets paths and a margin as a share of the frame height, never URLs', () => {
  const kit: BrandKit = setBrandLogo(createBrandKit('Channel', [], 'kit-aaa', now), logo('top-right', { marginPx: 108, opacity: 0.8, sizePercent: 15 }), now);
  assert.deepEqual(toExportLogos(kit), [{ path: logo('top-right').path, corner: 'top-right', scalePercent: 15, marginFraction: 0.1, opacity: 0.8 }]);
  assert.deepEqual(toExportLogos(null), []);
});

test('a kit can hold an opening and a closing clip, and the export gets their paths', () => {
  const clip = (name: string) => ({ path: `C:\\data\\brand-kits\\kit-aaa\\${name}`, url: `file:///C:/data/brand-kits/kit-aaa/${name}`, name });
  let kit = createBrandKit('Channel', [], 'kit-aaa', now);
  assert.deepEqual(toExportBrand(kit), { logos: [], introPath: null, outroPath: null });
  kit = setBrandClip(kit, 'intro', clip('intro.1.mp4'), now);
  kit = setBrandClip(kit, 'outro', clip('outro.1.mp4'), now);
  assert.equal(toExportBrand(kit).introPath, clip('intro.1.mp4').path);
  assert.equal(toExportBrand(kit).outroPath, clip('outro.1.mp4').path);
  kit = setBrandClip(kit, 'intro', null, now);
  assert.equal(kit.intro, undefined);
  assert.equal(cleanBrandKits([kit])[0].outro?.name, 'outro.1.mp4');
  assert.deepEqual(toExportBrand(null), { logos: [], introPath: null, outroPath: null });
});
