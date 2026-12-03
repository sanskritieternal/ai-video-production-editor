const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { captionFontsDir, verifyCaptionFonts, captionFontFamilies, readManifest } = require('./caption-fonts');

const ROOT = path.join(__dirname, '..');

test('the bundled caption fonts are all there, each the size and SHA-256 the manifest records, each with its licence', () => {
  const dir = captionFontsDir({ resourcesPath: '' });
  assert.ok(dir, 'the fonts folder is found in a source checkout');
  assert.deepEqual(verifyCaptionFonts(dir), []);
  const manifest = readManifest(dir);
  assert.equal(manifest.fonts.length, 8);
  assert.ok(manifest.fonts.reduce((sum, font) => sum + font.size, 0) < 3 * 1024 * 1024, 'about 2.4 MB in all (1.8 MB of caption fonts and the 0.6 MB Devanagari font)');
  for (const font of manifest.fonts) {
    const head = fs.readFileSync(path.join(dir, font.file)).subarray(0, 4).toString('hex');
    assert.equal(head, '00010000', `${font.file} is a TrueType file`);
    const licence = fs.readFileSync(path.join(dir, font.licenceFile), 'utf8');
    assert.match(licence, /SIL OPEN FONT LICENSE Version 1\.1/, font.file);
    assert.match(font.source, /^https:\/\/github\.com\/google\/fonts\/tree\/main\/ofl\//);
    assert.ok(!/[\[\]]/.test(font.file), 'no square brackets in a file name (glob-safe)');
  }
});

test('the NOTICE file names every bundled family, and the packaging puts the folder outside app.asar', () => {
  const notice = fs.readFileSync(path.join(ROOT, 'NOTICE'), 'utf8');
  assert.match(notice, /Caption fonts/);
  for (const family of ['Bebas Neue', 'Lora', 'Comic Neue', 'Kalam', 'Courier Prime', 'Noto Naskh Arabic', 'Noto Nastaliq Urdu', 'Noto Sans Devanagari']) assert.ok(notice.includes(family), family);
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.deepEqual(pkg.build.extraResources, [{ from: 'resources/fonts', to: 'fonts' }]);
  assert.ok(!(pkg.build.files || []).some((pattern) => /resources\/fonts/.test(pattern)), 'not inside the archive');
});

test('a changed, removed or unlicensed font is reported; an asar path is never offered to ffmpeg', () => {
  const src = captionFontsDir({ resourcesPath: '' });
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-fonts-'));
  fs.cpSync(src, copy, { recursive: true });
  assert.deepEqual(verifyCaptionFonts(copy), []);
  fs.appendFileSync(path.join(copy, 'BebasNeue-Regular.ttf'), 'x');
  fs.rmSync(path.join(copy, 'Kalam-Regular.ttf'));
  fs.rmSync(path.join(copy, 'licenses', 'lora-OFL.txt'));
  const problems = verifyCaptionFonts(copy).join(' | ');
  assert.match(problems, /BebasNeue-Regular\.ttf is \d+ bytes/);
  assert.match(problems, /BebasNeue-Regular\.ttf does not match its SHA-256/);
  assert.match(problems, /Kalam-Regular\.ttf is missing/);
  assert.match(problems, /Lora-Variable\.ttf has no licence file/);
  assert.deepEqual(verifyCaptionFonts(path.join(copy, 'nowhere')).length, 1);
  // In the packaged app the folder is <resources>/fonts/captions; a path inside an archive is skipped.
  const packaged = fs.mkdtempSync(path.join(os.tmpdir(), 'resources-'));
  fs.mkdirSync(path.join(packaged, 'fonts'), { recursive: true });
  fs.cpSync(src, path.join(packaged, 'fonts', 'captions'), { recursive: true });
  assert.equal(captionFontsDir({ resourcesPath: packaged }), path.join(packaged, 'fonts', 'captions'));
  assert.equal(captionFontsDir({ resourcesPath: path.join(packaged, 'app.asar') }) === path.join(packaged, 'app.asar', 'fonts', 'captions'), false);
  assert.deepEqual(captionFontFamilies(src).sort(), ['Bebas Neue', 'Comic Neue', 'Courier Prime', 'Kalam', 'Lora', 'Noto Naskh Arabic', 'Noto Nastaliq Urdu', 'Noto Sans Devanagari']);
  fs.rmSync(copy, { recursive: true, force: true });
  fs.rmSync(packaged, { recursive: true, force: true });
});
