// A script the main process starts by file name from its own folder is not found by bundling main.js: it must be an entry point of
// scripts/build-main.js, or dist-electron lacks it in development and in the packaged app (json-worker.js was missing that way).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const build = fs.readFileSync(path.join(root, 'scripts', 'build-main.js'), 'utf8');
const entries = new Set([...build.match(/entryPoints:\s*\[([^\]]*)\]/)[1].matchAll(/'electron\/([^']+)'/g)].map((match) => match[1]));

test('every script the main process starts from its own folder is built into dist-electron', () => {
  const started = new Set();
  for (const name of fs.readdirSync(__dirname)) {
    if (!name.endsWith('.js') || name.endsWith('.test.js')) continue;
    const text = fs.readFileSync(path.join(__dirname, name), 'utf8');
    for (const match of text.matchAll(/path\.join\(__dirname,\s*'([^'/]+\.js)'\)/g)) started.add(match[1]);
  }
  assert.ok(started.has('json-worker.js'));
  assert.deepEqual([...started].filter((name) => !entries.has(name)), []);
});

test('the packaged app takes the whole of dist-electron', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(pkg.build.files.includes('dist-electron/**/*'));
});
