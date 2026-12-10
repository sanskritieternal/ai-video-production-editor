import test from 'node:test';
import assert from 'node:assert/strict';
import type { ReferenceItem } from '../types';
import { describeRecordingFit, planDialogueRecording, recordingLimits, takesRecordingRoute, type RecordingShot } from './dialogueRecording.ts';

const speaker = (shot: number, over: Partial<RecordingShot> = {}): RecordingShot => ({ shot, speakerType: 'character', voiceoverText: 'I told you we would be late.', characters: ['Aarav'], ...over } as RecordingShot);
const aarav = { id: 'c1', type: 'character', name: 'Aarav', voiceProfile: { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0, lockedAt: '2026-01-01T00:00:00.000Z' } } as unknown as ReferenceItem;
const nobody = { id: 'c2', type: 'character', name: 'Meera' } as unknown as ReferenceItem;

test('only speaking shots on a model that takes a recording are recorded, in shot order', () => {
  const shots = [speaker(3), speaker(1), speaker(2, { speakerType: 'narrator' }), speaker(4, { voiceoverText: '' })];
  const plan = planDialogueRecording({ shots, modelId: 'ltx-23-pro', references: [aarav] });
  assert.deepEqual(plan.toRecord.map((shot) => shot.shot), [1, 3]);
  assert.deepEqual(planDialogueRecording({ shots, modelId: 'veo-3.1-generate-preview', references: [aarav] }).toRecord, [], 'Veo takes no recording');
});

test('a shot that already has a recording is left alone unless redone, filmed shots and "no voice" never', () => {
  const shots = [speaker(1, { voiceoverUrl: 'blob:a' }), speaker(2, { videoUrl: 'blob:v' }), speaker(3, { voiceSource: 'none' }), speaker(4)];
  assert.deepEqual(planDialogueRecording({ shots, modelId: 'aurora-fal', references: [aarav] }).toRecord.map((shot) => shot.shot), [4]);
  assert.deepEqual(planDialogueRecording({ shots, modelId: 'aurora-fal', references: [aarav], redo: true }).toRecord.map((shot) => shot.shot), [1, 4]);
});

test('an explicit choice that is not "recording" keeps the shot out', () => {
  assert.equal(takesRecordingRoute(speaker(1, { dialogueVoice: 'speaks' }), { modelId: 'wan-v27-i2v-fal', references: [aarav] }), false);
  assert.equal(takesRecordingRoute(speaker(1, { dialogueVoice: 'recording' }), { modelId: 'wan-v27-i2v-fal', references: [aarav] }), true);
  assert.equal(takesRecordingRoute(speaker(1), { modelId: 'wan-v27-i2v-fal', filmChoice: 'speaks', references: [aarav] }), false);
});

test('limits: models that follow the recording have no clip length, fixed ones use the film\'s', () => {
  assert.equal(recordingLimits('aurora-fal')?.length, 'follows');
  assert.equal(recordingLimits('wan-v27-t2v-fal')?.maxSeconds, 15);
  assert.equal(recordingLimits('veo-3.1-generate-preview'), null);
  const long = speaker(1, { voiceoverDurationSeconds: 12 });
  const wan = planDialogueRecording({ shots: [long], modelId: 'wan-v27-i2v-fal', references: [aarav], clipSeconds: 8 });
  assert.equal(wan.fit[0].status, 'too-long');
  assert.equal(wan.fit[0].limit, 8);
  const aurora = planDialogueRecording({ shots: [long], modelId: 'aurora-fal', references: [aarav], clipSeconds: 8 });
  assert.equal(aurora.fit[0].status, 'fits', 'the clip follows the recording, so the film\'s 8 s does not apply');
  assert.equal(planDialogueRecording({ shots: [speaker(1, { voiceoverDurationSeconds: 14 })], modelId: 'ltx-23-pro', references: [aarav], clipSeconds: 8 }).fit[0].status, 'too-long', 'LTX 2.3 Pro takes up to 10 s');
});

test('the real recording length beats the planned one and the estimate', () => {
  const shot = speaker(1, { voiceoverDurationSeconds: 3 });
  const plan = planDialogueRecording({ shots: [shot], modelId: 'wan-v27-i2v-fal', references: [aarav], clipSeconds: 6, recordedSecondsOf: () => 7.2 });
  assert.equal(plan.fit[0].source, 'recording');
  assert.equal(plan.fit[0].status, 'too-long');
  assert.equal(planDialogueRecording({ shots: [shot], modelId: 'wan-v27-i2v-fal', references: [aarav], clipSeconds: 6 }).fit[0].source, 'planned');
  assert.equal(planDialogueRecording({ shots: [speaker(1)], modelId: 'wan-v27-i2v-fal', references: [aarav], clipSeconds: 6 }).fit[0].source, 'estimate');
});

test('a character with no voice chosen is named, so the default voice is not a surprise', () => {
  const plan = planDialogueRecording({ shots: [speaker(1, { characters: ['Meera'] }), speaker(2)], modelId: 'p-video', references: [aarav, nobody] });
  assert.deepEqual(plan.noOwnVoice, [{ shot: 1, character: 'Meera' }]);
});

test('a shot written for two speakers is neither recorded nor counted', () => {
  const two = speaker(2, { characters: ['Meera', 'Aarav'], voiceoverText: 'Meera: Which way?\nAarav: Left.' });
  const plan = planDialogueRecording({ shots: [speaker(1), two], modelId: 'ltx-23-pro', references: [aarav, nobody] });
  assert.deepEqual(plan.toRecord.map((shot) => shot.shot), [1]);
  assert.deepEqual(plan.fit.map((line) => line.shot), [1]);
  assert.deepEqual(plan.noOwnVoice, []);
  assert.deepEqual(planDialogueRecording({ shots: [two], modelId: 'ltx-23-pro', references: [aarav, nobody], redo: true }).toRecord, []);
});

test('describeRecordingFit names each line that is too long and why', () => {
  const plan = planDialogueRecording({ shots: [speaker(5, { voiceoverDurationSeconds: 12 })], modelId: 'seedance-2-omni-fal', references: [aarav], clipSeconds: 8 });
  const lines = describeRecordingFit(plan.fit, recordingLimits('seedance-2-omni-fal'), 8);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /Shot 5.*12 s.*8 s clip/);
  assert.deepEqual(describeRecordingFit(planDialogueRecording({ shots: [speaker(1, { voiceoverDurationSeconds: 3 })], modelId: 'aurora-fal', references: [aarav] }).fit, null), []);
});
