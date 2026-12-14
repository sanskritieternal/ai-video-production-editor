import test from 'node:test';
import assert from 'node:assert/strict';
import { nextTabIndex, TABBABLE_SELECTOR } from './focusTrap.ts';

test('Tab on the last element goes to the first, Shift+Tab on the first goes to the last', () => {
  assert.equal(nextTabIndex(4, 3, false), 0);
  assert.equal(nextTabIndex(4, 0, true), 3);
});

test('Tab in the middle is left to the browser', () => {
  assert.equal(nextTabIndex(4, 1, false), null);
  assert.equal(nextTabIndex(4, 2, true), null);
  assert.equal(nextTabIndex(4, 0, false), null);
  assert.equal(nextTabIndex(4, 3, true), null);
});

test('focus outside the dialog is pulled in at the matching end', () => {
  assert.equal(nextTabIndex(4, -1, false), 0);
  assert.equal(nextTabIndex(4, -1, true), 3);
  assert.equal(nextTabIndex(4, 9, false), 0);
});

test('a dialog with one element keeps Tab on it, one with none keeps focus on the dialog', () => {
  assert.equal(nextTabIndex(1, 0, false), 0);
  assert.equal(nextTabIndex(1, 0, true), 0);
  assert.equal(nextTabIndex(0, -1, false), -1);
});

test('the selector skips disabled controls and negative tab stops', () => {
  assert.match(TABBABLE_SELECTOR, /button:not\(\[disabled\]\)/);
  assert.match(TABBABLE_SELECTOR, /\[tabindex\]:not\(\[tabindex="-1"\]\)/);
});
