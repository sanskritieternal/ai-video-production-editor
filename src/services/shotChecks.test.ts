import test from 'node:test';
import assert from 'node:assert/strict';

import { ageFlags, audioFlags, clearAudioFlags, mergeQa, parseVisionAnswer, textFlags, unexpectedTextFlags, withoutClockNumerals } from './shotChecks.ts';

test('a peak at 0 dB is flagged on any clip', () => {
  const flags = audioFlags({ hasAudio: true, meanDb: -17.7, maxDb: -0.0 }, { hasNarration: true });
  assert.deepEqual(flags.map((flag) => flag.code), ['audio-peak']);
  assert.deepEqual(audioFlags({ hasAudio: true, meanDb: -18, maxDb: -3 }, { hasNarration: true }), []);
});

test('the peaks of a normal video-model clip (-1 to -0.2 dB) are not flagged; only a clip that reaches 0 dB is', () => {
  // the peaks measured on the 38 clips of the Agni film that were flagged at the old -0.5 dB level or close to it
  for (const maxDb of [-1.0, -0.8, -0.6, -0.4, -0.3, -0.2]) {
    assert.deepEqual(audioFlags({ hasAudio: true, meanDb: -18, maxDb }, { hasNarration: true }), [], `${maxDb} dB`);
  }
  for (const maxDb of [-0.1, -0.0, 0, 0.3]) {
    assert.deepEqual(audioFlags({ hasAudio: true, meanDb: -18, maxDb }, { hasNarration: true }).map((flag) => flag.code), ['audio-peak'], `${maxDb} dB`);
  }
});

test('sound on a clip with no narration is flagged, unless the sound was removed or it is only room tone', () => {
  assert.deepEqual(audioFlags({ hasAudio: true, meanDb: -21.5, maxDb: -6.6 }, { hasNarration: false }).map((flag) => flag.code), ['audio-unplanned']);
  assert.deepEqual(audioFlags({ hasAudio: true, meanDb: -21.5, maxDb: -6.6 }, { hasNarration: false, audioRemoved: true }), []);
  assert.deepEqual(audioFlags({ hasAudio: true, meanDb: -38.9, maxDb: -20 }, { hasNarration: false }), []);
  assert.deepEqual(audioFlags({ hasAudio: false, meanDb: null, maxDb: null }, { hasNarration: false }), []);
});

test('card words are compared with the words read from the frame', () => {
  assert.deepEqual(textFlags('The Fire Within', ['THE FIRE WITHIN']), []);
  const extra = textFlags('The Fire Within', ['THE FIRE WITHIN', 'FLAME & WATER STUDIO']);
  assert.deepEqual(extra.map((flag) => flag.code), ['text-extra']);
  assert.match(extra[0].message, /flame, water, studio/);
  const missing = textFlags('Living in Rhythm', ['Living', 'CHAPTER ONE']);
  assert.deepEqual(missing.map((flag) => flag.code), ['text-missing', 'text-extra']);
});

test('text in a frame that should have none is flagged', () => {
  assert.deepEqual(unexpectedTextFlags([]), []);
  assert.equal(unexpectedTextFlags(['OPEN'])[0].code, 'text-unexpected');
});

test('a character who looks far from the stated age is flagged', () => {
  assert.deepEqual(ageFlags(35, 55, 'The Seeker').map((flag) => flag.code), ['age']);
  assert.deepEqual(ageFlags(35, 40, 'The Seeker'), []);
  assert.deepEqual(ageFlags(undefined, 55, 'The Seeker'), []);
  assert.deepEqual(ageFlags(35, null, 'The Seeker'), []);
});

test('the vision answer is read from JSON, even inside other words', () => {
  assert.deepEqual(parseVisionAnswer('Here: {"text":["THE FIRE WITHIN"," "],"personAge":null} done'), { text: ['THE FIRE WITHIN'], personAge: null });
  assert.deepEqual(parseVisionAnswer('{"text":[],"personAge":58}'), { text: [], personAge: 58 });
  assert.equal(parseVisionAnswer('no json here'), null);
  assert.equal(parseVisionAnswer('{broken'), null);
});

test('a new check replaces its old flags and keeps the others', () => {
  const first = mergeQa(undefined, [{ code: 'audio-peak', message: 'a' }, { code: 'text-extra', message: 'b' }], ['audio', 'text'], 't1');
  const second = mergeQa(first, [], ['text'], 't2');
  assert.deepEqual(second.flags.map((flag) => flag.code), ['audio-peak']);
  assert.deepEqual(second.checked.sort(), ['audio', 'text']);
  assert.equal(second.at, 't2');
});

test('removing a clip\'s sound drops its sound flags and keeps the others', () => {
  const qa = { at: 't', checked: ['audio' as const], flags: [{ code: 'audio-peak', message: 'a' }, { code: 'text-extra', message: 'b' }] };
  assert.deepEqual(clearAudioFlags(qa)?.flags.map((flag) => flag.code), ['text-extra']);
  assert.equal(clearAudioFlags(undefined), undefined);
});

test('the numerals of a clock face are not text that should not be there (APP-110)', () => {
  // What the vision model read off the clock in shot 2 of the Juno film.
  assert.deepEqual(unexpectedTextFlags(['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']), []);
  assert.deepEqual(unexpectedTextFlags(['12', '3', '6', '9']), []);
  // A sign next to a clock is still flagged, without the numerals in the message.
  const flags = unexpectedTextFlags(['XII', 'III', 'VI', 'BAKERY']);
  assert.equal(flags.length, 1);
  assert.match(flags[0].message, /bakery/);
  assert.ok(!/xii|iii/.test(flags[0].message), flags[0].message);
  // Extra words on a card also ignore a clock face.
  assert.deepEqual(textFlags('Juno', ['JUNO', 'XII', 'III', 'VI']), []);
});

test('one or two numerals are still read as text', () => {
  assert.equal(unexpectedTextFlags(['II'])[0].code, 'text-unexpected');
  assert.equal(unexpectedTextFlags(['XII', 'VI'])[0].code, 'text-unexpected');
  assert.deepEqual(withoutClockNumerals(['i', 'am', 'here']), ['i', 'am', 'here']);
  assert.deepEqual(withoutClockNumerals(['xii', 'iii', 'vi', 'open']), ['open']);
});
