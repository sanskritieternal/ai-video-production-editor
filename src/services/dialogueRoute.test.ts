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
