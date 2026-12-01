const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const {
  writeProjectJsonAtomic,
  loadProjectJsonWithRecovery,
} = require('./project-file-recovery');
const { shutdownJsonWorker } = require('./json-worker-pool');

// These tests exercise writeProjectJsonAtomic/loadProjectJsonWithRecovery, which now
// offload JSON.parse/stringify to a worker thread (json-worker-pool.js). A live worker
// keeps the test runner's process alive after all tests pass, so stop it once done.
test.after(() => shutdownJsonWorker());

const fixture = async (run) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-recovery-'));
  // On Windows a file that was just written can stay locked for a moment (the scanner or the indexer looks at it), and removing its folder then
  // fails with ENOTEMPTY. fs.rm retries that error when told to; without the retries 1 run in about 64 failed under load (APP-212).
  try { await run(root); } finally { await fs.rm(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 50 }); }
};

test('first save creates valid primary and backup copies', async () => fixture(async (root) => {
  await writeProjectJsonAtomic(root, { name: 'First', savedAt: 'one' });
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(root, 'project.json'), 'utf8')), { name: 'First', savedAt: 'one' });
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(root, 'project.backup.json'), 'utf8')), { name: 'First', savedAt: 'one' });
}));

test('later save retains the previous known-good generation as backup', async () => fixture(async (root) => {
  await writeProjectJsonAtomic(root, { name: 'Generation one' });
  await writeProjectJsonAtomic(root, { name: 'Generation two' });
  assert.equal(JSON.parse(await fs.readFile(path.join(root, 'project.json'), 'utf8')).name, 'Generation two');
  assert.equal(JSON.parse(await fs.readFile(path.join(root, 'project.backup.json'), 'utf8')).name, 'Generation one');
}));

test('damaged primary loads backup without modifying either file', async () => fixture(async (root) => {
  await fs.writeFile(path.join(root, 'project.json'), '{ interrupted', 'utf8');
  await fs.writeFile(path.join(root, 'project.backup.json'), JSON.stringify({ name: 'Good backup' }), 'utf8');
  const beforePrimary = await fs.readFile(path.join(root, 'project.json'), 'utf8');
  const beforeBackup = await fs.readFile(path.join(root, 'project.backup.json'), 'utf8');
  const result = await loadProjectJsonWithRecovery(root);
  assert.equal(result.project.name, 'Good backup');
  assert.equal(result.recovery?.readOnlyUntilExplicitSave, true);
  assert.equal(await fs.readFile(path.join(root, 'project.json'), 'utf8'), beforePrimary);
  assert.equal(await fs.readFile(path.join(root, 'project.backup.json'), 'utf8'), beforeBackup);
}));

test('missing primary loads a valid backup non-destructively', async () => fixture(async (root) => {
  await fs.writeFile(path.join(root, 'project.backup.json'), JSON.stringify({ name: 'Backup only' }), 'utf8');
  const result = await loadProjectJsonWithRecovery(root);
  assert.equal(result.project.name, 'Backup only');
  await assert.rejects(fs.stat(path.join(root, 'project.json')), { code: 'ENOENT' });
}));

test('valid primary wins even when backup is damaged', async () => fixture(async (root) => {
  await fs.writeFile(path.join(root, 'project.json'), JSON.stringify({ name: 'Primary' }), 'utf8');
  await fs.writeFile(path.join(root, 'project.backup.json'), 'bad backup', 'utf8');
  const result = await loadProjectJsonWithRecovery(root);
  assert.equal(result.project.name, 'Primary');
  assert.equal(result.recovery, null);
}));

test('an interrupted temporary write is ignored when the primary is valid', async () => fixture(async (root) => {
  await fs.writeFile(path.join(root, 'project.json'), JSON.stringify({ name: 'Committed primary' }), 'utf8');
  await fs.writeFile(path.join(root, 'project.json.tmp'), '{ partial next generation', 'utf8');
  await fs.writeFile(path.join(root, 'project.backup.json'), JSON.stringify({ name: 'Older backup' }), 'utf8');
  const result = await loadProjectJsonWithRecovery(root);
  assert.equal(result.project.name, 'Committed primary');
  assert.equal(result.recovery, null);
  assert.equal(await fs.readFile(path.join(root, 'project.json.tmp'), 'utf8'), '{ partial next generation');
}));

test('damaged primary and damaged backup produce an actionable combined error', async () => fixture(async (root) => {
  await fs.writeFile(path.join(root, 'project.json'), 'bad primary', 'utf8');
  await fs.writeFile(path.join(root, 'project.backup.json'), 'bad backup', 'utf8');
  await assert.rejects(loadProjectJsonWithRecovery(root), /Primary:.*project\.json.*Backup:.*project\.backup\.json/s);
}));

test('saving after damaged primary preserves the only good backup', async () => fixture(async (root) => {
  await fs.writeFile(path.join(root, 'project.json'), 'bad primary', 'utf8');
  await fs.writeFile(path.join(root, 'project.backup.json'), JSON.stringify({ name: 'Only good copy' }), 'utf8');
  await writeProjectJsonAtomic(root, { name: 'Explicitly repaired' });
  assert.equal(JSON.parse(await fs.readFile(path.join(root, 'project.json'), 'utf8')).name, 'Explicitly repaired');
  assert.equal(JSON.parse(await fs.readFile(path.join(root, 'project.backup.json'), 'utf8')).name, 'Only good copy');
}));
