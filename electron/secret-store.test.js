const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createSecretStore } = require('./secret-store');

// A stand-in for Electron's safeStorage: reversible, but the stored bytes do not contain the plain text.
const fakeSafeStorage = (available = true) => ({
  isEncryptionAvailable: () => available,
  encryptString: (text) => Buffer.from(Buffer.from(text, 'utf8').toString('hex').split('').reverse().join(''), 'utf8'),
  decryptString: (buffer) => Buffer.from(buffer.toString('utf8').split('').reverse().join(''), 'hex').toString('utf8'),
});
const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'secret-store-')), 'nested', 'secrets.json');

test('a stored secret reads back, and the file never contains the plain text', () => {
  const file = tmpFile();
  const store = createSecretStore({ safeStorage: fakeSafeStorage(), filePath: file });
  store.set('fal_api_key', 'sk-super-secret-value');
  assert.deepEqual(store.loadAll(), { fal_api_key: 'sk-super-secret-value' });
  assert.equal(fs.readFileSync(file, 'utf8').includes('sk-super-secret-value'), false);
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o077, 0);
});

test('it survives a restart and removal deletes the entry', () => {
  const file = tmpFile();
  createSecretStore({ safeStorage: fakeSafeStorage(), filePath: file }).set('a_api_key', 'one');
  const again = createSecretStore({ safeStorage: fakeSafeStorage(), filePath: file });
  assert.deepEqual(again.loadAll(), { a_api_key: 'one' });
  again.remove('a_api_key');
  assert.deepEqual(again.loadAll(), {});
  again.remove('never_there');
});

test('with no credential store it is unavailable, stores nothing and migrates nothing', () => {
  const file = tmpFile();
  const store = createSecretStore({ safeStorage: fakeSafeStorage(false), filePath: file });
  assert.equal(store.available(), false);
  assert.deepEqual(store.loadAll(), {});
  assert.throws(() => store.set('a_api_key', 'x'), /not available/);
  assert.deepEqual(store.migrate({ a_api_key: 'x' }), []);
  assert.equal(fs.existsSync(file), false);
});

test('a missing safeStorage object, or one that throws, counts as unavailable', () => {
  assert.equal(createSecretStore({ safeStorage: null, filePath: tmpFile() }).available(), false);
  assert.equal(createSecretStore({ safeStorage: { isEncryptionAvailable: () => { throw new Error('boom'); } }, filePath: tmpFile() }).available(), false);
});

test('migrate returns only the names it really stored and skips invalid ones', () => {
  const store = createSecretStore({ safeStorage: fakeSafeStorage(), filePath: tmpFile() });
  const stored = store.migrate({ good_api_key: 'v', 'bad name!': 'v', empty_api_key: '', num_api_key: 5, '': 'v' });
  assert.deepEqual(stored, ['good_api_key']);
  assert.deepEqual(store.loadAll(), { good_api_key: 'v' });
  assert.deepEqual(store.migrate(null), []);
});

test('names and values are validated on set', () => {
  const store = createSecretStore({ safeStorage: fakeSafeStorage(), filePath: tmpFile() });
  assert.throws(() => store.set('../evil', 'x'), /valid secret name/);
  assert.throws(() => store.set('ok_key', ''), /non-empty/);
  assert.throws(() => store.set('ok_key', 'x'.repeat(50001)), /reasonable length/);
});

test('an entry that cannot be decrypted is skipped, the rest still load', () => {
  const file = tmpFile();
  const good = createSecretStore({ safeStorage: fakeSafeStorage(), filePath: file });
  good.set('ok_api_key', 'fine');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  data.entries.broken_api_key = 'not-valid-ciphertext!!';
  fs.writeFileSync(file, JSON.stringify(data));
  const picky = { ...fakeSafeStorage(), decryptString: (buf) => { if (buf.toString('base64') === Buffer.from('not-valid-ciphertext!!', 'base64').toString('base64')) throw new Error('bad'); return fakeSafeStorage().decryptString(buf); } };
  assert.deepEqual(createSecretStore({ safeStorage: picky, filePath: file }).loadAll(), { ok_api_key: 'fine' });
});

test('a damaged file reads as empty and the next write replaces it', () => {
  const file = tmpFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '{broken');
  const store = createSecretStore({ safeStorage: fakeSafeStorage(), filePath: file });
  assert.deepEqual(store.loadAll(), {});
  store.set('a_api_key', 'v');
  assert.deepEqual(store.loadAll(), { a_api_key: 'v' });
});
