import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldReportHeap } from './healthProbe.ts';

test('APP-925: the memory line appears for a large page and for a big jump, and stays quiet otherwise', () => {
  assert.equal(shouldReportHeap(200, 0), false);
  assert.equal(shouldReportHeap(450, 0), true);
  assert.equal(shouldReportHeap(500, 450), false);
  assert.equal(shouldReportHeap(800, 450), true);
});
