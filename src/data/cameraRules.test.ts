import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMERA_RULES, CAMERA_RULES_BLOCK } from './cameraRules.ts';
import { DIRECTOR_CAMERA_RULES } from '../utils/directorAgent.ts';
import { buildMotionPromptRequest } from '../utils/motionPromptRequest.ts';

test('the block is 8 to 12 short rules and under 900 characters', () => {
  assert.ok(CAMERA_RULES.length >= 8 && CAMERA_RULES.length <= 12);
  assert.ok(CAMERA_RULES_BLOCK.length < 900, String(CAMERA_RULES_BLOCK.length));
  assert.ok(CAMERA_RULES.every((rule) => rule.length < 140 && rule.endsWith('.')));
});

test('the block carries the rules the plan names', () => {
  for (const pattern of [/180-degree/, /screen direction/, /at most two camera movements/i, /one lens or focal length/i, /reveal ends on the revealed subject/i, /locked camera/i, /movement preset/i, /slow and smooth/i]) {
    assert.match(CAMERA_RULES_BLOCK, pattern);
  }
});

test('the Director has the block', () => {
  assert.equal(DIRECTOR_CAMERA_RULES, CAMERA_RULES_BLOCK);
});

test('the motion-prompt request has the block, once, and keeps its other parts', () => {
  const request = buildMotionPromptRequest('The script.', 3, 'A girl runs.', 'Watercolour', 'Vertical 9:16');
  assert.equal(request.split(CAMERA_RULES_BLOCK).length - 1, 1);
  assert.match(request, /Shot Description from Script:\*\* "A girl runs\." \(This is Shot 3\)/);
  assert.match(request, /Visual Style:\*\* Watercolour/);
  assert.match(request, /Aspect Ratio \/ Framing Strategy:\*\* Vertical 9:16/);
  assert.match(request, /Generate only the motion prompt\.$/);
});
