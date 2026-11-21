import test from 'node:test';
import assert from 'node:assert/strict';
import { clearBatchFailure, getBatchFailure, resetBatchFailuresForTest, setBatchFailures } from './batchFailures.ts';

test('a page\'s failed items are marked with their reasons', () => {
  resetBatchFailuresForTest();
  setBatchFailures('filming', [{ id: '3', error: 'Provider returned HTTP 500' }, { id: '7' }]);
  assert.equal(getBatchFailure('filming', '3'), 'Provider returned HTTP 500');
  assert.equal(getBatchFailure('filming', '7'), 'No reason was reported.');
  assert.equal(getBatchFailure('filming', '4'), null);
  assert.equal(getBatchFailure('storyboard', '3'), null, 'another page is not affected');
});

test('a new batch replaces the marks of its own page only', () => {
  resetBatchFailuresForTest();
  setBatchFailures('filming', [{ id: '3', error: 'a' }]);
  setBatchFailures('concept', [{ id: 'ref-1', error: 'b' }]);
  setBatchFailures('filming', [{ id: '9', error: 'c' }]);
  assert.equal(getBatchFailure('filming', '3'), null);
  assert.equal(getBatchFailure('filming', '9'), 'c');
  assert.equal(getBatchFailure('concept', 'ref-1'), 'b');
  setBatchFailures('filming', []);
  assert.equal(getBatchFailure('filming', '9'), null);
});

test('one mark can be cleared when the item is made again', () => {
  resetBatchFailuresForTest();
  setBatchFailures('storyboard', [{ id: '1', error: 'x' }, { id: '2', error: 'y' }]);
  clearBatchFailure('storyboard', '1');
  assert.equal(getBatchFailure('storyboard', '1'), null);
  assert.equal(getBatchFailure('storyboard', '2'), 'y');
});
