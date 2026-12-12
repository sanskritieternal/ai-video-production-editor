// Tests for the guide sync: archive before overwrite, history entries, no change on a second run, failure keeps the last good files.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { runSync, readHistory, stampId, HISTORY_DIR } from './sync.mjs';
import { makeFixtureRepo, setBibleFields } from './fixture.mjs';

const read = (repo, rel) => fs.readFileSync(path.join(repo, rel), 'utf8');
const many = (n) => Array.from({ length: n }, (_, i) => `field${i}`);
const at = (minute) => new Date(2026, 11, 12, 10, minute, 5);

test('stampId is a local, sortable folder name', () => {
  assert.equal(stampId(new Date(2026, 0, 2, 3, 4, 5)), '2026-01-02_030405');
});

test('first run writes the files and one history entry; a second run changes nothing', () => {
  const repo = makeFixtureRepo(many(30));
  const first = runSync({ repo, version: '1.2.3', now: at(1) });
  assert.equal(first.status, 'ok');
  assert.equal(first.counts.firstRun, true);
  assert.ok(fs.existsSync(path.join(repo, 'docs/reference/PRODUCTION_BIBLE_MASTER.md')));
  const second = runSync({ repo, version: '1.2.3', now: at(2) });
  assert.equal(second.status, 'unchanged');
  assert.deepEqual(second.counts, { new: 0, removed: 0, changed: 0 });
  assert.equal(readHistory(repo).entries.length, 1, 'an unchanged run adds no history entry');
});

test('a new field is reported exactly, and the previous version is archived before it is overwritten', () => {
  const repo = makeFixtureRepo(many(30));
  runSync({ repo, version: '1.2.3', now: at(1) });
  const oldMaster = read(repo, 'docs/reference/PRODUCTION_BIBLE_MASTER.md');
  setBibleFields(repo, [...many(30), 'tagline']);
  const run = runSync({ repo, version: '1.2.4', now: at(2) });
  assert.equal(run.status, 'ok');
  assert.equal(run.counts.new, 2);
  assert.equal(run.counts.removed, 0);
  assert.equal(run.counts.changed, 0);
  assert.match(read(repo, 'docs/reference/SYNC_REPORT.md'), /bible:BASICS_FIELDS:tagline/);
  const folder = path.join(repo, HISTORY_DIR, run.entry.id);
  assert.equal(fs.readFileSync(path.join(folder, 'before/docs/reference/PRODUCTION_BIBLE_MASTER.md'), 'utf8'), oldMaster);
  assert.match(fs.readFileSync(path.join(folder, 'after/docs/reference/PRODUCTION_BIBLE_MASTER.md'), 'utf8'), /tagline/);
  assert.equal(readHistory(repo).entries.length, 2);
});

test('full regenerate keeps hand-written text of a guide document in the archive', () => {
  const repo = makeFixtureRepo(many(30));
  fs.mkdirSync(path.join(repo, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'docs/SCRIPT_FORMAT_RULES.md'), '# Rules\r\n\r\nWritten by hand.\r\n');
  const run = runSync({ repo, version: '1.2.3', now: at(1) });
  assert.equal(run.status, 'ok');
  const after = read(repo, 'docs/SCRIPT_FORMAT_RULES.md');
  assert.ok(after.includes('Written by hand.'), 'text outside the markers survives');
  assert.ok(after.includes('\r\n') && !/[^\r]\n/.test(after), 'line endings are kept');
  assert.equal(read(repo, `${HISTORY_DIR}/${run.entry.id}/before/docs/SCRIPT_FORMAT_RULES.md`), '# Rules\r\n\r\nWritten by hand.\r\n');
});

test('check mode reports stale files and writes nothing', () => {
  const repo = makeFixtureRepo(many(30));
  const check = runSync({ repo, mode: 'check' });
  assert.equal(check.status, 'stale');
  assert.ok(check.files.length > 30);
  assert.equal(fs.existsSync(path.join(repo, 'docs')), false);
  runSync({ repo, now: at(1) });
  assert.equal(runSync({ repo, mode: 'check' }).status, 'unchanged');
});

test('a failed sync keeps the last good files and is recorded in the history', () => {
  const repo = makeFixtureRepo(many(30));
  runSync({ repo, version: '1.2.3', now: at(1) });
  const master = read(repo, 'docs/reference/PRODUCTION_BIBLE_MASTER.md');
  // The parser suddenly finds almost nothing: the sync must refuse to write.
  setBibleFields(repo, many(2)); // about 7 items left of about 63
  const run = runSync({ repo, version: '1.2.4', now: at(2) });
  assert.equal(run.status, 'failed');
  assert.match(run.error, /Nothing was written/);
  assert.equal(read(repo, 'docs/reference/PRODUCTION_BIBLE_MASTER.md'), master, 'the last good version is still there');
  const entries = readHistory(repo).entries;
  assert.equal(entries.length, 2);
  assert.equal(entries[1].status, 'failed');
  assert.equal(entries[1].counts, null);
  assert.match(entries[1].error, /Nothing was written/);
});

test('a repository without src/types.ts fails cleanly', () => {
  const repo = makeFixtureRepo(many(30));
  fs.rmSync(path.join(repo, 'src/types.ts'));
  const run = runSync({ repo, now: at(1) });
  assert.equal(run.status, 'failed');
  assert.match(run.error, /does not look like the app repository/);
});

test('a check or dry run never records a failure', () => {
  const repo = makeFixtureRepo(many(30));
  fs.rmSync(path.join(repo, 'src/types.ts'));
  assert.equal(runSync({ repo, mode: 'check' }).status, 'failed');
  assert.equal(fs.existsSync(path.join(repo, HISTORY_DIR)), false);
});
