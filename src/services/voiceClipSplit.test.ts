import test from 'node:test';
import assert from 'node:assert/strict';
import { splitIntoClips } from './voiceClipSplit.ts';

test('comment lines are never clips, in any way of splitting', () => {
  const text = 'First line.\n// a note about the tone\nSecond line.\n\n// another note\n\nThird paragraph.';
  assert.deepEqual(splitIntoClips(text, 'lines'), ['First line.', 'Second line.', 'Third paragraph.']);
  assert.deepEqual(splitIntoClips(text, 'paragraphs'), ['First line. Second line.', 'Third paragraph.']);
  assert.deepEqual(splitIntoClips(text, 'single'), ['First line.\nSecond line.\n\n\nThird paragraph.']);
  assert.deepEqual(splitIntoClips('// only notes\n// and more', 'lines'), []);
  assert.deepEqual(splitIntoClips('See https://example.com', 'lines'), ['See https://example.com']);
});
