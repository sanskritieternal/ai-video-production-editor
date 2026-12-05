import test from 'node:test';
import assert from 'node:assert/strict';
import { changeKind, filterChangelog } from './changelogView.ts';

const entries = [
  { version: '1.1.0', date: '2026-01-02', groups: [{ heading: 'Added', items: ['A voice page'] }, { heading: 'Fixed', items: ['Export crash'] }] },
  { version: '1.0.0', date: '2026-01-01', groups: [{ heading: 'Checked and not checked', items: ['Not tried live'] }] },
];

test('headings fall into known kinds, anything else is Other', () => {
  assert.equal(changeKind('fixed'), 'Fixed');
  assert.equal(changeKind('Checked and not checked'), 'Other');
});

test('the filter narrows by kind and by every search word, and drops empty releases', () => {
  assert.equal(filterChangelog(entries, '').length, 2);
  assert.deepEqual(filterChangelog(entries, '', 'Fixed').map((e) => e.version), ['1.1.0']);
  assert.deepEqual(filterChangelog(entries, 'voice page')[0].groups.map((g) => g.heading), ['Added']);
  assert.deepEqual(filterChangelog(entries, '1.0.0').map((e) => e.version), ['1.0.0']);
  assert.equal(filterChangelog(entries, 'voice export').length, 0);
});
