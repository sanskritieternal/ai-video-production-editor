import test from 'node:test';
import assert from 'node:assert/strict';
import { installSecretStorage, isSecretKey, resetSecretStorageForTests, type SecretBridge } from './secretStorage.ts';

// A tiny Storage look-alike with the same prototype-method shape the browser has.
class FakeStorage {
  data = new Map<string, string>();
  get length() { return this.data.size; }
  key(i: number) { return [...this.data.keys()][i] ?? null; }
  getItem(k: string) { return this.data.has(k) ? (this.data.get(k) as string) : null; }
  setItem(k: string, v: string) { this.data.set(k, String(v)); }
  removeItem(k: string) { this.data.delete(k); }
}

const makeBridge = (initial: Record<string, string> = {}, available = true) => {
  const vault = new Map(Object.entries(initial));
  const calls: string[] = [];
  const bridge: SecretBridge = {
    available: async () => available,
    loadAll: async () => Object.fromEntries(vault),
    set: async (n, v) => { calls.push(`set:${n}`); vault.set(n, v); },
    remove: async (n) => { calls.push(`remove:${n}`); vault.delete(n); },
    migrate: async (s) => { for (const [n, v] of Object.entries(s)) { vault.set(n, v); calls.push(`migrate:${n}`); } return Object.keys(s); },
  };
  return { bridge, vault, calls };
};

const fresh = () => {
  resetSecretStorageForTests();
  // Own prototype per test so wrapping one never leaks into another.
  class S extends FakeStorage {}
  const storage = new S();
  return { storage, proto: S.prototype as unknown as ConstructorParameters<never> & Record<string, never> };
};

test('which names count as secrets', () => {
  for (const name of ['fal_api_key', 'gemini_api_key', 'brave_search_api_key', 'sketchfab_token', 'cloud_google_auth_v1', 'cloud_dropbox_auth_v1', 'cloud_client_config_v1', 'cloud_oauth_verifier_v1', 'unsplash_access_key', 'custom_endpoint_key_ep-my-gateway', 'custom_video_adapter_auth_v1']) {
    assert.equal(isSecretKey(name), true, name);
  }
  for (const name of ['theme', 'custom_endpoints_v1', 'custom_video_adapter_v1', 'api_key_hint', 'fal_api_key_note', 'projects']) assert.equal(isSecretKey(name), false, name);
});

test('plain-text keys from an older version move to the encrypted store and leave localStorage', async () => {
  const { storage, proto } = fresh();
  storage.setItem('fal_api_key', 'abc');
  storage.setItem('theme', 'dark');
  const { bridge, vault } = makeBridge();
  const result = await installSecretStorage(proto as never, storage, bridge);
  assert.deepEqual(result, { state: 'active', migrated: 1 });
  assert.equal(vault.get('fal_api_key'), 'abc');
  assert.equal(storage.data.has('fal_api_key'), false, 'no plain text left behind');
  assert.equal(storage.getItem('fal_api_key'), 'abc', 'callers still read it the same way');
  assert.equal(storage.getItem('theme'), 'dark');
});

test('a failed migration keeps the plain copy instead of losing the key', async () => {
  const { storage, proto } = fresh();
  storage.setItem('fal_api_key', 'abc');
  const { bridge } = makeBridge();
  bridge.migrate = async () => [];
  await installSecretStorage(proto as never, storage, bridge);
  assert.equal(storage.data.get('fal_api_key'), 'abc');
});

test('writes and removals of secrets go to the store, never to localStorage; other keys are untouched', async () => {
  const { storage, proto } = fresh();
  const { bridge, vault, calls } = makeBridge();
  await installSecretStorage(proto as never, storage, bridge);
  storage.setItem('replicate_api_key', 'r8_x');
  storage.setItem('theme', 'light');
  assert.equal(storage.data.has('replicate_api_key'), false);
  assert.equal(storage.data.get('theme'), 'light');
  assert.equal(storage.getItem('replicate_api_key'), 'r8_x');
  assert.equal(vault.get('replicate_api_key'), 'r8_x');
  storage.removeItem('replicate_api_key');
  assert.equal(storage.getItem('replicate_api_key'), null);
  assert.equal(vault.has('replicate_api_key'), false);
  assert.deepEqual(calls.filter((c) => c.includes('replicate')), ['set:replicate_api_key', 'remove:replicate_api_key']);
});

