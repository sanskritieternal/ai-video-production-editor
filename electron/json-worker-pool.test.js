const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { parseInWorker, stringifyAndWriteInWorker, shutdownJsonWorker } = require('./json-worker-pool');

test.after(() => shutdownJsonWorker());

const fixture = async (run) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'json-worker-pool-'));
  try { await run(root); } finally { await fs.rm(root, { recursive: true, force: true }); }
};

test('parseInWorker parses a large payload off the main thread', async () => {
  const shots = Array.from({ length: 2000 }, (_, i) => ({ shot: i, prompt: `Shot ${i}`, imagePath: `media/storyboards/shot_${i}.png` }));
  const raw = JSON.stringify({ name: 'Large project', projectHub: { shotPrompts: shots } });
  const value = await parseInWorker(raw, 'project.json');
  assert.equal(value.name, 'Large project');
  assert.equal(value.projectHub.shotPrompts.length, 2000);
  assert.equal(value.projectHub.shotPrompts[1999].prompt, 'Shot 1999');
});

test('parseInWorker rejects invalid JSON with the same message shape as the main-thread parser', async () => {
  await assert.rejects(parseInWorker('{ not json', 'project.json'), /Invalid JSON in project\.json/);
  await assert.rejects(parseInWorker('[1,2,3]', 'project.json'), /the root value must be an object/);
});

test('stringifyAndWriteInWorker writes a large object to disk and it round-trips', () => fixture(async (root) => {
  const targetPath = path.join(root, 'project.json');
  const shots = Array.from({ length: 2000 }, (_, i) => ({ shot: i, prompt: `Shot ${i}` }));
  await stringifyAndWriteInWorker({ name: 'Large project', projectHub: { shotPrompts: shots } }, targetPath);
  const written = JSON.parse(await fs.readFile(targetPath, 'utf8'));
  assert.equal(written.name, 'Large project');
  assert.equal(written.projectHub.shotPrompts.length, 2000);
}));

test('the worker survives a restart (shutdownJsonWorker then a new call recreates it)', () => fixture(async (root) => {
  const targetPath = path.join(root, 'project.json');
  await stringifyAndWriteInWorker({ name: 'Before restart' }, targetPath);
  shutdownJsonWorker();
  await stringifyAndWriteInWorker({ name: 'After restart' }, targetPath);
  const written = JSON.parse(await fs.readFile(targetPath, 'utf8'));
  assert.equal(written.name, 'After restart');
}));
