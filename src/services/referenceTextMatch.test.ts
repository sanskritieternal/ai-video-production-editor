import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesReferenceInText } from './referenceTextMatch.ts';

const sparrow = {
  type: 'character' as const,
  name: 'Mother Sparrow',
  tags: ['sparrow', 'animal'],
  description: 'A small brown-and-grey house sparrow with a soft round body, bright black eyes and a tiny grey cap, who sits very still on her nest.',
};

const clockShot = 'close shot, a round tower clock face with its hands at seven, silent bell tower above, soft pink-gold light. The bell tower above it stays quiet and still.';

test('a character is not matched by the common words of its description', () => {
  assert.equal(matchesReferenceInText(clockShot, sparrow), false);
});

test('a character is still matched by its name', () => {
  assert.equal(matchesReferenceInText('Mother Sparrow sits on the nest', sparrow), true);
});

test('a place or prop is still matched by its description words', () => {
  const bell = { type: 'prop' as const, name: 'The Great Bell', tags: [], description: 'A huge bronze bell hanging from thick beams in the tower, with a clapper inside.' };
  assert.equal(matchesReferenceInText('the huge bronze bell hangs from thick beams', bell), true);
});
