import test from 'node:test';
import assert from 'node:assert/strict';
import { describeEntry, formatEntryTime, lastGoodSync, latestAttemptFailed, parseHistoryIndex, snapshotPath, timelineOrder, triggerLabel } from './guideHistory.ts';
import { parseGuideMarker } from './guideDocs.ts';

const ok = { id: '2026-12-12_100105', time: '2026-12-12T10:01:05.000Z', version: '3.2.254', trigger: 'dev-button', status: 'ok', counts: { new: 2, removed: 1, changed: 3 }, files: ['docs/a.md', 'docs/b.md'], warnings: 0 };
const failed = { id: '2026-12-12_110105', time: '2026-12-12T11:01:05.000Z', version: '3.2.254', trigger: 'build', status: 'failed', counts: null, files: [], warnings: 0, error: 'parser found too little' };

test('the index is read leniently: bad entries are skipped, good ones keep their fields', () => {
  const entries = parseHistoryIndex({ version: 1, entries: [ok, null, { id: 5 }, { ...failed, counts: undefined }, 'x'] });
  assert.equal(entries.length, 2);
  assert.equal(entries[0].counts?.changed, 3);
  assert.equal(entries[1].status, 'failed');
  assert.equal(entries[1].counts, null);
  assert.deepEqual(parseHistoryIndex(null), []);
  assert.deepEqual(parseHistoryIndex({ entries: 'no' }), []);
});

test('the timeline is newest first and a failed latest attempt is flagged', () => {
  const entries = parseHistoryIndex({ entries: [ok, failed] });
  const ordered = timelineOrder(entries);
  assert.equal(ordered[0].status, 'failed');
  assert.equal(latestAttemptFailed(entries), true);
  assert.equal(lastGoodSync(entries)?.id, ok.id, 'the Guide shows the last good sync');
  assert.equal(latestAttemptFailed([ok].flatMap((e) => parseHistoryIndex({ entries: [e] }))), false);
  assert.equal(lastGoodSync(parseHistoryIndex({ entries: [failed] })), null);
});

test('entries are described in plain words', () => {
  const [a, b] = parseHistoryIndex({ entries: [ok, failed] });
  assert.equal(describeEntry(a), '2 new, 1 removed, 3 changed (2 files updated)');
  assert.equal(describeEntry(b), 'Failed: parser found too little');
  const first = parseHistoryIndex({ entries: [{ ...ok, counts: { new: 0, removed: 0, changed: 0, firstRun: true } }] })[0];
  assert.equal(describeEntry(first), 'First sync: 2 files written');
  assert.equal(triggerLabel('dev-button'), 'Run button');
  assert.equal(triggerLabel('odd'), 'odd');
  assert.equal(formatEntryTime('not a date'), 'not a date');
  assert.match(formatEntryTime(ok.time), /^2026-12-1[12] \d\d:\d\d$/);
});

test('an archived copy lives under the run folder, by side and repo path', () => {
  assert.equal(snapshotPath('2026-12-12_100105', 'before', 'docs/reference/x.md'), 'docs/history/2026-12-12_100105/before/docs/reference/x.md');
});

test('a generated Reference page is a guide document of the reference section', () => {
  const parsed = parseGuideMarker('<!-- guide: reference | title: Create: ScriptFlow | order: 14 | summary: Fields. -->\n\n# Create: ScriptFlow\n', '14-scriptflow.md');
  assert.deepEqual(parsed?.meta, { section: 'reference', title: 'Create: ScriptFlow', order: 14, summary: 'Fields.' });
});