test('saving an empty value removes the secret', async () => {
  const { storage, proto } = fresh();
  const { bridge, vault } = makeBridge({ xai_api_key: 'k' });
  await installSecretStorage(proto as never, storage, bridge);
  assert.equal(storage.getItem('xai_api_key'), 'k');
  storage.setItem('xai_api_key', '');
  assert.equal(storage.getItem('xai_api_key'), null);
  assert.equal(vault.has('xai_api_key'), false);
});

test('another Storage object (sessionStorage) is not wrapped', async () => {
  const { storage, proto } = fresh();
  const other = new (proto as unknown as { constructor: new () => FakeStorage }).constructor();
  const { bridge } = makeBridge();
  await installSecretStorage(proto as never, storage, bridge);
  other.setItem('fal_api_key', 'session-only');
  assert.equal(other.data.get('fal_api_key'), 'session-only');
});

test('when the store already has a key, its value wins and the stale plain copy is deleted', async () => {
  const { storage, proto } = fresh();
  storage.setItem('ltx_api_key', 'old-plain');
  const { bridge } = makeBridge({ ltx_api_key: 'stored' });
  await installSecretStorage(proto as never, storage, bridge);
  assert.equal(storage.getItem('ltx_api_key'), 'stored');
  assert.equal(storage.data.has('ltx_api_key'), false);
});

test('with no credential store, no bridge, or a failing bridge, nothing is wrapped and keys stay readable', async () => {
  for (const make of [
    () => ({ bridge: makeBridge({}, false).bridge, expect: 'unavailable' }),
    () => ({ bridge: undefined, expect: 'unavailable' }),
    () => ({ bridge: { ...makeBridge().bridge, loadAll: async () => { throw new Error('ipc down'); } }, expect: 'failed' }),
  ]) {
    const { storage, proto } = fresh();
    storage.setItem('fal_api_key', 'abc');
    const { bridge, expect } = make();
    const result = await installSecretStorage(proto as never, storage, bridge as SecretBridge | undefined);
    assert.equal(result.state, expect);
    assert.equal(storage.getItem('fal_api_key'), 'abc');
    storage.setItem('fal_api_key', 'def');
    assert.equal(storage.data.get('fal_api_key'), 'def', 'still plain localStorage');
  }
});

test('a store write that fails does not break the page; the value stays usable in memory', async () => {
  const { storage, proto } = fresh();
  const { bridge } = makeBridge();
  bridge.set = async () => { throw new Error('disk full'); };
  const warn = console.warn; console.warn = () => undefined;
  try {
    await installSecretStorage(proto as never, storage, bridge);
    storage.setItem('fal_api_key', 'abc');
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(storage.getItem('fal_api_key'), 'abc');
  } finally { console.warn = warn; }
});

test('managed keys: the page reads a placeholder for the managed names, the real value stays in memory and in the store (L-10)', async () => {
  const { storage, proto } = fresh();
  const { bridge, vault } = makeBridge();
  (bridge as any).managedInfo = async () => ({ enabled: true, names: ['fal_api_key'], placeholder: 'managed-by-the-app' });
  vault.set('fal_api_key', 'real-fal');
  vault.set('sketchfab_token', 'real-sketch');
  await installSecretStorage(proto as never, storage, bridge);
  assert.equal(storage.getItem('fal_api_key'), 'managed-by-the-app');
  assert.equal(storage.getItem('sketchfab_token'), 'real-sketch', 'a name that is not managed is read as before');
  assert.equal(storage.getItem('gemini_api_key'), null, 'nothing stored: nothing to read');
  storage.setItem('fal_api_key', 'typed-in-settings');
  assert.equal(vault.get('fal_api_key'), 'typed-in-settings', 'a key typed in Settings still reaches the store');
  assert.equal(storage.getItem('fal_api_key'), 'managed-by-the-app');
  storage.removeItem('fal_api_key');
  assert.equal(storage.getItem('fal_api_key'), null);
});

test('managed keys off, or an older main process without the call: keys are read as before', async () => {
  const off = fresh();
  const a = makeBridge();
  (a.bridge as any).managedInfo = async () => ({ enabled: false, names: ['fal_api_key'], placeholder: 'x' });
  a.vault.set('fal_api_key', 'real');
  await installSecretStorage(off.proto as never, off.storage, a.bridge);
  assert.equal(off.storage.getItem('fal_api_key'), 'real');
  const old = fresh();
  const b = makeBridge();
  b.vault.set('fal_api_key', 'real2');
  await installSecretStorage(old.proto as never, old.storage, b.bridge);
  assert.equal(old.storage.getItem('fal_api_key'), 'real2');
});
