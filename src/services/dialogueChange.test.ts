import test from 'node:test';
import assert from 'node:assert/strict';
import type { ReferenceItem } from '../types';
import { planVoiceChange, VOICE_CHANGER_LANGUAGES, type ChangeShot } from './dialogueChange.ts';

const filmed = (shot: number, over: Partial<ChangeShot> = {}): ChangeShot => ({ shot, speakerType: 'character', voiceoverText: 'We should go.', videoUrl: 'blob:v', characters: ['Aarav'], ...over } as ChangeShot);
const profile = (engine: string, voice: string) => ({ engine, voice, rate: 0, pitch: 0, volume: 0, lockedAt: '2026-01-01T00:00:00.000Z' });
const aarav = { id: 'a', type: 'character', name: 'Aarav', voiceProfile: profile('elevenlabs', 'EL123') } as unknown as ReferenceItem;
const meera = { id: 'm', type: 'character', name: 'Meera', voiceProfile: profile('edge', 'en-IN-NeerjaNeural') } as unknown as ReferenceItem;

test('a filmed speaking shot on a model that speaks is changed to the character\'s ElevenLabs voice', () => {
  const plan = planVoiceChange({ shots: [filmed(2), filmed(1)], modelId: 'veo-3.1-generate-preview', references: [aarav] });
  assert.deepEqual(plan.jobs.map((job) => [job.shot, job.voiceId, job.characterName]), [[1, 'EL123', 'Aarav'], [2, 'EL123', 'Aarav']]);
  assert.deepEqual(plan.skipped, []);
});

test('a filmed shot written for two speakers is not changed into one voice', () => {
  const two = filmed(1, { voiceoverText: 'Aarav: Which way?\nMeera: Left.' });
  const plan = planVoiceChange({ shots: [two], modelId: 'veo-3.1-generate-preview', references: [aarav, meera] });
  assert.deepEqual(plan, { jobs: [], skipped: [] });
});

test('a character whose voice is on another engine keeps the model\'s voice, with the reason', () => {
  const plan = planVoiceChange({ shots: [filmed(1, { characters: ['Meera'] })], modelId: 'veo-3.1-generate-preview', references: [aarav, meera] });
  assert.equal(plan.jobs.length, 0);
  assert.match(plan.skipped[0].reason, /Meera's voice is on Edge.*model's voice was kept/);
});

test('a language ElevenLabs does not list (Gujarati) is skipped; Hindi and English go ahead', () => {
  assert.equal(VOICE_CHANGER_LANGUAGES.has('gu'), false);
  assert.equal(VOICE_CHANGER_LANGUAGES.has('hi'), true);
  const base = { shots: [filmed(1)], modelId: 'veo-3.1-generate-preview', references: [aarav] };
  assert.match(planVoiceChange({ ...base, language: 'gu' }).skipped[0].reason, /"gu"/);
  assert.equal(planVoiceChange({ ...base, language: 'hi' }).jobs.length, 1);
  assert.equal(planVoiceChange({ ...base, language: '' }).jobs.length, 1);
});

test('only clips the model spoke itself: not unfilmed, recorded, already changed, no-voice, or told to speak', () => {
  const shots = [
    filmed(1, { videoUrl: undefined }), filmed(2, { voiceoverUrl: 'blob:r' }), filmed(3, { audioRemoved: true }),
    filmed(4, { voiceSource: 'none' }), filmed(5, { dialogueVoice: 'speaks' }), filmed(6, { speakerType: 'narrator' }), filmed(7),
  ];
  assert.deepEqual(planVoiceChange({ shots, modelId: 'veo-3.1-generate-preview', references: [aarav] }).jobs.map((job) => job.shot), [7]);
});

test('a model that takes a recording or makes no sound is not changed afterwards', () => {
  const shots = [filmed(1)];
  assert.equal(planVoiceChange({ shots, modelId: 'aurora-fal', references: [aarav] }).jobs.length, 0);
  assert.equal(planVoiceChange({ shots, modelId: 'wan-v27-i2v-fal', references: [aarav] }).jobs.length, 0);
  assert.equal(planVoiceChange({ shots, modelId: 'wan-22-fal', references: [aarav] }).jobs.length, 0);
});

test('a film-wide "Change the voice afterwards" applies, and a shot may override it', () => {
  const shots = [filmed(1, { dialogueVoice: 'speaks' }), filmed(2)];
  assert.deepEqual(planVoiceChange({ shots, modelId: 'veo-3.1-generate-preview', filmChoice: 'change', references: [aarav] }).jobs.map((job) => job.shot), [2]);
});
