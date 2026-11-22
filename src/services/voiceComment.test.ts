import test from 'node:test';
import assert from 'node:assert/strict';
import { countComments, isCommentLine, stripComments } from './voiceComment.ts';

test('a comment line starts with // and nothing else is one', () => {
  for (const line of ['// a note', '   // indented', '\t//x', '//']) assert.equal(isCommentLine(line), true, line);
  for (const line of ['https://example.com', 'Ravi: // not a comment', 'a // b', '/ / x', '', '   ', '\\//']) assert.equal(isCommentLine(line), false, line);
  assert.equal(isCommentLine(null as never), false);
  assert.equal(isCommentLine(undefined as never), false);
});

test('comment lines go with their line break and every other line stays exactly as it was', () => {
  assert.equal(stripComments('A\n// c\nB'), 'A\nB');
  assert.equal(stripComments('A\r\n// c\r\nB'), 'A\r\nB');
  assert.equal(stripComments('// a\n// b'), '');
  assert.equal(stripComments('// a\nB'), 'B');
  assert.equal(stripComments('A\n\n// c\n\nB'), 'A\n\n\nB', 'the blank lines round it stay: it is still a paragraph break');
  assert.equal(stripComments('See https://x.y and Ravi: a // b'), 'See https://x.y and Ravi: a // b');
  assert.equal(stripComments('no comment here'), 'no comment here');
  assert.equal(stripComments(''), '');
  assert.equal(stripComments(null as never), '');
});

test('comment lines are counted', () => {
  assert.equal(countComments('A\n// c\nB\n  // d\n'), 2);
  assert.equal(countComments('nothing'), 0);
  assert.equal(countComments(''), 0);
});
