import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTION_FORMATS, getProductionFormat } from './productionFormats.ts';

test('every production format has a typical shot length the Project hub can show (C-007)', () => {
  for (const format of PRODUCTION_FORMATS) {
    assert.ok(Number.isFinite(format.shotDuration) && format.shotDuration > 0 && format.shotDuration <= 30, format.id);
    assert.equal(getProductionFormat(format.id).shotDuration, format.shotDuration);
  }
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
