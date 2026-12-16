// APP-943: the Characters card on the Concept page offers Start over from the text, as the prop and environment cards do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./ConceptPhase.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('the character card passes the start-over action, which makes the picture from the text alone', () => {
  const at = source.indexOf('detailsLabel="Character Sheet"');
  assert.ok(at > 0, 'the character card is found');
  const window = source.slice(at, at + 900);
  assert.match(window, /onRegenerateFromText=\{async \(id\) => \{\s*await regenerateReferenceImage\(id, \{ fromText: true \}\);/);
});

test('the prop, environment and character cards all pass it', () => {
  const count = (source.match(/onRegenerateFromText=\{/g) || []).length;
  assert.ok(count >= 4, `expected at least 4 cards, found ${count}`);
});
