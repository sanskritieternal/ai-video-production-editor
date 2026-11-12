import assert from 'node:assert/strict';
import test from 'node:test';
import { createTestContext } from '../mcpHarness.ts';
import { progressFor } from './projectProgressTools.ts';

test('agent progress cannot confuse one rendered shot with project completion', () => {
  const shots = Array.from({ length: 190 }, (_, index) => ({ shot: index + 1, prompt: '', description: '', characters: [], environment: null, imageUrl: 'frame.png', videoUrl: index === 0 ? 'one.mp4' : '' }));
  const { ctx } = createTestContext({ timelineClips: [], extras: { apiKeyReady: true, storyBible: { moodboard: [{ id: 'ref' }] }, references: [], shotPrompts: shots } });
  const result = progressFor(ctx);
  assert.equal(result.setup.percent, 100);
  assert.equal(result.production.percent, 1);
  assert.equal(result.production.completed, 1);
  assert.equal(result.production.total, 190);
});
