import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path: string): string => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');

// APP-867: the light theme sets its colours on body[data-theme="light"]. A token that is built from them
// (var(--app-border-subtle)) must be declared on body, not :root: declared on :root it is worked out once
// with the dark values and every child inherits dark borders in the light theme.
test('--shell-hairline is declared on body so the light theme can change it (APP-867)', () => {
  const lines = read('index.css').split('\n');
  const at = lines.map((line, index) => (/^\s*--shell-hairline:/.test(line) ? index : -1)).filter((index) => index >= 0);
  assert.equal(at.length, 1, 'declared once');
  let selector = '';
  for (let i = at[0]; i >= 0; i -= 1) { if (/^[^\s].*\{\s*$/.test(lines[i])) { selector = lines[i].trim(); break; } }
  assert.ok(/^body\b/.test(selector), `declared in "${selector}", not in :root`);
});

// APP-866: the splash is drawn in its own root. A portal into document.body is detached when the fatal
// error screen clears the body, and React then fails with removeChild on a node that is not a child.
test('the splash overlay is not a portal into document.body (APP-866)', () => {
  const source = read('src/splash/SplashOverlay.tsx');
  assert.ok(!/createPortal/.test(source), 'no createPortal');
});
