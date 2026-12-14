import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyImageInDecision, isEmptyImageIn, nodeReviewGateAction, nodeRunBlockedReason, NODE_EXECUTION_MODE_COPY, NODE_PROVIDER_KINDS, NODE_SAFETY_MODE_COPY } from './nodeRunPolicy.ts';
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
test('an empty Image In on a Video node is skipped with a note (APP-900)', () => {
  const decision = emptyImageInDecision({ consumerType: 'video', consumerId: 'video_1', sourceId: 'image_1', modelLabel: 'Seedance 1.5' });
  assert.deepEqual(decision, { action: 'skip', note: 'Image In image_1 is empty: made from the prompt alone' });
});
test('an empty Image In stops a model that needs a picture, naming the node and what to do', () => {
  const decision = emptyImageInDecision({ consumerType: 'video', consumerId: 'video_1', sourceId: 'image_1', modelLabel: 'Wan I2V' });
  assert.equal(decision.action, 'stop');
  if (decision.action === 'stop') assert.match(decision.message, /Video video_1 \(Wan I2V\).*Image In image_1 is empty.*Add a picture.*remove its connection/);
});
test('an empty Image In stops every other reader of a picture', () => {
  for (const consumerType of ['upscale', 'filter', 'model', 'output']) {
    const decision = emptyImageInDecision({ consumerType, consumerId: 'n_9', sourceId: 'image_2' });
    assert.equal(decision.action, 'stop', consumerType);
    if (decision.action === 'stop') assert.match(decision.message, /n_9.*image_2 is empty/);
  }
});
test('only an Image In node with no value counts as empty', () => {
  assert.equal(isEmptyImageIn({ type: 'imageInput', data: { value: '  ' } }), true);
  assert.equal(isEmptyImageIn({ type: 'imageInput', data: {} }), true);
  assert.equal(isEmptyImageIn({ type: 'imageInput', data: { value: 'data:image/png;base64,AAA' } }), false);
  assert.equal(isEmptyImageIn({ type: 'prompt', data: { value: '' } }), false);
  assert.equal(isEmptyImageIn(null), false);
});
