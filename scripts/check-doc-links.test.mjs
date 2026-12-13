// Active Markdown documents must not contain broken local links (APP-800).
// Historical evidence folders are listed in HISTORICAL inside check-doc-links.mjs and are not checked.
// Fix a failure by correcting the link; run `node scripts/check-doc-links.mjs` to see them all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scan, isHistorical } from './check-doc-links.mjs';

test('no broken local links in active Markdown documents', () => {
  const r = scan();
  const lines = r.active.map((b) => `${b.file}:${b.line} -> ${b.target}`);
  assert.deepEqual(lines, [], 'Broken links:\n' + lines.join('\n'));
});

test('the historical folders are the only ones skipped', () => {
  assert.equal(isHistorical('future-improve/README.md'), true);
  assert.equal(isHistorical('docs/history/x/after/a.md'), true);
  assert.equal(isHistorical('docs/FIRST_10_MINUTES.md'), false);
  assert.equal(isHistorical('README.md'), false);
});
