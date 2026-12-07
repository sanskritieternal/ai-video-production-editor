import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSha256, normalizeSha256, sha256Hex } from './sha256Check.ts';

const ABC = new TextEncoder().encode('abc');
const ABC_HASH = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

test('hashes a known text', async () => {
  assert.equal(await sha256Hex(ABC), ABC_HASH);
});

test('accepts upper case and a sha256: prefix, and refuses text that is not a hash', () => {
  assert.equal(normalizeSha256(`SHA256:${ABC_HASH.toUpperCase()}`), ABC_HASH);
  assert.equal(normalizeSha256('1234'), null);
  assert.equal(normalizeSha256(undefined), null);
  assert.equal(normalizeSha256(ABC_HASH + '0'), null);
});

test('a matching hash passes, a different one is refused, none lists nothing to check', async () => {
  assert.equal((await checkSha256(ABC, ABC_HASH)).ok, true);
  const wrong = await checkSha256(ABC, '0'.repeat(64));
  assert.equal(wrong.ok, false);
  assert.equal(wrong.actual, ABC_HASH);
  assert.equal((await checkSha256(ABC, undefined)).ok, true);
  // a listed hash that is not a hash at all is treated as none rather than blocking the file for a typo
  assert.equal((await checkSha256(ABC, 'not a hash')).expected, null);
});

test('a plugin LUT is checked against its listed hash before it is read (audit F-018)', async () => {
  // pluginService imports extensionless modules the plain runner cannot load, so the order is checked in its source.
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../services/pluginService.ts', import.meta.url), 'utf8');
  const check = source.indexOf('checkSha256(bytes, asset.sha256)');
  const parse = source.indexOf('parseCubeLut(new TextDecoder().decode(bytes))');
  assert.ok(check > 0 && parse > check, 'the hash check must come before the LUT is parsed');
  assert.match(source, /does not match the SHA-256 the plugin lists/);
});
