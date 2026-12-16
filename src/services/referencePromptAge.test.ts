// APP-941: the age line "The person looks about N years old" must not go on a moth, a robot or another non-human character.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isNonHumanCharacter } from './referencePromptRules.ts';

const wick = {
  name: 'Wick',
  description: 'A small silver moth with wide wings that catch the light and two glowing antennae.',
  prompt: 'Wick, small silver moth, wide dusted wings catching the light, two glowing antennae, polished 3D animated look',
  tags: ['guide', 'moth'],
};

test('a moth with no word for a person is a non-human character', () => {
  assert.equal(isNonHumanCharacter(wick), true);
  assert.equal(isNonHumanCharacter({ name: 'Bolt', description: 'A friendly robot with one blue eye.', prompt: '', tags: [] }), true);
});

test('a hedgehog girl and a grandmother hedgehog keep the age line, because their words name a person', () => {
  assert.equal(isNonHumanCharacter({ name: 'Pip', description: 'A young hedgehog girl, about seven, round and bright-eyed.', prompt: 'Pip, small round brown hedgehog girl', tags: ['hero', 'hedgehog'] }), false);
  assert.equal(isNonHumanCharacter({ name: 'Gran Thistle', description: 'An elderly grandmother hedgehog with silver-grey spines.', prompt: '', tags: ['grandmother', 'hedgehog'] }), false);
});

test('an ordinary person is not a non-human character', () => {
  assert.equal(isNonHumanCharacter({ name: 'Maya', description: 'A tall courier in a green leather coat.', prompt: '', tags: [] }), false);
  assert.equal(isNonHumanCharacter({ name: 'Tomas', description: 'A man with a grey beard who keeps a cat.', prompt: '', tags: [] }), false);
});

test('the reference prompt only adds the age line for a character that is not non-human', () => {
  const source = readFileSync(new URL('../workspaces/project-hub/referencePrompts.ts', import.meta.url), 'utf8');
  assert.match(source, /reference\.baseAge && !isNonHumanCharacter\(reference\)/);
  assert.match(source, /The person looks about \$\{reference\.baseAge\} years old/);
});
