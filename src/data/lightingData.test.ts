import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIGHTING_PROMPTS } from './promptPhrases.ts';

// lightingData.ts imports pictures, so Node cannot load it: read its source instead (same approach as styleDataExtra.test.ts).
const src = readFileSync(new URL('./lightingData.ts', import.meta.url), 'utf8');
const presets = src.slice(src.indexOf('export const LIGHTING_PRESETS'));
const ids = [...presets.matchAll(/^\s*id:\s*'([^']+)'/gm)].map((m) => m[1]);
const labels = [...presets.matchAll(/^\s*label:\s*'([^']+)'/gm)].map((m) => m[1]);
const promptKeys = [...presets.matchAll(/prompt:\s*LIGHTING_PROMPTS\["([^"]+)"\]/g)].map((m) => m[1]);

test('lighting presets: there are some, ids and labels are unique and ids are lower-case words (B-041)', () => {
  assert.ok(ids.length >= 20, `found ${ids.length} presets`);
  assert.equal(new Set(ids).size, ids.length, 'duplicate id');
  assert.equal(new Set(labels).size, labels.length, 'duplicate label');
  for (const id of ids) assert.match(id, /^[a-z0-9][a-z0-9_-]*$/, id);
});

test('lighting presets: each one takes its prompt from LIGHTING_PROMPTS under its own id, and that prompt exists', () => {
  assert.equal(promptKeys.length, ids.length);
  promptKeys.forEach((key, i) => {
    assert.equal(key, ids[i], `preset ${ids[i]} reads the prompt of "${key}"`);
    const text = (LIGHTING_PROMPTS as Record<string, string>)[key];
    assert.ok(typeof text === 'string' && text.trim().length > 10, `no prompt text for ${key}`);
  });
});
