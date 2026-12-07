// Audit F-002: the main window's security settings are written out and stay that way.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const main = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
const preload = fs.readFileSync(path.join(__dirname, 'preload.js'), 'utf8');

test('the main window is sandboxed, isolated and has no Node integration', () => {
  const start = main.indexOf('preload: path.join(__dirname, \'preload.js\'),');
  assert.ok(start > 0, 'main window preferences not found');
  const prefs = main.slice(start, start + 900);
  assert.match(prefs, /sandbox:\s*true/);
  assert.match(prefs, /nodeIntegration:\s*false/);
  assert.match(prefs, /contextIsolation:\s*true/);
  assert.match(prefs, /webSecurity:\s*true/);
});

test('the preload only needs modules a sandboxed preload may use', () => {
  const required = [...preload.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(required)], ['electron']);
  const names = /const \{([^}]+)\} = require\('electron'\)/.exec(preload)?.[1].split(',').map((s) => s.trim()).sort();
  assert.deepEqual(names, ['contextBridge', 'ipcRenderer', 'webUtils']);
});
