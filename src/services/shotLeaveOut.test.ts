import test from 'node:test';
import assert from 'node:assert/strict';

import { leaveOutItems, leaveOutLine } from './shotLeaveOut.ts';

test('a leave-out text becomes things: split, trimmed, a leading "no" or "without" dropped, repeats removed (APP-248)', () => {
  assert.deepEqual(leaveOutItems('text, a logo'), ['text', 'a logo']);
  assert.deepEqual(leaveOutItems('no text, no logo'), ['text', 'logo']);
  assert.deepEqual(leaveOutItems('Without people; avoid hands.\nDo not show a clock'), ['people', 'hands', 'show a clock']);
  assert.deepEqual(leaveOutItems('Text, text, TEXT.'), ['Text']);
  assert.deepEqual(leaveOutItems('  ,  ; '), []);
  assert.deepEqual(leaveOutItems(undefined), []);
  assert.deepEqual(leaveOutItems(null), []);
  // A word that only starts like a negation is kept whole.
  assert.deepEqual(leaveOutItems('nothing, notebook, nobody'), ['nothing', 'notebook', 'nobody']);
});

test('the line added to the picture prompt reads "Do not include: ..." and is empty when nothing is left out', () => {
  assert.equal(leaveOutLine('no text, no logo'), 'Do not include: text, logo.');
  assert.equal(leaveOutLine('a second person'), 'Do not include: a second person.');
  assert.equal(leaveOutLine(''), '');
  assert.equal(leaveOutLine(undefined), '');
});
