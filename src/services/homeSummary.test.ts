import test from 'node:test';
import assert from 'node:assert/strict';
import { dialAngle, filmSteps, greeting, waitingItems } from './homeSummary.ts';
import type { TaskRecord } from './taskCenter.ts';

const shots = [{ imageUrl: 'a', videoUrl: 'b' }, { imageUrl: 'a' }, {}, {}];

test('film steps count what the open project has, and an empty project is all zero', () => {
  assert.deepEqual(filmSteps(shots, 9).map((s) => [s.id, s.done, s.percent]), [['pictures', 2, 50], ['video', 1, 25], ['timeline', 4, 100]]);
  assert.deepEqual(filmSteps([], 3).map((s) => s.percent), [0, 0, 0]);
});

test('waiting items come from the key, failed jobs and shots that are not finished', () => {
  const failed: TaskRecord = { id: 't', label: 'Shot 12', kind: 'video', status: 'failed', progress: null, startedAt: 1, updatedAt: 2, error: 'Refused', workspaceId: 'VIDEO_GEN' };
  const items = waitingItems({ shots, tasks: [failed], apiKeyReady: false });
  assert.deepEqual(items.map((i) => [i.id, i.action, i.target]), [['key', 'Open Settings', 'settings'], ['t', 'Open', 'VIDEO_GEN'], ['pictures', 'Open shots', 'PROJECT'], ['video', 'Open shots', 'PROJECT']]);
  assert.equal(waitingItems({ shots, tasks: [{ ...failed, retry: () => {} }], apiKeyReady: true })[0].target, 'retry');
  assert.deepEqual(waitingItems({ shots: [], tasks: [], apiKeyReady: true }), []);
});

test('greeting and dial follow the clock', () => {
  assert.deepEqual([8, 13, 20].map(greeting), ['Good morning', 'Good afternoon', 'Good evening']);
  assert.equal(dialAngle(new Date(2026, 0, 1, 6, 0).getTime()), 90);
});
