const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { looksSignedIn } = require('./midjourney-signin.js');

test('only a real sign-in cookie counts as signed in to Midjourney', () => {
  assert.equal(looksSignedIn([]), false);
  assert.equal(looksSignedIn(undefined), false);
  assert.equal(looksSignedIn([{ name: 'cf_clearance', value: 'abcdefghijklmnop' }, { name: '__cf_bm', value: 'abcdefghijklmnop' }]), false);
  assert.equal(looksSignedIn([{ name: '__Host-Midjourney.AuthUserTokenV3_i', value: 'eyJhbGciOiJIUzI1NiJ9.payload' }]), true);
  assert.equal(looksSignedIn([{ name: 'session', value: 'x' }]), false, 'an empty-looking value is not a sign-in');
});

test('asking for the Midjourney status does not open the browser window of a person who never signed in (APP-952)', () => {
  const source = fs.readFileSync(path.join(__dirname, 'midjourney-agent.js'), 'utf8');
  assert.match(source, /require\('\.\/midjourney-signin'\)/);
  const status = source.slice(source.indexOf('const status = async'), source.indexOf('// Show the login page'));
  assert.match(status, /hasSavedSignIn\(\)/);
  assert.ok(status.indexOf('hasSavedSignIn()') < status.indexOf('await probe()'), 'the sign-in check comes before the probe that opens the window');
  assert.match(status, /!win \|\| win\.isDestroyed\(\)/, 'a window that already exists is probed as before');
});
