import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Audit F-031: the desktop app must not pack the website pages. The desktop build uses its own vite config that has only the editor page.
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('the desktop build script uses the desktop vite config and build:web does not', () => {
  const scripts = JSON.parse(read('package.json')).scripts;
  assert.ok(scripts.build.includes('vite build --config vite.desktop.config.ts'));
  assert.doesNotMatch(scripts['build:web'], /desktop/);
  assert.match(scripts['build:web'], /vite build/);
});

test('the desktop vite config builds the editor page only', () => {
  const src = read('vite.desktop.config.ts');
  const inputs = src.slice(src.indexOf('desktopInputs = {'), src.indexOf('};', src.indexOf('desktopInputs = {')));
  const pages = [...inputs.matchAll(/'([^']+[.]html)'/g)].map((m) => m[1]);
  assert.deepEqual(pages, ['studio.html']);
});

test('the website config still lists the website pages the desktop one leaves out', () => {
  const src = read('vite.config.ts');
  for (const page of ['landing.html', 'portal.html', 'pricing.html', 'studio.html']) assert.ok(src.includes("'" + page + "'"), page);
});

test('the desktop app loads the editor page, which the desktop build keeps', () => {
  assert.ok(read('electron/main.js').includes('dist/studio.html'));
});
