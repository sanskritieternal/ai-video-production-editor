/** index.css must be plain text: a control character (for example a NUL from a mangled CSS escape) shows as garbage on screen and makes git treat the file as binary. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('index.css has no control characters other than tab and line breaks', () => {
  const text = readFileSync(new URL('../../index.css', import.meta.url), 'latin1');
  const bad: string[] = [];
  text.split('\n').forEach((line, i) => {
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(line)) bad.push(`line ${i + 1}`);
  });
  assert.deepEqual(bad, [], 'a CSS escape (a backslash and hex digits) was written through a shell or string that turned it into a control character; write the real character instead');
});
