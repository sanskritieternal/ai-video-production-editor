import test from 'node:test';
import assert from 'node:assert/strict';
import { preserveShotProductionData, validateDirectorTreatment } from './directorPlanValidation.ts';

test('malformed or duplicate shot plans cannot be applied', () => {
  assert.equal(validateDirectorTreatment({ shots: [] }).ok, false);
  const result = validateDirectorTreatment({ shots: [
    { shotNumber: 1, sceneNumber: 1, sceneShotNumber: 1, description: 'A', prompt: 'A' },
    { shotNumber: 1, sceneNumber: 1, sceneShotNumber: 1, description: 'B', prompt: 'B' },
  ] });
  assert.equal(result.ok, false);
  assert.match(result.errors.join(' '), /duplicated/);
});

test('manual plans normalize defaults and retain explicit scene relationships', () => {
  const result = validateDirectorTreatment({ shots: [{ shot: 7, sceneNumber: 2, sceneShotNumber: 3, description: 'Hero enters', prompt: 'Wide hero entrance' }] });
  assert.equal(result.ok, true);
  assert.equal(result.treatment?.shots[0].shotLabel, '2.3');
  assert.equal(result.treatment?.coverage?.sceneNumbers[0], 2);
});

test('stable scene slots preserve existing media without marking new shots generated', () => {
  const existing: any[] = [{ shot: 90, sceneNumber: 2, sceneShotNumber: 3, description: 'old', prompt: 'old', characters: [], environment: null, videoUrl: 'saved.mp4', imageUrl: 'saved.png' }];
  const proposed: any[] = [
    { shot: 7, sceneNumber: 2, sceneShotNumber: 3, description: 'new', prompt: 'new', characters: [], environment: null },
    { shot: 8, sceneNumber: 2, sceneShotNumber: 4, description: 'next', prompt: 'next', characters: [], environment: null },
  ];
  const result = preserveShotProductionData(existing, proposed);
  assert.equal(result.preserved, 1);
  assert.equal(result.shots[0].videoUrl, 'saved.mp4');
  assert.equal(result.shots[1].videoUrl, undefined);
});

test('a replaced prompt keeps the shot identity with its media, so the old picture shows as out of date', () => {
  const existing = [{ shot: 1, sceneNumber: 1, sceneShotNumber: 1, prompt: 'old', description: 'old', imageUrl: 'a.png', shotId: 'shot-a', mediaBaseline: { image: { hash: 'h', media: 'a.png' } } }];
  const result = preserveShotProductionData(existing as never, [{ shot: 1, sceneNumber: 1, sceneShotNumber: 1, prompt: 'new', description: 'new' }] as never);
  assert.equal(result.shots[0].shotId, 'shot-a');
  assert.deepEqual(result.shots[0].mediaBaseline, existing[0].mediaBaseline);
});

test('unknown preset names are reported with their shots, loose names become ids (B-014)', () => {
  const result = validateDirectorTreatment({ shots: [
    { shotNumber: 1, sceneNumber: 1, sceneShotNumber: 1, description: 'A', prompt: 'A', shotTypePresetId: 'Close Up Shot', lightingPresetId: 'golden hour' },
    { shotNumber: 2, sceneNumber: 1, sceneShotNumber: 2, description: 'B', prompt: 'B', shotTypePresetId: 'swoopy', lightingPresetId: 'low_key' },
    { shotNumber: 3, sceneNumber: 1, sceneShotNumber: 3, description: 'C', prompt: 'C', shotTypePresetId: 'swoopy' },
  ] });
  assert.equal(result.ok, true);
  assert.deepEqual(result.treatment?.shots.map((shot) => [shot.shotTypePresetId, shot.lightingPresetId]), [['closeup', 'golden'], ['swoopy', 'dramatic'], ['swoopy', 'natural']]);
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /Unknown shot type “swoopy” \(shot 2, 3\)/);
  const again = validateDirectorTreatment(result.treatment);
  assert.equal(again.treatment?.warnings?.length, 1, 'checking a checked plan does not repeat its warnings');
});
