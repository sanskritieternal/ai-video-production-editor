// A package the main process requires must be a "dependencies" entry of package.json: electron-builder leaves "devDependencies" out of the
// packaged app, and a missing module stops the main process before a window opens (3.2.159 was first built with opentype.js as a
// devDependency: the tests passed in the source tree and the packaged app showed an Error dialog and never started).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { builtinModules } = require('module');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const shipped = new Set([...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.optionalDependencies || {})]);
const dev = new Set(Object.keys(pkg.devDependencies || {}));
const builtins = new Set([...builtinModules, ...builtinModules.map((name) => `node:${name}`)]);
// Provided by the runtime, not by node_modules.
const provided = new Set(['electron']);
// Not in package.json, but present in the packaged app through another package (checked in the 3.2.159 app.asar with @electron/asar).
const reachedThroughOthers = new Set(['ws']);

const sourceFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sourceFiles(full);
  return /\.(js|cjs)$/.test(entry.name) && !/\.test\.(js|cjs)$/.test(entry.name) ? [full] : [];
});

const packageOf = (specifier) => (specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]);

test('every package the main process requires is shipped in the packaged app', () => {
  const missing = [];
  for (const file of sourceFiles(path.join(root, 'electron'))) {
    const text = fs.readFileSync(file, 'utf8');
    for (const match of text.matchAll(/\brequire\(\s*['"]([^'".\/][^'"]*)['"]\s*\)/g)) {
      const name = packageOf(match[1]);
      if (builtins.has(match[1]) || builtins.has(name) || provided.has(name) || reachedThroughOthers.has(name) || shipped.has(name)) continue;
      missing.push(`${path.relative(root, file)} requires ${name}${dev.has(name) ? ' (a devDependency: it is not packaged)' : ' (not in package.json)'}`);
    }
  }
  assert.deepEqual(missing, []);
});
