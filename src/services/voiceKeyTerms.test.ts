import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KEY_TERM_LIMIT, buildKeyTerms, cleanKeyTerm, keyTermsEnabled, keyTermsForTranscription, keyTermsInstruction, keyTermsNote, limitKeyTerms, setKeyTermsEnabled,
} from './voiceKeyTerms.ts';

const values = new Map<string, string>();
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: { localStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) } },
});

test('a key term is a short phrase of ElevenLabs-safe characters with a letter in it', () => {
  assert.equal(cleanKeyTerm('  Meera   Sharma '), 'Meera Sharma');
  assert.equal(cleanKeyTerm('નમસ્તે'), 'નમસ્તે');
  assert.equal(cleanKeyTerm('एकादशी'), 'एकादशी');
  for (const bad of ['', '   ', '---', 'a<b', 'a{b}', '[pause]', 'back\\slash', 'x'.repeat(51), 'one two three four five six', 'a-b-c-d-e-f']) assert.equal(cleanKeyTerm(bad), null, bad);
  assert.equal(cleanKeyTerm('one two three four five'), 'one two three four five');
  assert.equal(cleanKeyTerm('x'.repeat(50)), 'x'.repeat(50));
  assert.equal(cleanKeyTerm(42), null);
  assert.equal(cleanKeyTerm(null), null);
});

test('terms come from the characters first, then the written words of the pronunciation list, each once', () => {
  const result = buildKeyTerms({
    names: ['Meera', 'Ravi Kumar', 'meera', ''],
    pronunciations: [{ write: 'Ekadashi', say: 'Eka-dashi' }, { write: 'ravi kumar', say: 'x' }, { write: 'Meera', say: 'મીરા', language: 'gu' }, { write: 'AI', say: 'A I', voice: 'v1' }],
    extra: ['Ekadashi', 'Dhwani'],
  });
  assert.deepEqual(result.terms, ['Meera', 'Ravi Kumar', 'Ekadashi', 'AI', 'Dhwani']);
  assert.deepEqual(result.skipped, []);
  assert.equal(result.cut, 0);
});

test('words ElevenLabs would refuse are reported, and the limit cuts the rest and says how many', () => {
  const result = buildKeyTerms({ names: ['Fine', 'not <fine>', 'a b c d e f g'], pronunciations: [{ write: 'x'.repeat(60), say: 'y' }] });
  assert.deepEqual(result.terms, ['Fine']);
  assert.deepEqual(result.skipped, ['not <fine>', 'a b c d e f g', 'x'.repeat(60)]);
  const many = Array.from({ length: 130 }, (_, index) => 'name' + index);
  const limited = buildKeyTerms({ names: many });
  assert.equal(limited.terms.length, KEY_TERM_LIMIT);
  assert.equal(limited.cut, 30);
  assert.equal(limited.terms[0], 'name0');
  assert.equal(buildKeyTerms({ names: many }, 5).terms.length, 5);
  assert.equal(buildKeyTerms({ names: many }, 5000).terms.length, 130, 'a larger limit is allowed up to what ElevenLabs takes');
});

test('a list is cleaned before it is sent: valid, once each, not more than asked', () => {
  assert.deepEqual(limitKeyTerms(['A', 'a', 'B<', ' C ', 7, 'D'], 3), ['A', 'C', 'D']);
  assert.deepEqual(limitKeyTerms('not a list'), []);
  assert.deepEqual(limitKeyTerms(undefined), []);
  assert.equal(limitKeyTerms(Array.from({ length: 1200 }, (_, index) => 'w' + index)).length, 1000);
});

test('key terms are off until turned on, and then come from the characters and the saved pronunciation list', () => {
  values.clear();
  assert.equal(keyTermsEnabled(), false);
  assert.deepEqual(keyTermsForTranscription(['Meera'], [{ write: 'Ekadashi', say: 'x' }]), []);
  setKeyTermsEnabled(true);
  assert.equal(keyTermsEnabled(), true);
  assert.deepEqual(keyTermsForTranscription(['Meera'], [{ write: 'Ekadashi', say: 'x' }]), ['Meera', 'Ekadashi']);
  values.set('voice_studio_pronunciations_v1', JSON.stringify([{ write: 'Dhwani', say: 'x' }]));
  assert.deepEqual(keyTermsForTranscription(['Meera']), ['Meera', 'Dhwani'], 'the saved list is used when none is passed');
  setKeyTermsEnabled(false);
  assert.deepEqual(keyTermsForTranscription(['Meera']), []);
});

test('the Gemini sentence lists the terms, and the question names what the terms cost', () => {
  assert.equal(keyTermsInstruction([]), '');
  assert.equal(keyTermsInstruction(['Bad<']), '');
  assert.match(keyTermsInstruction(['Meera', 'Ekadashi']), /exactly like this wherever they are heard: Meera; Ekadashi\.$/);
  assert.equal(keyTermsNote('gemini', 0), '');
  assert.match(keyTermsNote('elevenlabs-scribe-v3', 1), /^ 1 key term go with it, which makes ElevenLabs charge 20% more/);
  assert.match(keyTermsNote('elevenlabs-scribe-v3', 12), /12 key terms/);
  assert.doesNotMatch(keyTermsNote('gemini', 3), /20%/);
});
