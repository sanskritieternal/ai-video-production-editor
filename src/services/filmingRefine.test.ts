import test from 'node:test';
import assert from 'node:assert/strict';
import { FILMING_SELF_REFINE_MAX_FILMS, selfRefineBatchWarning } from './filmingRefine.ts';

test('the batch dialog warns about extra films when self-refine is on', () => {
  const warning = selfRefineBatchWarning(true, 28);
  assert.match(warning, /Self-refine is on/);
  assert.match(warning, /up to 3 films per shot/);
  assert.match(warning, /up to 84 films for these 28/);
  assert.match(warning, /Gemini review/);
  assert.equal(FILMING_SELF_REFINE_MAX_FILMS, 3);
});

test('no warning when self-refine is off or there is nothing to film', () => {
  assert.equal(selfRefineBatchWarning(false, 28), '');
  assert.equal(selfRefineBatchWarning(true, 0), '');
});
