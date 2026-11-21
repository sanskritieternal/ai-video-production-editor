import test from 'node:test';
import assert from 'node:assert/strict';
import { lockVoice, type CharacterLike } from './characterVoice.ts';
import { castIsMixed, planCast } from './voiceCast.ts';
import type { VoiceOption } from './voiceSpeakers.ts';

const hindi: VoiceOption[] = [
  { id: 'hi-IN-SwaraNeural', locale: 'hi-IN', gender: 'Female' },
  { id: 'hi-IN-MadhurNeural', locale: 'hi-IN', gender: 'Male' },
  { id: 'hi-IN-AaravNeural', locale: 'hi-IN', gender: 'Male' },
  { id: 'hi-IN-AnanyaNeural', locale: 'hi-IN', gender: 'Female' },
];
const locked = lockVoice({ engine: 'elevenlabs', voice: 'eleven-meera', rate: 5, pitch: 0, volume: 0 }, {}, '2026-11-21T00:00:00.000Z');
const characters: CharacterLike[] = [
  { id: 'c1', name: 'Meera Sharma', type: 'character', voiceProfile: locked },
  { id: 'c2', name: 'Ravi', type: 'character' },
  { id: 'c3', name: 'Kiran', type: 'character', voiceProfile: lockVoice({ engine: 'elevenlabs', voice: '', rate: 0, pitch: 0, volume: 0 }, {}, '2026-11-21T00:00:00.000Z') },
];
const ctx = { engine: 'edge', mainVoice: 'hi-IN-SwaraNeural', characters, options: hindi };

test('a character with a locked voice speaks with it; the others follow the Voice page rule; unnamed lines use the main voice', () => {
  const plan = planCast(['Meera', null, 'Ravi', 'Kiran', 'Meera', 'Guest'], ctx);
  assert.deepEqual(plan.fixed.map((entry) => entry && [entry.engine, entry.voice, entry.rate]), [['elevenlabs', 'eleven-meera', 5], null, null, null, ['elevenlabs', 'eleven-meera', 5], null]);
  // Same names, same order: the same voices the Voice page gives (Meera is first, so she takes the main voice slot there too).
  assert.deepEqual(plan.voices, ['hi-IN-SwaraNeural', 'hi-IN-SwaraNeural', 'hi-IN-MadhurNeural', 'hi-IN-AnanyaNeural', 'hi-IN-SwaraNeural', 'hi-IN-AaravNeural']);
  assert.deepEqual(plan.entries.map((entry) => [entry.speaker, entry.source, entry.lines]), [['Meera', 'character', 2], ['Ravi', 'assigned', 1], ['Kiran', 'assigned', 1], ['Guest', 'assigned', 1]]);
  assert.equal(plan.entries[0].characterName, 'Meera Sharma');
  assert.match(plan.entries[0].detail, /Meera Sharma's locked voice, ElevenLabs/);
  assert.equal(plan.entries[2].source, 'assigned', 'a locked voice that cannot be used (empty ElevenLabs id) is ignored');
  assert.ok(castIsMixed(plan, ctx.mainVoice));
});

test('voices chosen for a name on the Voice page win, and a single narrator keeps the main voice', () => {
  const plan = planCast(['Ravi', 'Asha'], { ...ctx, characters: [], saved: { Asha: 'hi-IN-AnanyaNeural', Gone: 'x' } });
  assert.deepEqual(plan.entries.map((entry) => [entry.speaker, entry.source, entry.voice]), [['Ravi', 'main', 'hi-IN-SwaraNeural'], ['Asha', 'saved', 'hi-IN-AnanyaNeural']]);
  const narration = planCast([null, null], { ...ctx, characters: [] });
  assert.deepEqual(narration.entries, []);
  assert.deepEqual(narration.voices, ['hi-IN-SwaraNeural', 'hi-IN-SwaraNeural']);
  assert.equal(castIsMixed(narration, ctx.mainVoice), false);
});

test('an engine without a voice list keeps the main voice except for saved choices', () => {
  const plan = planCast(['Ravi', 'Asha', 'Ravi'], { engine: 'elevenlabs', mainVoice: 'eleven-main', characters: [], options: [], saved: { Asha: 'eleven-asha' } });
  assert.deepEqual(plan.voices, ['eleven-main', 'eleven-asha', 'eleven-main']);
  assert.deepEqual(plan.entries.map((entry) => entry.source), ['main', 'saved']);
});
