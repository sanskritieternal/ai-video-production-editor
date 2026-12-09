import test from 'node:test';
import assert from 'node:assert/strict';
import { lockVoice, type CharacterVoiceProfile } from './characterVoice.ts';
import { narratorFromProfile, narratorOwnProfile, isNarratorVoice } from './narratorVoice.ts';
import { describeResolved, describeVoiceUsed, resolveVoice, type ResolveInput, type VoiceCharacter } from './resolveVoice.ts';

const NOW = '2026-12-09T10:00:00.000Z';
const locked = (engine: string, voice: string, extra: Partial<CharacterVoiceProfile> = {}): CharacterVoiceProfile => ({ ...lockVoice({ engine, voice, rate: 0, pitch: 0, volume: 0 }, {}, NOW), ...extra });
const person = (id: string, name: string, extra: Partial<VoiceCharacter> = {}): VoiceCharacter => ({ id, name, type: 'character', ...extra });
const defaults: ResolveInput['defaults'] = { provider: 'elevenlabs' };

test('a character locked to Edge speaks with Edge, not ElevenLabs (the bug)', () => {
  const ravi = person('c1', 'Ravi', { voiceProfile: locked('edge', 'hi-IN-MadhurNeural') });
  const got = resolveVoice({ character: ravi, characters: [ravi], defaults });
  assert.equal(got.via, 'engine');
  if (got.via !== 'engine') return;
  assert.equal(got.source, 'character');
  assert.equal(got.settings.engine, 'edge');
  assert.equal(got.settings.voice, 'hi-IN-MadhurNeural');
  assert.equal(got.characterName, 'Ravi');
});

test('an old ElevenLabs id with no locked voice still speaks, with its model and output format', () => {
  const maya = person('c2', 'Maya', { elevenLabsVoiceId: 'abc', elevenLabsModelId: 'eleven_v3', elevenLabsOutputFormat: ' mp3_44100_128 ' });
  const got = resolveVoice({ character: maya, defaults });
  assert.equal(got.via, 'engine');
  if (got.via !== 'engine') return;
  assert.deepEqual([got.settings.engine, got.settings.voice, got.settings.model, got.settings.outputFormat], ['elevenlabs', 'abc', 'eleven_v3', 'mp3_44100_128']);
});

test('the output format only goes with an ElevenLabs voice', () => {
  const ravi = person('c1', 'Ravi', { voiceProfile: locked('edge', 'x'), elevenLabsOutputFormat: 'mp3_44100_128' });
  const got = resolveVoice({ character: ravi, defaults });
  assert.equal(got.via === 'engine' && got.settings.outputFormat, undefined);
});

test('a voice endpoint picked for the project wins over everything, and says so', () => {
  const ravi = person('c1', 'Ravi', { voiceProfile: locked('edge', 'x') });
  const got = resolveVoice({ character: ravi, hubEndpoint: 'ep-1', narrator: { provider: 'gemini' }, defaults });
  assert.deepEqual([got.via, got.source], ['endpoint', 'hub-endpoint']);
  assert.match(describeResolved(got), /voice endpoint picked/);
});

test('a character without a voice falls to the narrator, and the note says why', () => {
  const mute = person('c3', 'Dev');
  const got = resolveVoice({ character: mute, narrator: narratorFromProfile(locked('gemini', 'Puck')), defaults });
  assert.equal(got.source, 'narrator');
  assert.equal(got.via === 'engine' && got.settings.engine, 'gemini');
  assert.deepEqual(got.notes, ['Dev has no voice chosen.']);
  assert.match(describeResolved(got), /Dev has no voice chosen/);
  assert.equal(describeResolved(got).includes('..'), false, 'sentences are joined with one full stop');
});

test('with no character and no narrator the Settings default speaks', () => {
  for (const provider of ['elevenlabs', 'minimax', 'custom'] as const) {
    const got = resolveVoice({ defaults: { provider } });
    assert.equal(got.source, 'default');
    assert.equal(got.via === 'engine' && got.settings.engine, provider);
    assert.equal(got.via === 'engine' && got.settings.voice, '');
  }
});

