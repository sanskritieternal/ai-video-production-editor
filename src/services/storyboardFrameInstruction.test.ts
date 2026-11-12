import test from 'node:test';
import assert from 'node:assert/strict';
import { storyboardFrameInstruction } from './storyboardFrameInstruction.ts';

test('a labelled insert keeps visual action separate from audio and cast continuity notes', () => {
  const result = storyboardFrameInstruction('ACTION: Dry grass bends.\nAUDIO: Distant hoofbeats.\nMaintain Pratap and Chetak continuity.');
  assert.ok(result.includes('Dry grass bends.'));
  assert.ok(!result.includes('Distant hoofbeats'));
  assert.ok(!result.includes('Pratap'));
  assert.ok(result.includes('do not add their subjects'));
});

test('freeform descriptions receive no inferred rewrite', () => {
  assert.equal(storyboardFrameInstruction('A rider crosses a ridge.'), '');
});
