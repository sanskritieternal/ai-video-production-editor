// APP-156: the Devanagari font bundled for the promo templates (resources/fonts/promo). The canvas module the export draws with does not look for another
// font when the first one lacks a letter, so a Hindi text drew as empty boxes on a computer without a Devanagari font of the kind the font stack named. These
// tests check that the file is the one the manifest records, that it is licensed and packaged, that the export registers it, and that Hindi draws as letters
// with it and as boxes without it (the premise of the fix).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const { readManifest } = require('./caption-fonts');
const { promoFontsDir, verifyPromoFonts, registerPromoFonts } = require('./promo-fonts');
const { PROMO_FONT } = require('../src/promo/promoRender.ts');

const ROOT = path.join(__dirname, '..');
const FAMILY = 'Noto Sans Devanagari';
const dir = promoFontsDir({ resourcesPath: '' });

test('the bundled promo font is there: the size and SHA-256 the manifest records, a TrueType file, its licence, from the same source as the caption fonts', () => {
  assert.ok(dir, 'the fonts folder is found in a source checkout');
  assert.deepEqual(verifyPromoFonts(dir), []);
  const manifest = readManifest(dir);
  assert.equal(manifest.fonts.length, 1);
  const [font] = manifest.fonts;
  assert.equal(font.family, FAMILY);
  assert.ok(font.size < 1024 * 1024, 'under 1 MB');
  assert.equal(fs.readFileSync(path.join(dir, font.file)).subarray(0, 4).toString('hex'), '00010000', 'a TrueType file');
  assert.match(fs.readFileSync(path.join(dir, font.licenceFile), 'utf8'), /SIL OPEN FONT LICENSE Version 1\.1/);
  assert.match(font.source, /^https:\/\/github\.com\/google\/fonts\/tree\/main\/ofl\//);
  assert.ok(!/[\[\]]/.test(font.file), 'no square brackets in a file name (glob-safe)');
});

test('the NOTICE file names the font, and the packaging puts the folder outside app.asar (the canvas module reads the file by its path)', () => {
  assert.match(fs.readFileSync(path.join(ROOT, 'NOTICE'), 'utf8'), /Promo font[\s\S]*Noto Sans Devanagari/);
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.ok(pkg.build.extraResources.some((entry) => entry.from === 'resources/fonts' && entry.to === 'fonts'), 'resources/fonts goes to <resources>/fonts');
  assert.ok(!(pkg.build.files || []).some((pattern) => /resources\/fonts/.test(pattern)), 'not inside the archive');
});

test('a changed or removed font file is reported, and in the packaged app the folder is <resources>/fonts/promo, never a path inside app.asar', () => {
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-fonts-'));
  const packaged = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-resources-'));
  try {
    fs.cpSync(dir, copy, { recursive: true });
    assert.deepEqual(verifyPromoFonts(copy), []);
    fs.appendFileSync(path.join(copy, 'NotoSansDevanagari-Variable.ttf'), 'x');
    assert.match(verifyPromoFonts(copy).join(' | '), /NotoSansDevanagari-Variable\.ttf does not match its SHA-256/);
    fs.rmSync(path.join(copy, 'NotoSansDevanagari-Variable.ttf'));
    assert.match(verifyPromoFonts(copy).join(' | '), /NotoSansDevanagari-Variable\.ttf is missing/);
    assert.equal(verifyPromoFonts(path.join(copy, 'nowhere')).length, 1);
    fs.mkdirSync(path.join(packaged, 'fonts'), { recursive: true });
    fs.cpSync(dir, path.join(packaged, 'fonts', 'promo'), { recursive: true });
    assert.equal(promoFontsDir({ resourcesPath: packaged }), path.join(packaged, 'fonts', 'promo'));
    assert.notEqual(promoFontsDir({ resourcesPath: path.join(packaged, 'app.asar') }), path.join(packaged, 'app.asar', 'fonts', 'promo'));
  } finally {
    fs.rmSync(copy, { recursive: true, force: true });
    fs.rmSync(packaged, { recursive: true, force: true });
  }
});

test('registering gives the canvas module the font once, and a missing folder, a missing file or a canvas module without fonts is not an error', () => {
  const calls = [];
  const fake = { GlobalFonts: { has: () => false, registerFromPath: (file, family) => { calls.push([path.basename(file), family]); return true; } } };
  assert.deepEqual(registerPromoFonts({ canvasApi: fake, dir }), [FAMILY]);
  assert.deepEqual(registerPromoFonts({ canvasApi: fake, dir }), [FAMILY], 'a second call still reports the family');
  assert.deepEqual(calls, [['NotoSansDevanagari-Variable.ttf', FAMILY]], 'and gives the registry the file once');
  assert.deepEqual(registerPromoFonts({ canvasApi: fake, dir: path.join(os.tmpdir(), 'no-such-promo-fonts') }), [], 'a folder that is not there');
  assert.deepEqual(registerPromoFonts({ canvasApi: {}, dir }), [], 'a canvas module without fonts');
  const broken = { GlobalFonts: { has: () => false, registerFromPath: () => { throw new Error('bad file'); } } };
  assert.deepEqual(registerPromoFonts({ canvasApi: broken, dir }), [], 'a file the canvas module refuses');
  assert.deepEqual(registerPromoFonts({ canvasApi: fake, dir: null }), [], 'no folder');
});

test('the real canvas module has the font after registering', () => {
  assert.deepEqual(registerPromoFonts({ dir }), [FAMILY]);
  assert.ok(GlobalFonts.has(FAMILY));
  assert.deepEqual(registerPromoFonts({ dir }), [FAMILY], 'again, without trouble');
});

const ink = (stack, text) => {
  const canvas = createCanvas(700, 170);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 700, 170);
  ctx.fillStyle = '#000000';
  ctx.font = `700 90px ${stack}`;
  ctx.fillText(text, 10, 120);
  return Buffer.from(ctx.getImageData(0, 0, 700, 170).data.buffer);
};

