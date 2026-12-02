const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { formatCaptions } = require('../src/services/voiceTiming.ts');
const { getCaptionStyle } = require('../src/captionStyles/captionStyles.ts');
const { withLineMeasures } = require('../src/captionStyles/measuredCaptions.ts');
const { captionLineMeasurer } = require('./caption-measure');
const { measureLines, readStandInFonts } = require('./caption-fonts-ipc');
const { captionFontsDir } = require('./caption-fonts');

/**
 * The Voice page makes its caption files in the page, which cannot read font files, so a rounded look's lines are measured by the main process
 * in one batch (captionFonts:measure) and the file is built a second time with the answers (src/captionStyles/measuredCaptions.ts). Checked:
 * the batch answers like the Export render's own measurer, a bad ask is refused, the file built through the bridge is the one built directly
 * with the measurer, and every way the bridge can fail leaves the file the old way (a square box), never a broken file.
 */

const hasSegoe = fs.existsSync('C:\\Windows\\Fonts\\segoeuib.ttf');
const WORDS = 'Morning habits make the day easier'.split(' ').map((text, i) => ({ text, start: i * 0.3, end: i * 0.3 + 0.28 }));
const URDU = 'صبح کی عادتیں دن کو آسان'.split(' ').map((text, i) => ({ text, start: i * 0.3, end: i * 0.3 + 0.28 }));
const make = (id, measureLine, words = WORDS) => formatCaptions(words, 'ass', { width: 1080, height: 1920, style: getCaptionStyle(id), title: 't', ...(measureLine ? { measureLine } : {}) });
const bridgeOf = (measure = captionLineMeasurer()) => {
  const calls = [];
  return { calls, measure: async (lines) => { calls.push(lines); return { ok: true, metrics: measureLines(lines, measure) }; } };
};

test('the batch answers like the measurer, in order, and refuses a bad ask with null', { skip: !hasSegoe }, () => {
  const direct = captionLineMeasurer();
  const asks = [
    { text: 'Morning habits', family: 'Segoe UI', bold: true, italic: false, size: 60 },
    { text: 'x'.repeat(401), family: 'Segoe UI', bold: true, italic: false, size: 60 },
    { text: 'Hello', family: 'Segoe UI', bold: false, italic: false, size: 4 },
    { text: 'Hello', family: 'No Such Font', bold: false, italic: false, size: 60 },
    null,
  ];
  const answers = measureLines(asks);
  assert.deepEqual(answers[0], direct('Morning habits', { family: 'Segoe UI', bold: true, italic: false, size: 60 }));
  assert.ok(answers[0].width > 100);
  assert.deepEqual(answers.slice(1), [null, null, null, null]);
  assert.throws(() => measureLines('nope'), /Too many lines/);
  assert.throws(() => measureLines(new Array(5001).fill({ text: 'a', family: 'Segoe UI', size: 60 })), /Too many lines/);
});

test('the stand-in fonts for the picker tiles are the five Latin ones, with their bytes', () => {
  const fonts = readStandInFonts({ dir: captionFontsDir({ resourcesPath: '' }) });
  assert.deepEqual(fonts.map((font) => font.family).sort(), ['Bebas Neue', 'Comic Neue', 'Courier Prime', 'Kalam', 'Lora']);
  for (const font of fonts) assert.ok(Buffer.isBuffer(font.bytes) && font.bytes.length > 20000, font.family);
  assert.deepEqual(readStandInFonts({ dir: null }), []);
});

test('Pebble through the bridge is the same file as built directly with the measurer, with the drawn rounded box', { skip: !hasSegoe }, async () => {
  const bridge = bridgeOf();
  const viaBridge = await withLineMeasures((measureLine) => make('pebble', measureLine), bridge);
  assert.equal(viaBridge, make('pebble', captionLineMeasurer()));
  assert.match(viaBridge, /Style: Rounded,/);
  assert.match(viaBridge, /\\p1/);
  assert.equal(bridge.calls.length, 1, 'one batch for the whole file, not one call per line');
  assert.ok(bridge.calls[0].length >= 1 && bridge.calls[0].every((ask) => ask.family === 'Segoe UI'));
});

test('a look with nothing to measure never asks the main process, and an Urdu line keeps the square box', { skip: !hasSegoe }, async () => {
  const bridge = bridgeOf();
  const plain = await withLineMeasures((measureLine) => make('clean-white', measureLine), bridge);
  assert.equal(plain, make('clean-white'));
  assert.equal(bridge.calls.length, 0);
  const urdu = await withLineMeasures((measureLine) => make('pebble', measureLine, URDU), bridgeOf());
  assert.ok(!/\\p1/.test(urdu), 'no drawn box for a right-to-left line');
});

test('without the desktop bridge, when it throws, says not ok, or measures nothing, the file is the old one with a square box', async () => {
  const old = make('pebble');
  assert.equal(await withLineMeasures((measureLine) => make('pebble', measureLine), undefined), old);
  assert.equal(await withLineMeasures((measureLine) => make('pebble', measureLine), {}), old);
  assert.equal(await withLineMeasures((measureLine) => make('pebble', measureLine), { measure: async () => { throw new Error('gone'); } }), old);
  assert.equal(await withLineMeasures((measureLine) => make('pebble', measureLine), { measure: async () => ({ ok: false, error: 'no' }) }), old);
  assert.equal(await withLineMeasures((measureLine) => make('pebble', measureLine), { measure: async (lines) => ({ ok: true, metrics: lines.slice(1).map(() => null) }) }), old, 'a wrong number of answers');
  assert.equal(await withLineMeasures((measureLine) => make('pebble', measureLine), { measure: async (lines) => ({ ok: true, metrics: lines.map(() => null) }) }), old, 'no font file here');
  assert.ok(!/Rounded/.test(old));
});

test('a stand-in look measured for the Voice page is measured in its Windows font, since the file travels without the bundled fonts', { skip: !hasSegoe }, async () => {
  const bridge = bridgeOf();
  await withLineMeasures((measureLine) => make('pen-note', measureLine), bridge);
  assert.ok(bridge.calls.length === 1 && bridge.calls[0].every((ask) => ask.family === 'Segoe Print'), JSON.stringify(bridge.calls[0] && bridge.calls[0][0]));
});
