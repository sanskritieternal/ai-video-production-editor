import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SAVE_SOON_EVENT, requestSaveSoon } from './saveSoon.ts';

test('requestSaveSoon sends the save event, and does nothing without a window', () => {
  assert.doesNotThrow(() => requestSaveSoon());
  const seen: string[] = [];
  (globalThis as any).window = { dispatchEvent: (event: Event) => { seen.push(event.type); return true; } };
  try { requestSaveSoon(); } finally { delete (globalThis as any).window; }
  assert.deepEqual(seen, [SAVE_SOON_EVENT]);
});

// App.tsx and the import button cannot be loaded by Node: check that they are wired to the event.
test('the package import asks for a save and the app saves after the next render', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(read('../components/PackageImportButton.tsx'), /requestSaveSoon\(\);/);
  const app = read('../App.tsx');
  assert.match(app, /window\.addEventListener\(SAVE_SOON_EVENT, onSaveSoon\)/);
  assert.match(app, /await nextPaint\(\);\n\s+await nextPaint\(\);\n\s+if \(!projectPathRef\.current\) return;\n\s+await saveProjectAtRef\.current\(undefined, \{ throwOnError: false \}\);/);
});
