import test from 'node:test';
import assert from 'node:assert/strict';
import { nodeReviewGateAction, nodeRunBlockedReason, NODE_EXECUTION_MODE_COPY, NODE_PROVIDER_KINDS, NODE_SAFETY_MODE_COPY } from './nodeRunPolicy.ts';
test('audio generation is provider-backed while local image processing is not', () => {
  assert.ok(NODE_PROVIDER_KINDS.has('music'));
  assert.ok(NODE_PROVIDER_KINDS.has('sfx'));
  assert.ok(!NODE_PROVIDER_KINDS.has('filter'));
  assert.ok(!NODE_PROVIDER_KINDS.has('sketch'));
});
test('locked mode prevents every run, including processing without providers', () => {
  assert.ok(nodeRunBlockedReason('locked','hybrid',true));
  assert.ok(nodeRunBlockedReason('locked','local',false));
});
test('local mode rejects remote model work while allowing local processing', () => {
  assert.ok(nodeRunBlockedReason('review','local',true));
  assert.equal(nodeRunBlockedReason('review','local',false),null);
  assert.equal(nodeRunBlockedReason('review','hybrid',true),null);
});
test('review mode stages exactly one explicit approval for the current graph', () => {
  assert.equal(nodeReviewGateAction('review', false), 'stage');
  assert.equal(nodeReviewGateAction('review', true), 'run');
  assert.equal(nodeReviewGateAction('draft', false), 'run');
  assert.equal(nodeReviewGateAction('locked', true), 'blocked');
});
test('mode copy states the real routing and approval behavior', () => {
  assert.match(NODE_EXECUTION_MODE_COPY.cloud.description, /orchestration.*remain/i);
  assert.match(NODE_EXECUTION_MODE_COPY.hybrid.description, /configured local or provider/i);
  assert.match(NODE_SAFETY_MODE_COPY.review.description, /second explicit approval/i);
  assert.match(NODE_SAFETY_MODE_COPY.draft.description, /without a separate human approval/i);
});