test('a default of "custom" with a saved voice endpoint goes to that endpoint', () => {
  const got = resolveVoice({ defaults: { provider: 'custom', endpoint: 'ep-9' } });
  assert.deepEqual([got.via, got.source], ['endpoint', 'default']);
  assert.equal(got.via === 'endpoint' && got.endpoint, 'ep-9');
});

test('a character can be the narrator, and a missing or voiceless one is passed over with a note', () => {
  const sutra = person('c9', 'Sutradhar', { voiceProfile: locked('azure', 'en-IN-NeerjaNeural') });
  const named = resolveVoice({ characters: [sutra], narrator: { characterId: 'c9' }, defaults });
  assert.equal(named.source, 'narrator-character');
  assert.equal(named.via === 'engine' && named.characterName, 'Sutradhar');
  assert.match(describeResolved(named), /the narrator, Sutradhar's voice/);
  const gone = resolveVoice({ characters: [sutra], narrator: { characterId: 'nobody' }, defaults });
  assert.equal(gone.source, 'default');
  assert.match(gone.notes[0], /not in this project/);
  const voiceless = resolveVoice({ characters: [person('c9', 'Sutradhar')], narrator: { characterId: 'c9' }, defaults });
  assert.equal(voiceless.source, 'default');
  assert.match(voiceless.notes[0], /Sutradhar has no voice chosen/);
});

test('a character with a voice that cannot be used (an empty ElevenLabs id) is passed over', () => {
  const broken = person('c4', 'Ila', { voiceProfile: locked('elevenlabs', '') });
  const got = resolveVoice({ character: broken, narrator: { provider: 'gemini', voice: 'Kore' }, defaults });
  assert.equal(got.source, 'narrator');
  assert.match(got.notes[0], /Ila's voice cannot be used/);
});

test('a narrator saved before plan 55 (provider and voice) still speaks, and Gemini with no voice is Kore', () => {
  assert.equal(isNarratorVoice({ provider: 'elevenlabs', voice: 'abc' }), true);
  const old = resolveVoice({ narrator: { provider: 'elevenlabs', voice: 'abc' }, defaults });
  assert.equal(old.via === 'engine' && old.settings.voice, 'abc');
  const gem = resolveVoice({ narrator: { provider: 'gemini' }, defaults });
  assert.equal(gem.via === 'engine' && gem.settings.voice, 'Kore');
  assert.equal(narratorOwnProfile({ provider: 'minimax' })?.voice, '');
});

test('a narrator with its own Edge voice is saved as a profile, and also as provider and voice only for the three older providers', () => {
  const edge = narratorFromProfile(locked('edge', 'en-US-AriaNeural'));
  assert.equal(edge.provider, undefined);
  assert.equal(isNarratorVoice(edge), true);
  assert.equal(resolveVoice({ narrator: edge, defaults }).via === 'engine' && (resolveVoice({ narrator: edge, defaults }) as { settings: { engine: string } }).settings.engine, 'edge');
  const eleven = narratorFromProfile(locked('elevenlabs', 'abc'));
  assert.deepEqual([eleven.provider, eleven.voice], ['elevenlabs', 'abc']);
});

test('a damaged saved narrator is not a narrator, and a damaged profile cannot reach the speaker', () => {
  assert.equal(isNarratorVoice(null), false);
  assert.equal(isNarratorVoice({}), false);
  assert.equal(isNarratorVoice({ provider: 'espeak' }), false);
  assert.equal(isNarratorVoice({ characterId: '' }), false);
  const bad = resolveVoice({ narrator: { profile: { engine: 'espeak', voice: 'x' } as never }, defaults });
  assert.equal(bad.source, 'default', 'a profile with an unknown engine is dropped when read');
});

test('the voice used reads on its own, without the notes about choices passed over', () => {
  const got = resolveVoice({ character: person('c3', 'Dev'), narrator: narratorFromProfile(locked('gemini', 'Puck')), defaults });
  assert.equal(describeVoiceUsed(got), 'Gemini · Puck (the narrator voice)');
  assert.equal(describeResolved(got), 'Gemini · Puck (the narrator voice). Dev has no voice chosen.');
});
