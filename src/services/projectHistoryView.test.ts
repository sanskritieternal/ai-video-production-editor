import test from 'node:test';
import assert from 'node:assert/strict';
import { describeHistoryEntry, describeHistoryReason, describeHistorySize } from './projectHistoryView.ts';

test('known reasons read as plain sentences, unknown ones are made readable, empty falls back', () => {
  assert.equal(describeHistoryReason('auto'), 'Saved copy');
  assert.equal(describeHistoryReason('before-import'), 'Before an import');
  assert.equal(describeHistoryReason('before-restore'), 'Before a restore');
  assert.equal(describeHistoryReason('live-check'), 'Live check');
  assert.equal(describeHistoryReason(''), 'Saved copy');
});

test('sizes are short and never show NaN', () => {
  assert.equal(describeHistorySize(512), '512 B');
  assert.equal(describeHistorySize(2048), '2 KB');
  assert.equal(describeHistorySize(5 * 1024 * 1024), '5.0 MB');
  assert.equal(describeHistorySize(0), '');
  assert.equal(describeHistorySize(Number.NaN), '');
});

test('an entry gets a date, a reason and a size; a bad date is shown as it came', () => {
  const entry = describeHistoryEntry({ file: 'f', savedAt: '2026-01-02T03:04:00.000Z', reason: 'auto', size: 3000 }, 'en-US');
  assert.match(entry.when, /2026/);
  assert.equal(entry.what, 'Saved copy');
  assert.equal(entry.size, '3 KB');
  assert.equal(describeHistoryEntry({ file: 'f', savedAt: 'not a date', reason: 'auto', size: 1 }).when, 'not a date');
});

test('a version kept by name reads as the name; the reason for the file name is short and safe (audit E-019)', async () => {
  const { keepReasonFor } = await import('./projectHistoryView.ts');
  assert.equal(keepReasonFor('Before the new ending!'), 'keep-before-the-new');
  assert.equal(keepReasonFor('   '), 'keep-version');
  assert.equal(keepReasonFor('Ünïcode çafé'), 'keep-unicode-cafe');
  assert.ok(keepReasonFor('x'.repeat(80)).length <= 24, 'fits the 24 characters of the file name');
  assert.equal(describeHistoryReason('keep-before-the-new'), 'Kept by you: before the new');
  assert.equal(describeHistoryReason('manual'), 'Kept by you');
});
