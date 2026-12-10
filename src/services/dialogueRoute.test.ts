import test from 'node:test';
import assert from 'node:assert/strict';
import { dialogueCapability, dialogueWarnings, isOnScreenSpeaker, summarizeDialogueWarnings } from './dialogueRoute.ts';

const shot = (n: number, extra: Record<string, unknown> = {}) => ({ shot: n, speakerType: 'character' as const, voiceoverText: 'Hello there', ...extra });

test('capability by model', () => {
  assert.equal(dialogueCapability('aurora-fal'), 'recording-required');
  assert.equal(dialogueCapability('ltx-audio'), 'recording-required');
  assert.equal(dialogueCapability('wan-v27-i2v-fal'), 'recording-optional');
  assert.equal(dialogueCapability('seedance-2-omni-fal'), 'recording-optional');
  assert.equal(dialogueCapability('ltx-23-pro', { ltxAudio: true }), 'recording-optional');
  assert.equal(dialogueCapability('veo-3.1-generate-preview'), 'speaks');
  assert.equal(dialogueCapability('gemini-omni'), 'speaks');
  assert.equal(dialogueCapability('kling-v3-pro-i2v-fal', { klingAudio: true }), 'speaks');
  assert.equal(dialogueCapability('kling-v3-pro-i2v-fal', { klingAudio: false }), 'silent');
  assert.equal(dialogueCapability('wan-22-fal'), 'silent');
});

test('only a character with a line is an on-screen speaker', () => {
  assert.equal(isOnScreenSpeaker(shot(1)), true);
  assert.equal(isOnScreenSpeaker(shot(1, { speakerType: 'narrator' })), false);
  assert.equal(isOnScreenSpeaker(shot(1, { voiceoverText: '  ' })), false);
});

test('a recording on a model that speaks from the prompt is flagged with a fix', () => {
  const warnings = dialogueWarnings([shot(3, { voiceoverUrl: 'a.mp3' }), shot(4)], 'veo-3.1-generate-preview', 'Veo', undefined);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].shot, 3);
  assert.equal(warnings[0].kind, 'recording-ignored');
  assert.deepEqual(warnings[0].fix?.patch, { voiceSource: 'model' });
});

test('no warning when the model is told to speak, the shot is filmed, or no voice is wanted', () => {
  const list = [shot(1, { voiceoverUrl: 'a.mp3', voiceSource: 'model' }), shot(2, { voiceoverUrl: 'a.mp3', videoUrl: 'v.mp4' }), shot(3, { voiceoverUrl: 'a.mp3', voiceSource: 'none' })];
  assert.deepEqual(dialogueWarnings(list, 'gemini-omni', 'Gemini Omni', undefined), []);
});

test('the project voice source counts when the shot has none', () => {
  assert.equal(dialogueWarnings([shot(1, { voiceoverUrl: 'a.mp3' })], 'gemini-omni', 'Gemini Omni', 'model').length, 0);
  assert.equal(dialogueWarnings([shot(1, { voiceoverUrl: 'a.mp3' })], 'gemini-omni', 'Gemini Omni', 'provider').length, 1);
});

test('a model that needs a recording flags shots without one, and has no fix', () => {
  const warnings = dialogueWarnings([shot(1), shot(2, { voiceoverUrl: 'a.mp3' })], 'aurora-fal', 'Creatify Aurora', undefined);
  assert.deepEqual(warnings.map((w) => [w.shot, w.kind, Boolean(w.fix)]), [[1, 'recording-missing', false]]);
});

test('a silent model flags every speaking shot', () => {
  const warnings = dialogueWarnings([shot(1), shot(2), shot(3, { speakerType: 'narrator' })], 'wan-22-fal', 'Wan 2.2', undefined);
  assert.deepEqual(warnings.map((w) => w.kind), ['model-silent', 'model-silent']);
});

