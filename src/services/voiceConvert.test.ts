import test from 'node:test';
import assert from 'node:assert/strict';
import { lockVoice, type CharacterLike } from './characterVoice.ts';
import { clipLanguage, convertedFileName, describeTargets, keepsWordTimings, planCharacterConversions } from './voiceConvert.ts';

const locked = (engine: string, voice: string) => lockVoice({ engine, voice, rate: 0, pitch: 0, volume: 0 }, {}, '2026-11-21T00:00:00.000Z');
const characters: CharacterLike[] = [
  { id: 'c1', name: 'Meera Sharma', type: 'character', voiceProfile: locked('elevenlabs', 'eleven-meera') },
  { id: 'c2', name: 'Ravi', type: 'character', voiceProfile: locked('edge', 'hi-IN-MadhurNeural') },
  { id: 'c3', name: 'Kiran', type: 'character' },
  { id: 'c4', name: 'Asha', type: 'character', voiceProfile: locked('elevenlabs', 'eleven-asha') },
];

test('clips of a character with a locked ElevenLabs voice are planned; the rest are skipped with a reason', () => {
  const plan = planCharacterConversions([
    { id: 'a', speaker: 'Meera', voice: { engine: 'edge', voice: 'hi-IN-SwaraNeural' } },
    { id: 'b', speaker: null },
    { id: 'c', speaker: 'Ravi' },
    { id: 'd', speaker: 'Kiran' },
    { id: 'e', speaker: 'Nobody' },
    { id: 'f', speaker: 'Meera', voice: { engine: 'elevenlabs', voice: 'eleven-meera' } },
    { id: 'g', speaker: 'Asha', convertedTo: 'eleven-asha' },
    { id: 'h', speaker: 'Asha', convertedTo: 'someone-else' },
    { id: 'i', speaker: 'Meera Sharma' },
  ], characters);
  assert.deepEqual(plan.items.map((item) => [item.clipId, item.target.voiceId, item.target.label, item.target.characterId]), [
    ['a', 'eleven-meera', 'Meera Sharma', 'c1'], ['h', 'eleven-asha', 'Asha', 'c4'], ['i', 'eleven-meera', 'Meera Sharma', 'c1'],
  ]);
  assert.deepEqual(plan.skipped.map((entry) => [entry.clipId, entry.reason]), [
    ['b', 'it has no speaker name'],
    ['c', "Ravi's locked voice is on Edge; only an ElevenLabs voice can be changed into"],
    ['d', 'Kiran is not a character with a locked voice'],
    ['e', 'Nobody is not a character with a locked voice'],
    ['f', 'it is already in that voice'],
    ['g', 'it is already in that voice'],
  ]);
  assert.equal(describeTargets(plan), 'Meera Sharma (2 lines), Asha (1 line)');
  assert.equal(describeTargets({ items: [], skipped: [] }), '');
});

test('a locked voice that cannot be used is not a target', () => {
  const broken: CharacterLike[] = [{ id: 'x', name: 'Zed', type: 'character', voiceProfile: locked('elevenlabs', '') }];
  const plan = planCharacterConversions([{ id: 'a', speaker: 'Zed' }], broken);
  assert.deepEqual(plan.items, []);
  assert.equal(plan.skipped.length, 1);
});

test('the language of a clip comes from an Edge or Azure voice name only', () => {
  assert.equal(clipLanguage({ engine: 'edge', voice: 'hi-IN-SwaraNeural' }), 'hi');
  assert.equal(clipLanguage({ engine: 'azure', voice: 'gu-IN-DhwaniNeural' }), 'gu');
  assert.equal(clipLanguage({ engine: 'elevenlabs', voice: 'hi-IN-SwaraNeural' }), '');
  assert.equal(clipLanguage({ engine: 'gemini', voice: 'Kore' }), '');
  assert.equal(clipLanguage(undefined), '');
});

test('word times of the original are kept only when the changed clip is about as long', () => {
  assert.equal(keepsWordTimings(4, 4.1), true);
  assert.equal(keepsWordTimings(4, 4.2), true);
  assert.equal(keepsWordTimings(4, 4.3), false);
  assert.equal(keepsWordTimings(4, 3.7), false);
  assert.equal(keepsWordTimings(undefined, 4), false);
  assert.equal(keepsWordTimings(0, 0), false);
  assert.equal(keepsWordTimings(4, Number.NaN), false);
});

test('a changed clip is named after the original and the voice, once', () => {
  assert.equal(convertedFileName('Aria_Hello_there.mp3', 'Meera Sharma'), 'Aria_Hello_there_as_Meera_Sharma.mp3');
  assert.equal(convertedFileName('Aria_Hello_there_as_Meera_Sharma.mp3', 'Ravi'), 'Aria_Hello_there_as_Ravi.mp3');
  assert.equal(convertedFileName('', '***'), 'voice_as_voice.mp3');
  assert.equal(convertedFileName('line.wav', 'राधा'), 'line_as_राधा.mp3');
});
