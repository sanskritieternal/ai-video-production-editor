import test from 'node:test';
import assert from 'node:assert/strict';
import { GRID_WINDOW_THRESHOLD, visibleGridWindow } from './gridWindow.ts';

test('a short grid is rendered in full', () => {
  assert.deepEqual(visibleGridWindow(GRID_WINDOW_THRESHOLD, 4, 200, 5000, 800), { start: 0, end: GRID_WINDOW_THRESHOLD, padTop: 0, padBottom: 0 });
  assert.deepEqual(visibleGridWindow(1000, 0, 200, 0, 800), { start: 0, end: 1000, padTop: 0, padBottom: 0 });
});

test('a long grid renders whole rows near the view and keeps its total height', () => {
  const total = 5000; const columns = 5; const row = 230;
  const top = visibleGridWindow(total, columns, row, 0, 800);
  assert.equal(top.start, 0);
  assert.equal(top.padTop, 0);
  assert.ok(top.end - top.start <= columns * (Math.ceil(800 / row) + 3));
  assert.equal(top.end % columns, 0);
  const mid = visibleGridWindow(total, columns, row, row * 400, 800);
  assert.equal(mid.start % columns, 0);
  assert.ok(mid.start <= 400 * columns && mid.end >= 404 * columns);
  assert.equal(mid.padTop + Math.ceil((mid.end - mid.start) / columns) * row + mid.padBottom, Math.ceil(total / columns) * row);
  const bottom = visibleGridWindow(total, columns, row, row * 5000, 800);
  assert.equal(bottom.end, total);
  assert.equal(bottom.padBottom, 0);
  assert.ok(bottom.end > bottom.start);
});

test('odd sizes never give an empty or negative window', () => {
  for (const [total, cols, scroll, vp] of [[1003, 7, -50, 0], [1003, 7, 1e9, 10], [121, 3, 0, 1]] as const) {
    const w = visibleGridWindow(total, cols, 100, scroll, vp);
    assert.ok(w.end > w.start && w.start >= 0 && w.end <= total && w.padTop >= 0 && w.padBottom >= 0, JSON.stringify(w));
  }
});
