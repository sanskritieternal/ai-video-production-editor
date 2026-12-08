import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PRODUCTION_FORMATS, getProductionFormat } from './productionFormats.ts';
import { formatSuggestionLines } from './productionFormatHints.ts';
import { COLOR_WHEEL_PRESETS } from '../utils/colorWheels.ts';

test('every production format has a typical shot length the Project hub can show (C-007)', () => {
  for (const format of PRODUCTION_FORMATS) {
    assert.ok(Number.isFinite(format.shotDuration) && format.shotDuration > 0 && format.shotDuration <= 30, format.id);
    assert.equal(getProductionFormat(format.id).shotDuration, format.shotDuration);
  }
});

// B-032: a format field nothing reads looks smarter than it is. Every field must have a reader outside this data file and the tests.
const sourceFiles = (dir: URL): URL[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const child = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
  if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sourceFiles(child);
  return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && entry.name !== 'productionFormats.ts' ? [child] : [];
});

test('every production format field is read somewhere in the app (B-032)', () => {
  const sources = sourceFiles(new URL('../', import.meta.url)).map((url) => readFileSync(url, 'utf8'));
  const fields = new Set(PRODUCTION_FORMATS.flatMap((format) => Object.keys(format)));
  assert.deepEqual([...fields].sort(), [
    'aspectRatio', 'colorPresetId', 'description', 'emphasisPhases', 'id', 'label', 'lookSuffix', 'preferredImageModels',
    'preferredVideoModels', 'shotDuration', 'tagline', 'tips', 'videoAspectRatio',
  ], 'a new or removed field is a decision: give it a reader, then list it here');
  for (const field of fields) {
    assert.ok(sources.some((source) => new RegExp(`\\.${field}\\b`).test(source)), `nothing reads the production format field "${field}": use it or remove it`);
  }
  for (const format of PRODUCTION_FORMATS) {
    for (const field of fields) assert.ok(field in format || field === 'colorPresetId', `${format.id} lacks ${field}`);
  }
});

test('the colour grade and engines a format suggests are real, and the Project hub shows them without changing any setting', () => {
  for (const format of PRODUCTION_FORMATS) {
    if (format.colorPresetId) assert.ok(COLOR_WHEEL_PRESETS.some((preset) => preset.id === format.colorPresetId), `${format.id} colour grade ${format.colorPresetId}`);
    assert.ok(format.preferredImageModels.length > 0 && format.preferredVideoModels.length > 0, format.id);
    const lines = formatSuggestionLines(format);
    assert.ok(lines.length >= 2 && lines.every((line) => line.endsWith('.')), format.id);
    assert.ok(lines.some((line) => line.startsWith('Image engines')) && lines.some((line) => line.startsWith('Video engines')), format.id);
  }
  const feature = formatSuggestionLines(getProductionFormat('feature'));
  assert.match(feature[0], /^Colour grade to start from on the Color page: Warm Film\.$/);
  assert.deepEqual(formatSuggestionLines({ preferredImageModels: [], preferredVideoModels: [] }), []);
});

test('architecture walkthrough, travel and devotional are production formats with their own defaults (audit C-014)', () => {
  for (const id of ['arch-viz', 'travel', 'devotional']) {
    const format = PRODUCTION_FORMATS.find((item) => item.id === id);
    assert.ok(format, id);
    assert.ok(format.lookSuffix.length > 20 && format.tips.length >= 1 && format.preferredImageModels.length >= 1, id);
    assert.equal(getProductionFormat(id).id, id);
  }
  assert.match(getProductionFormat('arch-viz').lookSuffix, /no people/);
});
