import test from 'node:test';
import assert from 'node:assert/strict';
import { ROW_WINDOW_THRESHOLD, visibleRowWindow } from './rowWindow.ts';

test('a short table is rendered in full', () => {
  assert.deepEqual(visibleRowWindow(ROW_WINDOW_THRESHOLD, 500, 600), { start: 0, end: ROW_WINDOW_THRESHOLD, spaceAbove: 0, spaceBelow: 0 });
  assert.deepEqual(visibleRowWindow(0, 0, 600), { start: 0, end: 0, spaceAbove: 0, spaceBelow: 0 });
});

test('a long table renders the visible rows plus a margin, and the spacers keep the total height', () => {
  const total = 5000;
  const top = visibleRowWindow(total, 0, 600);
  assert.equal(top.start, 0);
  assert.ok(top.end - top.start <= 6 + 12 + 2, `at the top ${top.end - top.start} rows exist`);
  assert.equal(top.spaceAbove, 0);
  const middle = visibleRowWindow(total, 112 * 2000, 600);
  assert.ok(middle.start <= 2000 && middle.end >= 2005);
  assert.ok(middle.end - middle.start < 40);
  assert.equal(middle.spaceAbove + (middle.end - middle.start) * 112 + middle.spaceBelow, total * 112);
  const bottom = visibleRowWindow(total, 112 * 4990, 600);
  assert.equal(bottom.end, total);
  assert.equal(bottom.spaceBelow, 0);
});

test('a scroll position past the end or a tiny viewport never gives an empty or negative window', () => {
  const past = visibleRowWindow(1000, 10_000_000, 600);
  assert.ok(past.end > past.start && past.start >= 0 && past.end <= 1000 && past.spaceBelow >= 0);
  const tiny = visibleRowWindow(1000, -5, 0);
  assert.ok(tiny.end > tiny.start);
});
