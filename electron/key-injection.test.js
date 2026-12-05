const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ki = require('./key-injection');

const secrets = { fal_api_key: 'fal-real:secret', gemini_api_key: 'AIzaREAL', replicate_api_key: 'r8_real' };
const get = (name) => secrets[name];

test('the placeholder in a header is replaced by the key, only on the key\'s own hosts', () => {
  const ok = ki.rewriteRequest({ url: 'https://queue.fal.run/fal-ai/x', headers: { Authorization: `Key ${ki.PLACEHOLDER}`, Accept: 'a' } }, get);
  assert.equal(ok.headers.Authorization, 'Key fal-real:secret');
  assert.equal(ok.headers.Accept, 'a');
  assert.equal(ok.name, 'fal_api_key');
  // the same placeholder sent to another provider's host or to an unknown host is left alone: the key cannot leak there
  assert.equal(ki.rewriteRequest({ url: 'https://api.replicate.com/v1', headers: { Authorization: `Key ${ki.PLACEHOLDER}` } }, (n) => (n === 'fal_api_key' ? 'x' : undefined)).headers, null);
  assert.equal(ki.rewriteRequest({ url: 'https://evil.example.com/steal', headers: { Authorization: `Key ${ki.PLACEHOLDER}` } }, get).headers, null);
  assert.equal(ki.rewriteRequest({ url: 'https://fal.run.evil.com/x', headers: { Authorization: ki.PLACEHOLDER } }, get).headers, null, 'a look-alike host is not a match');
  assert.equal(ki.rewriteRequest({ url: 'https://notfal.run/x', headers: { Authorization: ki.PLACEHOLDER } }, get).headers, null);
});

test('a key in the URL query is replaced and encoded, and plain http never gets a key', () => {
  const ok = ki.rewriteRequest({ url: `https://generativelanguage.googleapis.com/v1/models?key=${ki.PLACEHOLDER}&alt=sse` }, get);
  assert.equal(ok.url, 'https://generativelanguage.googleapis.com/v1/models?key=AIzaREAL&alt=sse');
  const odd = ki.rewriteRequest({ url: `https://api.replicate.com/v1?t=${ki.PLACEHOLDER}` }, () => 'a b&c');
  assert.equal(odd.url, 'https://api.replicate.com/v1?t=a%20b%26c');
  assert.equal(ki.rewriteRequest({ url: `http://api.replicate.com/v1?t=${ki.PLACEHOLDER}` }, get).url, null);
  assert.equal(ki.ruleFor('not a url'), null);
});

test('without a stored key nothing is replaced, and a request without the placeholder is untouched', () => {
  assert.equal(ki.rewriteRequest({ url: 'https://api.x.ai/v1', headers: { Authorization: `Bearer ${ki.PLACEHOLDER}` } }, get).headers, null);
  const none = ki.rewriteRequest({ url: 'https://fal.run/x', headers: { Authorization: 'Key own-key' } }, get);
  assert.equal(none.headers, null);
  assert.equal(none.replaced, 0);
});

test('the managed-mode setting is off by default and survives a restart', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-ki-'));
  const file = path.join(dir, 'managed-keys.json');
  assert.equal(ki.readMode(file), false);
  ki.writeMode(file, true);
  assert.equal(ki.readMode(file), true);
  ki.writeMode(file, false);
  assert.equal(ki.readMode(file), false);
  fs.writeFileSync(file, 'garbage');
  assert.equal(ki.readMode(file), false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('while managed mode runs the page is given the placeholder for managed names only', () => {
  const stored = { fal_api_key: 'fal-real', custom_endpoint_key_a: 'own' };
  assert.deepEqual(ki.secretsForPage(stored, true), { fal_api_key: ki.PLACEHOLDER, custom_endpoint_key_a: 'own' });
  assert.deepEqual(ki.secretsForPage(stored, false), stored);
  assert.equal(stored.fal_api_key, 'fal-real', 'the main process keeps the real key');
});

test('switching managed mode off while it runs needs a yes; other changes do not ask', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avpe-ki-'));
  const filePath = path.join(dir, 'managed-keys.json');
  let asked = 0;
  const confirm = (answer) => async () => { asked += 1; return answer; };
  assert.deepEqual(await ki.changeMode({ filePath, enabled: true, active: false, confirm: confirm(false) }), { ok: true, restartNeeded: true });
  assert.deepEqual(await ki.changeMode({ filePath, enabled: false, active: false, confirm: confirm(false) }), { ok: true, restartNeeded: true });
  assert.equal(asked, 0);
  ki.writeMode(filePath, true);
  assert.deepEqual(await ki.changeMode({ filePath, enabled: false, active: true, confirm: confirm(false) }), { ok: false, restartNeeded: false });
  assert.equal(ki.readMode(filePath), true, 'a refusal leaves it on');
  assert.equal((await ki.changeMode({ filePath, enabled: false, active: true, confirm: confirm(true) })).ok, true);
  assert.equal(ki.readMode(filePath), false);
  assert.equal(asked, 2);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the placeholder saved back by the page is recognised, a real key is not', () => {
  assert.equal(ki.isPlaceholder(ki.PLACEHOLDER), true);
  assert.equal(ki.isPlaceholder(` ${ki.PLACEHOLDER} `), true);
  assert.equal(ki.isPlaceholder('r8_real'), false);
  assert.equal(ki.isPlaceholder(undefined), false);
});
