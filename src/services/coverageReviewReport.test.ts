import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCoverageReview } from './coverageReviewReport.ts';
import type { ReferenceItem, ShotPrompt } from '../types';

const shot = (n: number, extra: Partial<ShotPrompt> = {}): ShotPrompt => ({ shot: n, prompt: 'p', description: 'd', characters: ['Mira'], environment: 'Kitchen', sceneNumber: 1, sceneShotNumber: n, ...extra });
const refs = [
  { id: 'c1', name: 'Mira', type: 'character' }, { id: 'e1', name: 'Kitchen', type: 'environment' },
] as unknown as ReferenceItem[];
const script = 'INT. KITCHEN - DAY\nMira makes tea. She looks at the window.\n';

test('the review lists scene coverage problems, camera notes and shot conflicts in one report', () => {
  const report = buildCoverageReview(script, [
    shot(1, { shotTypePresetId: 'closeup', lensPresetId: 'fisheye-8', screenSideId: 'left' }),
    shot(2, { shotTypePresetId: 'closeup', screenSideId: 'right' }),
  ], refs);
  assert.ok(report.scenes.length >= 1, 'a two-shot close-up scene without a wide shot has coverage issues');
  assert.ok(report.scenes[0].issues.some((issue) => /establishing|wide/i.test(issue)));
  assert.ok(report.cameraNotes.some((note) => /180-degree/.test(note)));
  assert.deepEqual(report.shotConflicts.map((c) => [c.shot, c.severity]), [[1, 'avoid']]);
  assert.equal(report.total, report.scenes.reduce((sum, s) => sum + s.issues.length, 0) + report.orphanShots.length + report.cameraNotes.length + report.shotConflicts.length + report.continuity.length);
});

test('a project without a script still gets the camera and conflict checks, and an empty project is clean', () => {
  const report = buildCoverageReview('', [shot(1, { shotTypePresetId: 'extreme_closeup', lensPresetId: 'fisheye-8' })], refs);
  assert.equal(report.scenes.length, 0);
  assert.equal(report.shotConflicts.length, 1);
  const empty = buildCoverageReview('', [], refs);
  assert.equal(empty.total, 0);
});

test('continuity defects join the report and a defect marked as intended is left out', () => {
  const withOutfits = [
    shot(1, { outfitSelections: { c1: 'o1' } }),
    shot(2, { outfitSelections: { c1: 'o2' } }),
  ];
  const cast = [{ id: 'c1', name: 'Mira', type: 'character', imageUrl: 'x', outfits: [{ id: 'o1', name: 'Red coat' }, { id: 'o2', name: 'Apron' }] }, { id: 'e1', name: 'Kitchen', type: 'environment', imageUrl: 'y' }] as unknown as ReferenceItem[];
  const found = buildCoverageReview('', withOutfits, cast);
  assert.deepEqual(found.continuity.map((defect) => defect.kind), ['outfit-change']);
  const intended = buildCoverageReview('', withOutfits, cast, undefined, [found.continuity[0].key]);
  assert.equal(intended.continuity.length, 0);
  assert.equal(intended.total, found.total - 1);
});
