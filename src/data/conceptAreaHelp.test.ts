import test from 'node:test';
import assert from 'node:assert/strict';
import { CONCEPT_AREA_HELP } from './conceptAreaHelp.ts';

test('every Concept area says what to add, how it is used and when to skip it', () => {
  assert.deepEqual(Object.keys(CONCEPT_AREA_HELP).sort(), ['branding', 'characters', 'environments', 'props']);
  for (const [area, help] of Object.entries(CONCEPT_AREA_HELP)) {
    assert.ok(help.summary.length > 20 && help.summary.length < 130, `${area}: summary fits on one line`);
    assert.ok(help.add.length >= 2, `${area}: what to add`);
    assert.ok(help.used.length >= 1, `${area}: how it is used`);
    assert.ok(help.skip.length > 20, `${area}: when to skip`);
  }
});

test('Products and Props point at each other, and Products points at Brand Kit', () => {
  assert.match(CONCEPT_AREA_HELP.branding.skip, /Props/);
  assert.match(CONCEPT_AREA_HELP.props.skip, /Products/);
  assert.match(CONCEPT_AREA_HELP.branding.add.join(' '), /Brand Kit/);
});
