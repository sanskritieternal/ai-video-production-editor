import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAMERA_RULE_DEFS, AUTOCUT_ISSUE_RULE_ID, ruleIdOfReviewFinding } from '../data/cameraRules.ts';
import { CAMERA_RULE_VALIDATORS, findingLine, planFindings, ruleShotOf, type CameraRuleShot } from './cameraRuleChecks.ts';
import { buildCoverageReview } from './coverageReviewReport.ts';
import { buildSceneShots } from '../utils/directorAgent.ts';
import { toShotContinuityReview } from '../utils/visualContinuity.ts';
import type { ReferenceItem } from '../types';

const shot = (n: number, extra: Partial<CameraRuleShot> = {}): CameraRuleShot => ({ id: n, sceneNumber: 1, sceneShotNumber: n, shotNumber: n, characters: ['Mira'], ...extra });

test('every camera rule has a stable id and either a validator or an llm-only reason', () => {
  const ids = CAMERA_RULE_DEFS.map((rule) => rule.id);
  assert.equal(ids.length, 10);
  assert.equal(new Set(ids).size, 10);
  for (const rule of CAMERA_RULE_DEFS) {
    if (rule.check === 'deterministic') assert.equal(typeof CAMERA_RULE_VALIDATORS[rule.id], 'function', `${rule.id} has a validator`);
    else {
      assert.ok(rule.reason.length > 20, `${rule.id} says why it is LLM-only`);
      assert.equal(CAMERA_RULE_VALIDATORS[rule.id], undefined, `${rule.id} is LLM-only, so it has no validator`);
    }
  }
  assert.deepEqual(CAMERA_RULE_DEFS.filter((rule) => rule.check === 'llm-only').map((rule) => rule.id), ['locked-cards', 'slow-smooth']);
  assert.deepEqual(Object.keys(CAMERA_RULE_VALIDATORS).sort(), CAMERA_RULE_DEFS.filter((rule) => rule.check === 'deterministic').map((rule) => rule.id).sort());
});

test('axis-180: the same character on the other side of the frame in the next shot', () => {
  const findings = planFindings([shot(1, { screenSideId: 'left' }), shot(2, { screenSideId: 'right' })]);
  assert.deepEqual(findings.map((f) => f.code), ['axis-180']);
  assert.equal(findings[0].shot, 'Shot 1.2');
  assert.match(findings[0].text, /180-degree/);
  assert.deepEqual(planFindings([shot(1, { screenSideId: 'left' }), shot(2, { screenSideId: 'left' })]), []);
});

test('screen-direction: the same character looks the other way across a cut', () => {
  const findings = planFindings([shot(1, { eyelinePresetId: 'off_left' }), shot(2, { eyelinePresetId: 'off_right' })]);
  assert.deepEqual(findings.map((f) => f.code), ['screen-direction']);
  assert.deepEqual(planFindings([shot(1, { eyelinePresetId: 'off_left' }), shot(2, { eyelinePresetId: 'off_left' })]), []);
  // two different people in a conversation look toward each other: that is not this rule
  assert.deepEqual(planFindings([shot(1, { eyelinePresetId: 'off_left', characters: ['Mira'] }), shot(2, { eyelinePresetId: 'off_right', characters: ['Jon'] })]), []);
});

test('no-opposite-move keeps its meaning and now carries its rule id', () => {
  const findings = planFindings([shot(1, { cameraMovementPreset: 'pan-left' }), shot(2, { cameraMovementPreset: 'pan-right' })]);
  assert.deepEqual(findings.map((f) => f.code), ['no-opposite-move']);
});

test('one-lens: two focal lengths in one shot, from the preset, the number field or the text', () => {
  assert.deepEqual(planFindings([shot(1, { lensPresetId: '35mm', prompt: 'A woman at a window, shot on an 85mm lens' })]).map((f) => f.code), ['one-lens']);
  assert.deepEqual(planFindings([shot(1, { lensPresetId: '50mm', focalLength: 24 })]).map((f) => f.code), ['one-lens']);
  assert.deepEqual(planFindings([shot(1, { lensPresetId: '50mm', focalLength: '50' })]), []);
  // a film stock is not a lens
  assert.deepEqual(planFindings([shot(1, { lensPresetId: '50mm', prompt: 'grainy 16mm film look' })]), []);
  assert.deepEqual(planFindings([shot(1, { lensPresetId: 'auto' })]), []);
});

test('reveal-settles: a reveal that is followed by another movement does not settle', () => {
  assert.deepEqual(planFindings([shot(1, { cameraMovementPreset: 'pan-reveal', cameraMovementPreset2: 'dolly-in' })]).map((f) => f.code), ['reveal-settles']);
  assert.deepEqual(planFindings([shot(1, { cameraMovementPreset: 'dolly-in', cameraMovementPreset2: 'pan-reveal' })]), []);
  assert.deepEqual(planFindings([shot(1, { cameraMovementPreset: 'pan-reveal' })]), []);
});

test('max-two-movements counts the movements the motion text names as well as the presets', () => {
  const text = 'Camera movement: slow dolly in. Then smooth pan left. And gentle tilt up.';
  assert.deepEqual(planFindings([shot(1, { cameraMovementPreset: 'dolly-in', motionPrompt: text })]).map((f) => f.code), ['max-two-movements']);
  assert.deepEqual(planFindings([shot(1, { cameraMovementPreset: 'dolly-in', cameraMovementPreset2: 'pan-left', motionPrompt: 'Camera movement: slow dolly in, then smooth pan left.' })]), []);
});

