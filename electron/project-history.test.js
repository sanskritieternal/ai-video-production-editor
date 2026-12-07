const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const {
  DEFAULT_KEEP,
  fileNameFor,
  listProjectSnapshots,
  parseName,
  readProjectSnapshot,
  snapshotProjectText,
} = require('./project-history');
const { writeProjectJsonAtomic, loadProjectJsonWithRecovery } = require('./project-file-recovery');
const { shutdownJsonWorker } = require('./json-worker-pool');

// A live JSON worker thread would keep the test process open.
test.after(() => shutdownJsonWorker());

const tmp = () => fs.mkdtemp(path.join(os.tmpdir(), 'proj-history-'));
const at = (minutes) => new Date(Date.UTC(2026, 0, 1, 0, minutes, 0, 0));

test('a snapshot round-trips through gzip and is listed newest first', async () => {
  const root = await tmp();
  try {
    await snapshotProjectText(root, '{"v":1}', { now: at(1), reason: 'auto' });
    await snapshotProjectText(root, '{"v":2}', { now: at(2), reason: 'before-import' });
    const list = await listProjectSnapshots(root);
    assert.equal(list.length, 2);
    assert.equal(list[0].reason, 'before-import');
    assert.equal(await readProjectSnapshot(root, list[0].file), '{"v":2}');
    assert.equal(await readProjectSnapshot(root, list[1].file), '{"v":1}');
    assert.ok(list[0].size > 0);
  } finally { await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
});

test('only the newest N snapshots are kept, so disk use stays bounded', async () => {
  const root = await tmp();
  try {
    for (let i = 0; i < DEFAULT_KEEP + 5; i += 1) await snapshotProjectText(root, `{"i":${i}}`, { now: at(i) });
    const list = await listProjectSnapshots(root);
    assert.equal(list.length, DEFAULT_KEEP);
    assert.equal(await readProjectSnapshot(root, list[0].file), `{"i":${DEFAULT_KEEP + 4}}`);
  } finally { await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
});

test('a snapshot is skipped when the newest one is younger than the minimum interval', async () => {
  const root = await tmp();
  try {
    assert.ok(await snapshotProjectText(root, '{"a":1}', { now: at(0), minIntervalMs: 600000 }));
    assert.equal(await snapshotProjectText(root, '{"a":2}', { now: at(5), minIntervalMs: 600000 }), null);
    assert.ok(await snapshotProjectText(root, '{"a":3}', { now: at(11), minIntervalMs: 600000 }));
    assert.equal((await listProjectSnapshots(root)).length, 2);
  } finally { await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
});

test('the interval counts per reason: a recent autosave copy does not stop the copy before an import', async () => {
  const root = await tmp();
  try {
    assert.ok(await snapshotProjectText(root, '{"a":1}', { now: at(0), reason: 'auto', minIntervalMs: 600000 }));
    assert.ok(await snapshotProjectText(root, '{"a":2}', { now: at(1), reason: 'before-import', minIntervalMs: 300000 }));
    assert.equal(await snapshotProjectText(root, '{"a":3}', { now: at(2), reason: 'before-import', minIntervalMs: 300000 }), null);
    assert.ok(await snapshotProjectText(root, '{"a":4}', { now: at(3), reason: 'before-agent', minIntervalMs: 300000 }));
    assert.deepEqual((await listProjectSnapshots(root)).map((entry) => entry.reason), ['before-agent', 'before-import', 'auto']);
  } finally { await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
});

test('reading a snapshot refuses anything that is not a snapshot file name', async () => {
  const root = await tmp();
  try {
    for (const bad of ['../project.json', 'project.json', '/etc/passwd', 'project-x-auto.json.gz', '', null, undefined]) {
      await assert.rejects(() => readProjectSnapshot(root, bad));
    }
  } finally { await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
});

test('file names parse back to their time and reason; odd reasons are made safe', () => {
  const name = fileNameFor(at(3), 'Before Import!!');
  const parsed = parseName(name);
  assert.equal(parsed.savedAt, at(3).toISOString());
  assert.match(parsed.reason, /^[a-z0-9-]+$/);
  assert.equal(parseName('notes.txt'), null);
});

test('a missing history folder lists as empty and stray files are ignored and never deleted', async () => {
  const root = await tmp();
  try {
    assert.deepEqual(await listProjectSnapshots(root), []);
    await fs.mkdir(path.join(root, '.history'));
    await fs.writeFile(path.join(root, '.history', 'keep-me.txt'), 'x');
    for (let i = 0; i < DEFAULT_KEEP + 2; i += 1) await snapshotProjectText(root, '{}', { now: at(i) });
    assert.equal(await fs.readFile(path.join(root, '.history', 'keep-me.txt'), 'utf8'), 'x');
    // Windows can hold a just-removed file for a moment, so the clean-up tries again.
  } finally { await fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});

test('saving a project keeps the previous version in history, throttled, without breaking the single backup', async () => {
  const root = await tmp();
  try {
    await writeProjectJsonAtomic(root, { version: 2, name: 'one' });
    await writeProjectJsonAtomic(root, { version: 2, name: 'two' });
    await writeProjectJsonAtomic(root, { version: 2, name: 'three' });
    const list = await listProjectSnapshots(root);
    assert.equal(list.length, 1, 'rapid saves share one history entry');
    assert.equal(JSON.parse(await readProjectSnapshot(root, list[0].file)).name, 'one');
    const loaded = await loadProjectJsonWithRecovery(root);
    assert.equal(loaded.project.name, 'three');
    assert.equal(loaded.recovery, null);
    const backup = JSON.parse(await fs.readFile(path.join(root, 'project.backup.json'), 'utf8'));
    assert.equal(backup.name, 'two');
  } finally { await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
});

test('a copy the owner keeps by name is not thrown away with the automatic ones (audit E-019)', async () => {
  const root = await tmp();
  await snapshotProjectText(root, '{"v":0}', { reason: 'keep-new-ending', now: at(0), keep: 2 });
  for (let i = 1; i <= 5; i += 1) await snapshotProjectText(root, `{"v":${i}}`, { reason: 'auto', now: at(i), keep: 2 });
  const list = await listProjectSnapshots(root);
  assert.equal(list.filter((entry) => entry.reason === 'keep-new-ending').length, 1, 'the kept copy is still there');
  assert.equal(list.filter((entry) => entry.reason === 'auto').length, 2, 'the automatic ones are cut to the limit');
});

test('no more than the most recent 50 kept copies are held', async () => {
  const { MAX_KEPT } = require('./project-history');
  const root = await tmp();
  for (let i = 0; i < MAX_KEPT + 3; i += 1) await snapshotProjectText(root, `{"v":${i}}`, { reason: 'keep-copy', now: at(i), keep: 2 });
  assert.equal((await listProjectSnapshots(root)).length, MAX_KEPT);
});
