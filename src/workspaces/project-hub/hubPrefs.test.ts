// hubPrefs.ts imports modules that node cannot load on their own, so the source is read as text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = readFileSync(fileURLToPath(new URL('./hubPrefs.ts', import.meta.url)), 'utf8').replace(/\r\n/g, '\n');

test('a Storyboard frame is rendered at most twice by the self-refine loop; Filming keeps three (APP-926)', () => {
  assert.match(source, /export const STORYBOARD_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS = 2;/);
  assert.match(source, /export const FILMING_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS = 3;/);
});