test('Hindi draws as letters with the bundled font alone, and as the same empty box for every letter with a font that has none (the bug the font fixes)', () => {
  registerPromoFonts({ dir });
  const first = 'कखगघ';
  const second = 'चछजझ';
  assert.ok(!ink(`"${FAMILY}"`, first).equals(ink(`"${FAMILY}"`, second)), 'different letters draw differently');
  assert.ok(!ink(`"${FAMILY}"`, first).equals(ink(`"${FAMILY}"`, '')), 'and they draw something');
  // A family that no computer has: on Windows (where the bug was seen) the canvas module has nothing for Devanagari, so every letter is the same empty box.
  // Another system may find a font for the letters itself, so the premise is only asserted where it was seen.
  if (process.platform === 'win32') assert.ok(ink('"No Such Font Anywhere"', first).equals(ink('"No Such Font Anywhere"', second)), 'without a font for the letters they all draw alike');
});

test('the font stack of the promos names the bundled font right after the first Latin font, before the fonts of the system', () => {
  const names = PROMO_FONT.split(',').map((name) => name.trim().replace(/^"|"$/g, ''));
  assert.equal(names[0], 'Segoe UI');
  assert.equal(names[1], FAMILY);
  assert.ok(names.indexOf('Nirmala UI') > 1 && names.indexOf('Kohinoor Devanagari') > 1, 'the system fonts stay as a fallback');
});

test('the preview loads the same file under the same family name, with the one weight the canvas module of the export draws (so both break lines alike)', () => {
  const source = fs.readFileSync(path.join(ROOT, 'src', 'promo', 'promoFonts.ts'), 'utf8');
  const [font] = readManifest(dir).fonts;
  assert.ok(source.includes(`resources/fonts/promo/${font.file}`), 'the same file');
  assert.ok(source.includes(`PROMO_DEVANAGARI_FAMILY = '${font.family}'`), 'the same family name');
  assert.match(source, /weight: '400'/);
});
