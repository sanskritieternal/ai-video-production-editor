const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStore, register, MAX_CLIP_BYTES } = require('./voice-history');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'voice-history-test-'));
const entry = (id, over = {}) => ({ id, createdAt: Date.now(), text: `line ${id}`, engine: 'edge', voice: 'en-US-AriaNeural', name: `${id}.mp3`, mime: 'audio/mpeg', size: 1, ...over });
const bytes = (...values) => new Uint8Array(values);
// Only files that are really there: right after a rename Windows can list a name for a moment that does not exist (APP-565 saw INDEX.JSON.tmp).
const files = (dir) => fs.readdirSync(dir).filter((name) => name !== 'index.json' && fs.existsSync(path.join(dir, name))).sort();

test('a clip is kept with its audio, listed newest first, and read back byte for byte', () => {
  const dir = tmp();
  const store = createStore(dir);
  store.save({ entry: entry('a', { createdAt: 1 }), bytes: bytes(1, 2, 3) });
  store.save({ entry: entry('b', { createdAt: 2, mime: 'audio/wav' }), bytes: bytes(9, 9) });
  assert.deepEqual(store.list().map((e) => e.id), ['b', 'a']);
  assert.deepEqual(files(dir), ['a.mp3', 'b.wav']);
  const read = store.read('a');
  assert.equal(read.ok, true);
  assert.deepEqual([...read.bytes], [1, 2, 3]);
  assert.equal(read.mime, 'audio/mpeg');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the size comes from the bytes received, not from the page', () => {
  const dir = tmp();
  const store = createStore(dir);
  const saved = store.save({ entry: entry('a', { size: 999999 }), bytes: bytes(1, 2, 3, 4) });
  assert.equal(saved.entry.size, 4);
  assert.equal(store.list()[0].size, 4);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('saving an id again replaces it, and a changed type leaves no old file behind', () => {
  const dir = tmp();
  const store = createStore(dir);
  store.save({ entry: entry('a'), bytes: bytes(1) });
  store.save({ entry: entry('a', { mime: 'audio/wav', text: 'new' }), bytes: bytes(2, 2) });
  assert.deepEqual(store.list().map((e) => [e.id, e.text]), [['a', 'new']]);
  assert.deepEqual(files(dir), ['a.wav']);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('over the limit the oldest entries go and their files are deleted', () => {
  const dir = tmp();
  const store = createStore(dir, { maxEntries: 2, maxBytes: 1000 });
  for (const id of ['a', 'b', 'c']) store.save({ entry: entry(id), bytes: bytes(1) });
  assert.deepEqual(store.list().map((e) => e.id), ['c', 'b']);
  assert.deepEqual(files(dir), ['b.mp3', 'c.mp3']);
  const sized = createStore(tmp(), { maxEntries: 10, maxBytes: 5 });
  sized.save({ entry: entry('x'), bytes: bytes(1, 1, 1) });
  const result = sized.save({ entry: entry('y'), bytes: bytes(1, 1, 1) });
  assert.deepEqual(result.dropped, ['x']);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('unsafe ids, empty audio, a clip that is too big, and a missing entry are refused; nothing is written outside the folder', () => {
  const dir = tmp();
  const store = createStore(dir);
  for (const id of ['../../evil', 'a/b', 'C:\\x', '..', '']) {
    const result = store.save({ entry: entry(id), bytes: bytes(1) });
    assert.equal(result.ok, false, id);
  }
  assert.equal(store.save({ entry: entry('ok'), bytes: new Uint8Array(0) }).ok, false);
  assert.equal(store.save({ entry: null, bytes: bytes(1) }).ok, false);
  assert.equal(store.save({ entry: entry('big'), bytes: Buffer.alloc(MAX_CLIP_BYTES + 1) }).ok, false);
  assert.equal(store.read('../../etc/passwd').ok, false);
  assert.equal(store.read('nothing').ok, false);
  assert.equal(store.remove('../x').ok, false);
  assert.deepEqual(fs.readdirSync(path.dirname(dir)).filter((name) => name === 'evil.mp3'), []);
  assert.deepEqual(store.list(), []);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('remove deletes one clip and its file; clear deletes all; both are safe to repeat', () => {
  const dir = tmp();
  const store = createStore(dir);
  for (const id of ['a', 'b', 'c']) store.save({ entry: entry(id), bytes: bytes(1) });
  assert.equal(store.remove('b').ok, true);
  assert.equal(store.remove('b').ok, true);
  assert.deepEqual(files(dir), ['a.mp3', 'c.mp3']);
  assert.deepEqual(store.clear(), { ok: true, removed: 2 });
  assert.deepEqual(files(dir), []);
  assert.deepEqual(store.clear(), { ok: true, removed: 0 });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a damaged index is an empty list, a missing audio file drops its entry, and a stray audio file is cleaned up', () => {
  const dir = tmp();
  const store = createStore(dir);
  store.save({ entry: entry('a'), bytes: bytes(1) });
  store.save({ entry: entry('b'), bytes: bytes(2) });
  fs.rmSync(path.join(dir, 'a.mp3'));
  fs.writeFileSync(path.join(dir, 'stray.mp3'), 'x');
  assert.deepEqual(store.list().map((e) => e.id), ['b']);
  assert.deepEqual(files(dir), ['b.mp3', 'stray.mp3'], 'a stray file that is new may be a clip being saved: it is kept');
  const old = new Date(Date.now() - 2 * 3600 * 1000);
  fs.utimesSync(path.join(dir, 'stray.mp3'), old, old);
  assert.deepEqual(store.list().map((e) => e.id), ['b']);
  assert.deepEqual(files(dir), ['b.mp3'], 'an old stray file is cleaned up');
  assert.equal(store.read('b').ok, true);
  fs.writeFileSync(path.join(dir, 'index.json'), '{ not json');
  fs.utimesSync(path.join(dir, 'b.mp3'), old, old);
  assert.deepEqual(store.list(), []);
  assert.deepEqual(files(dir), ['b.mp3', 'index.json.bad'], 'a damaged list is set aside and no audio is deleted because of it');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the channels are registered, answer through the store in the data folder, and turn a thrown error into a reason', async () => {
  const handlers = {};
  const dir = tmp();
  register({ ipcMain: { handle: (name, fn) => { handlers[name] = fn; } }, app: { getPath: () => dir } });
  assert.deepEqual(Object.keys(handlers).sort(), ['voiceHistory:clear', 'voiceHistory:list', 'voiceHistory:read', 'voiceHistory:remove', 'voiceHistory:save']);
  const saved = await handlers['voiceHistory:save']({}, { entry: entry('a'), bytes: bytes(5, 6) });
  assert.equal(saved.ok, true);
  const listed = await handlers['voiceHistory:list']({});
  assert.deepEqual(listed.entries.map((e) => e.id), ['a']);
  assert.equal(listed.totalBytes, 2);
  assert.ok(listed.limits.maxEntries > 0);
  assert.deepEqual([...(await handlers['voiceHistory:read']({}, { id: 'a' })).bytes], [5, 6]);
  assert.equal((await handlers['voiceHistory:read']({}, { id: '../a' })).ok, false);
  assert.equal((await handlers['voiceHistory:save']({}, undefined)).ok, false);
  assert.equal((await handlers['voiceHistory:remove']({}, { id: 'a' })).ok, true);
  assert.equal((await handlers['voiceHistory:clear']({})).removed, 0);
  fs.rmSync(dir, { recursive: true, force: true });
});
