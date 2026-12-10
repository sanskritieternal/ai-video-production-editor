import test from 'node:test';
import assert from 'node:assert/strict';
import { completeSpeakerFromVoice, describeAccent, factsFromEdgeVoice, factsFromElevenLabsVoice, voiceTypeFromFacts } from './voiceTraits.ts';

test('Edge: gender from the voice list, locale from the name even without the list', () => {
  assert.deepEqual(factsFromEdgeVoice('en-IN-NeerjaNeural', [{ name: 'en-IN-NeerjaNeural', locale: 'en-IN', gender: 'Female' }]), { gender: 'female', locale: 'en-IN' });
  assert.deepEqual(factsFromEdgeVoice('hi-IN-MadhurNeural'), { locale: 'hi-IN' });
  assert.deepEqual(factsFromEdgeVoice('nonsense'), {});
});

test('ElevenLabs: gender and accent from the labels; an unknown voice gives nothing', () => {
  const voices = [{ voice_id: 'x1', labels: { gender: 'male', accent: 'british_south', age: 'old' } }];
  assert.deepEqual(factsFromElevenLabsVoice('x1', voices), { gender: 'male', accent: 'british south' });
  assert.deepEqual(factsFromElevenLabsVoice('zz', voices), {});
});

test('accent words: label first, else the language and region of the locale, else nothing', () => {
  assert.equal(describeAccent({ accent: 'indian' }), 'indian accent');
  assert.equal(describeAccent({ locale: 'en-IN' }), 'English as spoken in India');
  assert.equal(describeAccent({ locale: 'hi-IN' }), 'Hindi as spoken in India');
  assert.equal(describeAccent({}), '');
});

test('the voice type is man or woman, never a child', () => {
  assert.equal(voiceTypeFromFacts({ gender: 'male' }), 'man');
  assert.equal(voiceTypeFromFacts({ gender: 'female' }), 'woman');
  assert.equal(voiceTypeFromFacts({}), null);
});

test('only what the character has not said is filled in', () => {
  const facts = { gender: 'female' as const, locale: 'en-IN' };
  const filled = completeSpeakerFromVoice({ type: 'character', name: 'Meera' }, facts);
  assert.equal(filled.voiceType, 'woman');
  assert.equal(filled.voiceNotes, 'English as spoken in India');
  const own = { type: 'character' as const, name: 'Meera', voiceType: 'girl' as const, voiceNotes: 'soft and shy' };
  assert.equal(completeSpeakerFromVoice(own, facts), own, 'her own words stay');
  const byNotes = completeSpeakerFromVoice({ type: 'character', voiceNotes: 'a deep male voice' }, facts);
  assert.equal(byNotes.voiceType, undefined, 'the notes already say who');
  assert.equal(byNotes.voiceNotes, 'a deep male voice');
  const aboutOnly = { type: 'character' as const, about: 'A tall old man' };
  assert.equal(completeSpeakerFromVoice(aboutOnly, facts).voiceType, undefined, 'the description says man');
});

test('no facts, or facts with nothing useful, leave the speaker as it is', () => {
  const speaker = { type: 'character' as const, name: 'Ravi' };
  assert.equal(completeSpeakerFromVoice(speaker, null), speaker);
  assert.equal(completeSpeakerFromVoice(speaker, {}), speaker);
});
