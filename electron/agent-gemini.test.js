const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { resolveGeminiLaunch, pickAuthMethod, isAuthError, readGeminiModels, geminiLoginStatus, describeGeminiFailure } = require('./agent-gemini');

const methods = [{ id: 'oauth-personal' }, { id: 'gemini-api-key' }, { id: 'vertex-ai' }, { id: 'gateway' }];

test('on Windows the package entry runs under Electron; elsewhere the executable runs', () => {
  const dir = path.join('C:', 'Users', 'me', 'AppData', 'Roaming', 'npm');
  const manifest = path.join(dir, 'node_modules', '@google', 'gemini-cli', 'package.json');
  const entry = path.join(dir, 'node_modules', '@google', 'gemini-cli', 'bundle', 'gemini.js');
  const launch = resolveGeminiLaunch({ dirs: ['C:\\nothing', dir], platform: 'win32', exists: (file) => file === manifest || file === entry, readJson: () => ({ version: '0.70.0', bin: { gemini: 'bundle/gemini.js' } }), execPath: 'electron.exe' });
  assert.deepEqual(launch, { command: 'electron.exe', args: [entry, '--acp'], electronAsNode: true, entry, version: '0.70.0' });
  assert.equal(resolveGeminiLaunch({ dirs: [dir], platform: 'win32', exists: () => false }), null);
  assert.deepEqual(resolveGeminiLaunch({ platform: 'linux', findExecutable: (name) => `/usr/bin/${name}` }), { command: '/usr/bin/gemini', args: ['--acp'], electronAsNode: false, entry: '/usr/bin/gemini', version: null });
  assert.equal(resolveGeminiLaunch({ platform: 'linux', findExecutable: () => null }), null);
});

test('a string bin entry and a missing entry file are handled', () => {
  const dir = '/d';
  const manifest = path.join(dir, 'node_modules', '@google', 'gemini-cli', 'package.json');
  const entry = path.join(dir, 'node_modules', '@google', 'gemini-cli', 'x.js');
  assert.equal(resolveGeminiLaunch({ dirs: [dir], platform: 'win32', exists: (file) => file === manifest || file === entry, readJson: () => ({ bin: 'x.js' }), execPath: 'e' }).entry, entry);
  assert.equal(resolveGeminiLaunch({ dirs: [dir], platform: 'win32', exists: (file) => file === manifest, readJson: () => ({ bin: 'x.js' }), execPath: 'e' }), null);
});

test('the sign-in method follows what the environment holds', () => {
  assert.equal(pickAuthMethod(methods, { GEMINI_API_KEY: 'k' }), 'gemini-api-key');
  assert.equal(pickAuthMethod(methods, { GOOGLE_CLOUD_PROJECT: 'p' }), 'vertex-ai');
  assert.equal(pickAuthMethod(methods, {}), 'oauth-personal');
  assert.equal(pickAuthMethod([{ id: 'gateway' }], {}), 'gateway');
  assert.equal(pickAuthMethod([], {}), null);
  assert.equal(pickAuthMethod(undefined, {}), null);
});

test('the error a session gives before sign-in is recognised', () => {
  assert.equal(isAuthError(new Error('Gemini API key is missing or not configured.')), true);
  assert.equal(isAuthError(new Error('Authentication required')), true);
  assert.equal(isAuthError(new Error('socket hang up')), false);
});

test('models from session/new become picker entries', () => {
  const session = { models: { currentModelId: 'auto', availableModels: [{ modelId: 'auto', name: 'Auto' }, { modelId: 'gemini-2.5-pro' }] } };
  assert.deepEqual(readGeminiModels(session), { kind: 'set_model', current: 'auto', models: [{ value: 'auto', name: 'Auto' }, { value: 'gemini-2.5-pro', name: 'gemini-2.5-pro' }] });
  assert.equal(readGeminiModels({}), null);
  assert.equal(readGeminiModels({ models: { availableModels: [] } }), null);
});

test('login status only reads the environment, never a login file', () => {
  assert.equal(geminiLoginStatus({ GEMINI_API_KEY: 'x' }), 'likely');
  assert.equal(geminiLoginStatus({}), 'unknown');
});

test('failures are explained in one sentence', () => {
  assert.match(describeGeminiFailure('Error: Gemini API key is missing or not configured.', 1), /not signed in or its key was refused/);
  assert.match(describeGeminiFailure('429 RESOURCE_EXHAUSTED', 1), /usage limit/);
  assert.match(describeGeminiFailure('getaddrinfo ENOTFOUND generativelanguage', 1), /network/);
  assert.match(describeGeminiFailure('boom\nsomething odd', 3), /something odd/);
});
