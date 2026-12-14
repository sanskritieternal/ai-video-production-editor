import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = readFileSync(fileURLToPath(new URL('./AuthScreen.tsx', import.meta.url)), 'utf8');

test('the sign-in screen asks no outside host for a picture (APP-860)', () => {
  assert.ok(!/https?:\/\/[^\s"']*\.(?:jpe?g|png|webp|gif)/i.test(source), 'no remote picture file');
  assert.ok(!/unsplash\.com/i.test(source), 'no picture host');
  assert.ok(!/<img\b[^>]*src=\s*["']https?:/i.test(source), 'no <img> with a remote src');
  assert.ok(source.includes('auth-screen__backdrop'), 'the local backdrop is used');
});
