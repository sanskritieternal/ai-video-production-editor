const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cache = require('./playback-cache');

const KEY_A = '0123456789abcd-aaaaaa';
const KEY_B = '0123456789abcd-bbbbbb';
const KEY_C = '0123456789abcd-cccccc';

const makeDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'playback-cache-'));
const writeFile = (dir, key, bytes, ageSeconds = 0) => {
  const file = cache.filePath(dir, key);
  fs.writeFileSync(file, Buffer.alloc(bytes, 1));
  const when = new Date(Date.now() - ageSeconds * 1000);
  fs.utimesSync(file, when, when);
  return file;
};

test('only content keys are accepted', () => {
  assert.equal(cache.isKey(KEY_A), true);
  for (const bad of ['', 'abc', '../../etc/passwd', `${KEY_A}.mp4`, 'ZZZZZZZZZZZZZZ-aaaaaa', null, 5]) assert.equal(cache.isKey(bad), false);
  assert.throws(() => cache.filePath('/x', '../evil'), /key/);
});

test('list returns finished files oldest first and skips foreign names and part files', () => {
  const dir = makeDir();
  writeFile(dir, KEY_B, 20, 10);
  writeFile(dir, KEY_A, 10, 100);
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'x');
  fs.writeFileSync(cache.partPath(dir, KEY_C), 'partial');
  const files = cache.listFiles(dir);
  assert.deepEqual(files.map((f) => f.key), [KEY_A, KEY_B]);
  assert.equal(cache.totalBytes(files), 30);
  assert.deepEqual(cache.listFiles(path.join(dir, 'missing')), []);
});

test('over the limit the oldest files go first and the new file stays', () => {
  const dir = makeDir();
  writeFile(dir, KEY_A, 100, 300);
  writeFile(dir, KEY_B, 100, 200);
  writeFile(dir, KEY_C, 100, 100);
  assert.deepEqual(cache.enforceLimit(dir, 250), [KEY_A]);
  assert.deepEqual(cache.listFiles(dir).map((f) => f.key), [KEY_B, KEY_C]);
  assert.deepEqual(cache.enforceLimit(dir, 0, { keep: [KEY_C] }), [KEY_B]);
  assert.deepEqual(cache.listFiles(dir).map((f) => f.key), [KEY_C]);
  assert.deepEqual(cache.enforceLimit(dir, 1000), []);
});

test('commit renames the part file into place and trims; an empty file is refused', () => {
  const dir = makeDir();
  writeFile(dir, KEY_A, 100, 500);
  fs.writeFileSync(cache.partPath(dir, KEY_B), Buffer.alloc(80, 2));
  const done = cache.commitFile(dir, KEY_B, 100);
  assert.equal(done.bytes, 80);
  assert.deepEqual(done.removed, [KEY_A]);
  assert.equal(fs.existsSync(cache.partPath(dir, KEY_B)), false);
  assert.deepEqual(cache.listFiles(dir).map((f) => f.key), [KEY_B]);
  fs.writeFileSync(cache.partPath(dir, KEY_C), '');
  assert.throws(() => cache.commitFile(dir, KEY_C, 100), /empty/);
  assert.equal(fs.existsSync(cache.partPath(dir, KEY_C)), false);
});

test('clear removes finished and part files but never foreign files; remove takes only valid keys', () => {
  const dir = makeDir();
  writeFile(dir, KEY_A, 5);
  writeFile(dir, KEY_B, 5);
  fs.writeFileSync(cache.partPath(dir, KEY_C), 'x');
  fs.writeFileSync(path.join(dir, 'keep.txt'), 'x');
  assert.equal(cache.removeKeys(dir, [KEY_A, '../keep.txt', 7]), 1);
  assert.equal(cache.clearAll(dir), 1);
  assert.deepEqual(fs.readdirSync(dir), ['keep.txt']);
});

test('limit is clamped to a sane minimum', () => {
  assert.equal(cache.clampLimit(1), cache.MIN_LIMIT_BYTES);
  assert.equal(cache.clampLimit('nope'), cache.DEFAULT_LIMIT_BYTES);
  assert.equal(cache.clampLimit(5 * 1024 ** 3), 5 * 1024 ** 3);
});

test('IPC handlers answer with ok and errors, and stay inside the folder', async () => {
  const dir = makeDir();
  const handlers = {};
  cache.registerPlaybackCacheIpc({ ipcMain: { handle: (name, fn) => { handlers[name] = fn; } }, getDir: () => dir });
  const call = (name, args) => handlers[name]({}, args);

  const reserved = await call('playbackCache:reserve', { key: KEY_A });
  assert.equal(reserved.ok, true);
  assert.equal(path.dirname(reserved.path), dir);
  assert.equal((await call('playbackCache:reserve', { key: '../x' })).ok, false);

  fs.writeFileSync(reserved.path, Buffer.alloc(10, 3));
  assert.equal((await call('playbackCache:commit', { key: KEY_A })).ok, true);
  const listed = await call('playbackCache:list');
  assert.deepEqual(listed.files.map((f) => f.key), [KEY_A]);
  assert.equal(listed.limitBytes, cache.DEFAULT_LIMIT_BYTES);

  assert.equal((await call('playbackCache:commit', { key: KEY_B })).ok, false); // nothing reserved
  assert.equal((await call('playbackCache:setLimit', { bytes: 1 })).limitBytes, cache.MIN_LIMIT_BYTES);
  assert.equal((await call('playbackCache:clear')).removed, 1);
  assert.deepEqual((await call('playbackCache:list')).files, []);
});
