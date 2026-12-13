import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Audit A-018: the app had no skip link. The shell is too large to render under the plain test runner, so these read its source.
const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../../index.css', import.meta.url), 'utf8');

test('the first element of the app frame is a link to the main page area', () => {
  const frame = app.indexOf('<div className="app-shell app-frame">');
  assert.ok(frame > 0);
  const firstTag = app.slice(frame + 40).trimStart();
  assert.ok(firstTag.startsWith('<a'), 'the skip link comes before the dialogs and the header');
  assert.match(firstTag.slice(0, 300), /className="app-skip-link"\s+href="#app-main"/);
});

test('the main area carries the id the skip link points at and can take focus', () => {
  assert.match(app, /<main id="app-main" tabIndex=\{-1\} ref=\{mainSurfaceRef\}/);
});

test('the skip link is hidden until it has keyboard focus', () => {
  assert.match(css, /\.app-skip-link\s*{[^}]*transform:\s*translateY\(-300%\)/);
  assert.match(css, /\.app-skip-link:focus[^{]*{\s*transform:\s*none/);
});
