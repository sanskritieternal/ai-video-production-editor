import assert from 'node:assert/strict';
import test from 'node:test';
import { handAddedContext, matchesReferenceInText, mergeShotContext } from './referenceTextMatch.ts';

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

test('a prop is matched by its name, not by style words shared with the shot', () => {
  const handbell = { type: 'prop' as const, name: 'Test Brass Handbell', tags: [], description: 'A small bright brass handbell with a wooden handle, polished 3D family animation look' };
  const clock = 'close shot, a round tower clock face, silent bell tower above, 3D family animation. The tower clock reaches seven.';
  assert.equal(matchesReferenceInText(clock, handbell), false);
  assert.equal(matchesReferenceInText('Juno rings the Test Brass Handbell high', handbell), true);
});

test('a place is still matched by its description, but not by look words alone', () => {
  const square = { type: 'environment' as const, name: 'Pennywhistle Town Square', tags: [], description: 'A cobbled hillside square with a round stone fountain, shuttered peach cottages and a tall blue-roofed clock tower, polished 3D family animation look' };
  assert.equal(matchesReferenceInText('wide shot of a cobbled hillside square, stone fountain and shuttered cottages at dawn', square), true);
  assert.equal(matchesReferenceInText('close shot of a round brass bell, polished 3D family animation look', square), false);
});

test('context saved by the app is dropped and what was added by hand stays', () => {
  const saved = [
    { name: 'Mother Sparrow', matchedBy: 'listed' as const },
    { name: 'Moonlit lantern' },
    { name: 'Test Brass Handbell', matchedBy: 'text' as const },
  ];
  assert.deepEqual(handAddedContext(saved).map((entry) => entry.name), ['Moonlit lantern']);
  assert.deepEqual(handAddedContext(undefined), []);
});

test('a shot is made with its hand-added context and what the app works out now, not what it saved before', () => {
  const stored = [
    { id: 'ctx-2-sparrow-wardrobe', name: 'Mother Sparrow', matchedBy: 'listed' as const },
    { id: 'ctx-2-handbell-props', name: 'Test Brass Handbell', matchedBy: 'listed' as const },
    { id: 'manual-1', name: 'Moonlit lantern' },
  ];
  const fresh = [
    { id: 'ctx-2-square-lighting', name: 'Pennywhistle Town Square', matchedBy: 'listed' as const },
    { id: 'manual-1', name: 'Moonlit lantern' },
  ];
  assert.deepEqual(mergeShotContext(stored, fresh).map((entry) => entry.name), ['Moonlit lantern', 'Pennywhistle Town Square']);
  assert.deepEqual(mergeShotContext(undefined, fresh).map((entry) => entry.id), ['ctx-2-square-lighting', 'manual-1']);
});

test('tags that repeat the style line and the time of day do not attach a prop to a shot', () => {
  const handbell = { type: 'prop' as const, name: 'Test Brass Handbell', tags: ['prop-design', 'brass-handbell', 'wooden-handle', '3d-family-animation', 'warm-morning-light'], description: '' };
  const clock = 'SCENE 01 - THE SILENT MORNING. close shot, a round tower clock face, silent bell tower above, soft pink-gold light, 3D family animation.';
  assert.equal(matchesReferenceInText(clock, handbell), false);
  assert.equal(matchesReferenceInText('Juno rings the brass handbell with its wooden handle', handbell), true);
});

test('a voice-only narrator is never matched from a shot text, so the review does not list them in frame', () => {
  const narrator = { type: 'character' as const, name: 'Narrator', voiceOnly: true, description: 'An unseen man who narrates the film from start to finish.' };
  const spoken = 'SCENE 04 palm-leaf manuscripts on a desk. AUDIO: Narrator speaks the line. Faint room tone.';
  assert.equal(matchesReferenceInText(spoken, narrator), false);
  // the same name on a character who IS on screen still matches
  assert.equal(matchesReferenceInText(spoken, { ...narrator, voiceOnly: false }), true);
  assert.equal(matchesReferenceInText(spoken, { type: 'character' as const, name: 'The Hearth Keeper', description: 'A woman in her sixties' }), false);
});
