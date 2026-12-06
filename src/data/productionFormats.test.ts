import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTION_FORMATS, getProductionFormat } from './productionFormats.ts';

test('every production format has a typical shot length the Project hub can show (C-007)', () => {
  for (const format of PRODUCTION_FORMATS) {
    assert.ok(Number.isFinite(format.shotDuration) && format.shotDuration > 0 && format.shotDuration <= 30, format.id);
    assert.equal(getProductionFormat(format.id).shotDuration, format.shotDuration);
  }
});
