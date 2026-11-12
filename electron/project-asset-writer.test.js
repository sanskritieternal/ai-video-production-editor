const assert = require('node:assert/strict');
const { mkdtemp, readFile, stat, writeFile } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { writeProjectAssetIfChanged } = require('./project-asset-writer');

test('retains an identical project asset without rewriting it', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'studio-asset-retain-'));
  const target = path.join(root, 'media', 'image.bin');
  const value = Buffer.from('unchanged asset');
  await writeProjectAssetIfChanged(target, value);
  const before = await stat(target);
  await new Promise((resolve) => setTimeout(resolve, 20));
  const result = await writeProjectAssetIfChanged(target, value);
  const after = await stat(target);
  assert.equal(result.written, false);
  assert.equal(after.mtimeMs, before.mtimeMs);
});

test('rewrites changed data even when its byte length is unchanged', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'studio-asset-change-'));
  const target = path.join(root, 'media', 'image.bin');
  await writeProjectAssetIfChanged(target, Buffer.from('AAAA'));
  const result = await writeProjectAssetIfChanged(target, Buffer.from('BBBB'));
  assert.equal(result.written, true);
  assert.deepEqual(await readFile(target), Buffer.from('BBBB'));
});

test('creates a missing Save As target and its parent directories', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'studio-asset-save-as-'));
  const target = path.join(root, 'new-project', 'media', 'clip.bin');
  const result = await writeProjectAssetIfChanged(target, Buffer.from('copied asset'));
  assert.equal(result.written, true);
  assert.deepEqual(await readFile(target), Buffer.from('copied asset'));
});
