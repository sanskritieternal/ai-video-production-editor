const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { GlobalFonts } = require('@napi-rs/canvas');
const { resolveFfmpegPath } = require('./studio-render');
const { captionFontsDir, readManifest } = require('./caption-fonts');
const { promoFontsDir } = require('./promo-fonts');

/**
 * Noto Sans Devanagari in the captions fonts folder (APP-156): the same file the promo templates draw their Hindi text with, copied next to the caption
 * fonts so the ass filter (libass), given that folder as fontsdir, can draw a Hindi caption in it by name. Checked with the real ffmpeg: the copy is
 * the same file as the promo's, and libass finds it in the folder (a line asked for in this family looks different with the folder than without it).
 * libass does not pick the font by itself for a Hindi line in a look whose own font has no Devanagari letters: measured 2026-12-03 on a computer that has
 * Devanagari fonts, the picture was the same with and without the copy (libass fell back to the system's font). So since APP-262 a Hindi line asks for the
 * family by name, as the Arabic lines do (captionStylesAss.ts); that is checked, look by look, in caption-devanagari-lines.test.js.
 */

const FFMPEG = resolveFfmpegPath();
const FAMILY = 'Noto Sans Devanagari';
const FILE = 'NotoSansDevanagari-Variable.ttf';
const captionsDir = captionFontsDir({ resourcesPath: '' });
const promoDir = promoFontsDir({ resourcesPath: '' });
const sha = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const W = 1080;
const H = 400;
const dirs = [];
test.after(() => { for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true }); });

const ass = (text) => `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,110,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,20,20,20,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,0:00:03.00,Default,,0,0,0,,{\\fn${FAMILY}}${text}
`;

/** A frame with the Hindi `text` burned in by the ass filter; `withFont` says whether the font file is in the fonts folder libass is given. */
const frame = (text, withFont) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caption-deva-'));
  dirs.push(dir);
  fs.cpSync(captionsDir, path.join(dir, 'fonts'), { recursive: true });
  if (!withFont) fs.rmSync(path.join(dir, 'fonts', FILE));
  fs.writeFileSync(path.join(dir, 'c.ass'), ass(text));
  const r = spawnSync(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=0x303030:s=${W}x${H}:d=3:r=10`, '-vf', 'ass=c.ass:fontsdir=fonts', '-ss', '0.5', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { cwd: dir, maxBuffer: W * H * 3 + 1024 });
  assert.equal(r.status, 0, String(r.stderr));
  return r.stdout;
};
const differing = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) > 40) n += 1; return n; };
const ink = (raw) => { let n = 0; for (let i = 0; i < raw.length; i += 3) if (raw[i] > 150) n += 1; return n; };

test('the captions fonts folder holds Noto Sans Devanagari: the same file as the promo templates use, listed in the manifest with its licence', () => {
  assert.ok(captionsDir && promoDir);
  const entry = readManifest(captionsDir).fonts.find((font) => font.family === FAMILY);
  assert.ok(entry, 'listed in the manifest');
  assert.equal(entry.file, FILE);
  assert.equal(sha(path.join(captionsDir, FILE)), sha(path.join(promoDir, FILE)), 'a byte-for-byte copy of the promo font');
  assert.equal(entry.sha256, sha(path.join(captionsDir, FILE)));
  assert.ok(fs.existsSync(path.join(captionsDir, entry.licenceFile)));
  // The caption picker only receives the fonts whose "covers" starts with Latin (electron/caption-fonts-ipc.js); this one must not be sent to a tile.
  assert.ok(!/^Latin/.test(entry.covers), `covers "${entry.covers}" would be sent to the picker's tiles`);
});

test('libass finds the font in the folder: a Hindi caption asked for in the family looks different with the folder than without the file, and the words are letters', { skip: GlobalFonts.families.some((entry) => entry.family === FAMILY) ? 'this computer has a font of that name of its own' : false }, () => {
  const text = 'आइए साथ काम करें';
  const found = frame(text, true);
  const missing = frame(text, false);
  assert.ok(ink(found) > 1000, 'the line drew letters');
  assert.ok(differing(found, missing) > 2000, 'the picture is the same with and without the file: libass did not use the font from the folder');
  // Letters, not the same empty box for every letter: another word of the same length looks different.
  assert.ok(differing(found, frame('कखगघ चछजझ टठडढ तथदध', true)) > 2000);
});
