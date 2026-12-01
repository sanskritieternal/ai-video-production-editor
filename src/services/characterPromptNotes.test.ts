import test from 'node:test';
import assert from 'node:assert/strict';
import { characterMotionLinesForShot, characterReferenceNoteLines, characterRuleLinesForShot, notesAreOn } from './characterPromptNotes.ts';

const mira = { type: 'character', name: 'Mira Vale', useNotesInPrompts: true, doDontRules: 'Never smiles.  Never looks at the camera.', gestureNotes: 'Touches her ring when she lies; arms folded.', personalityNotes: 'Guarded, dry humour', designNotes: 'Angular shapes, charcoal and brass.' };
const jon = { type: 'character', name: 'Jon', useNotesInPrompts: true, doDontRules: 'Always wears the cap', gestureNotes: 'Slouches' };
const off = { type: 'character', name: 'Ana', doDontRules: 'Never runs', gestureNotes: 'Waves a lot', personalityNotes: 'Bubbly' };
const narrator = { type: 'character', name: 'Narrator', voiceOnly: true, useNotesInPrompts: true, doDontRules: 'Never seen', gestureNotes: 'None' };
const prop = { type: 'prop', name: 'Ring', useNotesInPrompts: true, doDontRules: 'Not a character' };
const refs = [mira, jon, off, narrator, prop];

test('a character whose switch is off adds nothing anywhere (the default, so old projects render the same)', () => {
  assert.equal(notesAreOn(off), false);
  assert.equal(notesAreOn({ type: 'character', useNotesInPrompts: false }), false);
  assert.equal(notesAreOn({ type: 'prop', useNotesInPrompts: true }), false);
  assert.deepEqual(characterReferenceNoteLines(off), []);
  assert.deepEqual(characterRuleLinesForShot(['Ana'], refs), []);
  assert.deepEqual(characterMotionLinesForShot(['Ana'], refs), []);
});

test('the reference picture of a character gets the design notes and the rules, in full', () => {
  assert.deepEqual(characterReferenceNoteLines(mira), ['Design notes: Angular shapes, charcoal and brass', 'Rules for Mira Vale: Never smiles. Never looks at the camera']);
  assert.deepEqual(characterReferenceNoteLines({ ...mira, designNotes: '  ', doDontRules: '' }), []);
  assert.deepEqual(characterReferenceNoteLines(prop), []);
});

test('a shot gets the rules of the characters in frame whose switch is on, in the shot order, with the project names', () => {
  assert.deepEqual(characterRuleLinesForShot(['jon', 'MIRA VALE', 'Ana', 'Ghost'], refs), ['Rules for Jon: Always wears the cap', 'Rules for Mira Vale: Never smiles. Never looks at the camera']);
  assert.deepEqual(characterRuleLinesForShot([], refs), []);
  // The same character named twice counts once; a voice-only character is never drawn.
  assert.deepEqual(characterRuleLinesForShot(['Jon', 'jon', 'Narrator'], refs), ['Rules for Jon: Always wears the cap']);
});

test('the motion writer gets the personality and the gestures of the characters in frame, in full', () => {
  assert.deepEqual(characterMotionLinesForShot(['Mira Vale', 'Jon'], refs), [
    'Mira Vale plays it: Guarded, dry humour',
    "Mira Vale's gestures and posture: Touches her ring when she lies; arms folded",
    "Jon's gestures and posture: Slouches",
  ]);
  assert.deepEqual(characterMotionLinesForShot(['Narrator'], refs), []);
  // Long text is not trimmed: the user chose the full text (plan 44).
  const long = 'x'.repeat(900);
  assert.equal(characterMotionLinesForShot(['Mira Vale'], [{ ...mira, gestureNotes: long }]).pop(), `Mira Vale's gestures and posture: ${long}`);
});