test('match-preset: a motion text that asks for the opposite of the chosen movement, or any movement on a still shot', () => {
  assert.deepEqual(planFindings([shot(1, { cameraMovementPreset: 'pan-left', motionPrompt: 'smooth pan right across the room' })]).map((f) => f.code), ['match-preset']);
  assert.deepEqual(planFindings([shot(1, { cameraMovementPreset: 'none', motionPrompt: 'Camera movement: slow dolly in.' })]).map((f) => f.code), ['match-preset']);
  assert.deepEqual(planFindings([shot(1, { cameraMovementPreset: 'pan-left', motionPrompt: 'Camera movement: smooth pan left.' })]), []);
  assert.deepEqual(planFindings([shot(1, { motionPrompt: 'Camera movement: slow dolly in.' })]), []);
});

test('no-cut-inside: the text asks for a cut inside one clip', () => {
  assert.deepEqual(planFindings([shot(1, { prompt: 'She opens the door, then cut to the street outside' })]).map((f) => f.code), ['no-cut-inside']);
  assert.deepEqual(planFindings([shot(1, { prompt: 'She cuts the bread on a wooden board' })]), []);
});

test('notes that have no camera rule keep their lint code, and the continuity ids are shared', () => {
  const close = planFindings([shot(1, { cameraMovementPreset: 'crane-down', shotTypePresetId: 'closeup' })]);
  assert.deepEqual(close.map((f) => [f.code, f.ruleId]), [['needs-wide-frame', undefined]]);
  const jump = planFindings([shot(1, { shotTypePresetId: 'closeup' }), shot(2, { shotTypePresetId: 'closeup' })]);
  assert.deepEqual(jump.map((f) => f.code), ['jump-cut']);
  const eyes = planFindings([shot(1, { characters: ['Mira'], eyelinePresetId: 'off_left' }), shot(2, { characters: ['Jon'], eyelinePresetId: 'off_left' })]);
  assert.deepEqual(eyes.map((f) => f.code), ['eyeline']);
});

test('one rule id at plan time and at review time', () => {
  // the review of rendered frames: frame-pair check types and visual review categories
  assert.deepEqual(Object.values(AUTOCUT_ISSUE_RULE_ID).sort(), ['axis-180', 'eyeline', 'jump-cut', 'prop-continuity', 'screen-direction']);
  assert.equal(ruleIdOfReviewFinding('jump_cut'), 'jump-cut');
  assert.equal(ruleIdOfReviewFinding('180_degree'), 'axis-180');
  assert.equal(ruleIdOfReviewFinding('screen_direction'), 'screen-direction');
  assert.equal(ruleIdOfReviewFinding('props'), 'prop-continuity');
  assert.equal(ruleIdOfReviewFinding('lighting'), undefined);
  // every plan-time continuity code is a rule id the review also uses
  const planned = new Set(['axis-180', 'screen-direction', 'eyeline', 'jump-cut']);
  const review = new Set(Object.values(AUTOCUT_ISSUE_RULE_ID));
  for (const id of planned) assert.ok(review.has(id as never), id);
  const reviewed = toShotContinuityReview({ score: 60, status: 'drift', summary: 's', issues: [{ category: 'screen_direction', severity: 'high', message: 'flipped' }, { category: 'lighting', severity: 'low', message: 'warm' }], promptFix: '', needsReverseAngle: false, reverseYaw: null, reverseReason: '' }, { model: 'm' });
  assert.deepEqual(reviewed.issues.map((issue) => issue.ruleId), ['screen-direction', undefined]);
});

test('the Director output is checked before it is applied: warnings, not blocking', () => {
  const scene = { sceneNumber: 1, slugline: 'INT. KITCHEN - DAY', text: 'Mira makes tea.' };
  const refs = [{ id: 'c1', name: 'Mira', type: 'character' }] as unknown as ReferenceItem[];
  const { shots } = buildSceneShots(scene as never, [
    { prompt: 'Mira at the kettle', shotType: 'medium', cameraMovement: 'handheld', characters: ['Mira'], screenSide: 'left' },
    { prompt: 'Mira at the cup, cut to the door', shotType: 'medium', characters: ['Mira'], screenSide: 'right' },
  ], refs);
  const findings = planFindings(shots.map(ruleShotOf));
  assert.deepEqual(findings.map((f) => f.code).sort(), ['axis-180', 'no-cut-inside']);
  assert.match(findingLine(findings[0]), /^\[[a-z0-9-]+\] Shot 1\.\d/);
});

test('the Coverage review reports the same findings with their rule ids', () => {
  const report = buildCoverageReview('', [
    { shot: 1, prompt: 'p', description: 'd', characters: ['Mira'], sceneNumber: 1, sceneShotNumber: 1, screenSideId: 'left', lensPresetId: '35mm', focalLengthMm: 85 },
    { shot: 2, prompt: 'p', description: 'd', characters: ['Mira'], sceneNumber: 1, sceneShotNumber: 2, screenSideId: 'right' },
  ] as never, []);
  assert.deepEqual(report.cameraFindings.map((f) => f.code).sort(), ['axis-180', 'one-lens']);
  assert.equal(report.cameraNotes.length, report.cameraFindings.length);
});

test('the older ViMax Director prompt carries the camera rules block', () => {
  const source = readFileSync(new URL('./geminiService.ts', import.meta.url), 'utf8');
  const start = source.indexOf('export const generateViMaxStoryboard = async');
  const end = source.indexOf('**SCRIPT CHUNK:**', start);
  assert.ok(start > 0 && end > start);
  assert.ok(source.slice(start, end).includes('${DIRECTOR_CAMERA_RULES}'));
});