test('recording-optional models and narrator shots never warn', () => {
  assert.deepEqual(dialogueWarnings([shot(1), shot(2, { voiceoverUrl: 'a.mp3' })], 'wan-v27-i2v-fal', 'Wan 2.7', undefined), []);
});

test('warnings group by cause with their shot numbers', () => {
  const warnings = dialogueWarnings([shot(3, { voiceoverUrl: 'a' }), shot(8, { voiceoverUrl: 'a' })], 'gemini-omni', 'Gemini Omni', undefined);
  const groups = summarizeDialogueWarnings(warnings);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].shots, [3, 8]);
  assert.equal(groups[0].fixable, true);
});

import { dialogueRouteFor, hasElevenLabsVoice, resolveDialogueVoice, shotVoiceCharacter } from './dialogueRoute.ts';

const eleven = { id: 'c1', name: 'Aarav', type: 'character', voiceProfile: { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0 } } as never;
const edge = { id: 'c2', name: 'Mira', type: 'character', voiceProfile: { engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 0, pitch: 0, volume: 0 } } as never;

test('the shot choice beats the film choice, which beats Automatic', () => {
  assert.equal(resolveDialogueVoice('speaks', 'recording'), 'speaks');
  assert.equal(resolveDialogueVoice(undefined, 'change'), 'change');
  assert.equal(resolveDialogueVoice('nonsense', undefined), 'auto');
});

test('Automatic picks the recording where a model takes one, else the voice changer where there is an ElevenLabs voice', () => {
  assert.equal(dialogueRouteFor('recording-optional', 'auto', false).route, 'recording');
  assert.equal(dialogueRouteFor('recording-required', 'auto', true).route, 'recording');
  assert.equal(dialogueRouteFor('speaks', 'auto', true).route, 'change');
  assert.equal(dialogueRouteFor('speaks', 'auto', false).route, 'speaks');
  assert.deepEqual(dialogueRouteFor('silent', 'auto', true), { route: 'none', problem: '' });
});

test('an explicit choice that the model cannot do names the problem', () => {
  assert.match(dialogueRouteFor('speaks', 'recording', true).problem, /cannot take a recording/);
  assert.match(dialogueRouteFor('recording-required', 'speaks', true).problem, /only from a recording/);
  assert.match(dialogueRouteFor('speaks', 'change', false).problem, /no locked ElevenLabs voice/);
  assert.equal(dialogueRouteFor('speaks', 'change', true).route, 'change');
  assert.equal(dialogueRouteFor('speaks', 'speaks', false).route, 'speaks');
});

test('the speaking character is the picked one, a named one, or the first', () => {
  const refs = [eleven, edge];
  assert.equal(shotVoiceCharacter({ voiceCharacterId: 'c2' }, refs)?.name, 'Mira');
  assert.equal(shotVoiceCharacter({ characters: ['Mira walks in'] }, refs)?.name, 'Mira');
  assert.equal(shotVoiceCharacter({}, refs)?.name, 'Aarav');
  assert.equal(hasElevenLabsVoice(eleven), true);
  assert.equal(hasElevenLabsVoice(edge), false);
  assert.equal(hasElevenLabsVoice(undefined), false);
});

test('a chosen route the model cannot take is warned, with a fix back to Automatic', () => {
  const warnings = dialogueWarnings([shot(1, { dialogueVoice: 'recording' })], 'gemini-omni', 'Gemini Omni', undefined, {}, { references: [eleven] });
  assert.equal(warnings[0].kind, 'choice-impossible');
  assert.deepEqual(warnings[0].fix?.patch, { dialogueVoice: 'auto' });
  const film = dialogueWarnings([shot(1)], 'gemini-omni', 'Gemini Omni', undefined, {}, { references: [edge], filmChoice: 'change' });
  assert.match(film[0].message, /no locked ElevenLabs voice/);
  assert.equal(dialogueWarnings([shot(1)], 'gemini-omni', 'Gemini Omni', undefined, {}, { references: [eleven], filmChoice: 'change' }).length, 0);
});
