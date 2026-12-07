import test from 'node:test';
import assert from 'node:assert/strict';

import { conflictKeys, queueFromProjects, readProjectStory, summarize } from './distributionQueue.ts';

const NOW = new Date('2026-12-08T12:00:00');

const project = (path: string, name: string, publishPlan: Record<string, unknown>, description = 'A caption') => ({
  path,
  name,
  storyBible: {
    publishPlan: { platforms: publishPlan },
    publishDetails: { titles: [], description, tags: ['film'], settings: {} },
  } as never,
});

test('only chosen platforms are in the queue, each with its project and platform names', () => {
  const items = queueFromProjects([
    project('C:/a', 'Alpha', { youtube: { chosen: true, scheduledAt: '2026-12-10T18:00', videoPath: 'v.mp4', video: { seconds: 60 } }, vimeo: { chosen: false } }),
  ], NOW);
  assert.equal(items.length, 1);
  assert.equal(items[0].platformName, 'YouTube');
  assert.equal(items[0].projectName, 'Alpha');
});

test('items are sorted by time across projects', () => {
  const items = queueFromProjects([
    project('C:/a', 'Late', { youtube: { chosen: true, scheduledAt: '2026-12-12T10:00' } }),
    project('C:/b', 'Early', { tiktok: { chosen: true, scheduledAt: '2026-12-09T10:00' } }),
  ], NOW);
  assert.deepEqual(items.map((item) => item.projectName), ['Early', 'Late']);
});

test('a platform without a video or schedule is "not ready", and an overdue one is flagged', () => {
  const items = queueFromProjects([
    project('C:/a', 'Alpha', {
      youtube: { chosen: true },
      tiktok: { chosen: true, scheduledAt: '2026-12-01T10:00', videoPath: 'v.mp4', video: { seconds: 30 } },
    }),
  ], NOW);
  const byPlatform = Object.fromEntries(items.map((item) => [item.platform, item.state]));
  assert.equal(byPlatform.youtube, 'not ready');
  assert.equal(byPlatform.tiktok, 'overdue');
});

test('an exported package shows as exported, and an uploaded one as uploaded', () => {
  const items = queueFromProjects([
    project('C:/a', 'Alpha', {
      youtube: { chosen: true, scheduledAt: '2026-12-15T10:00', videoPath: 'v.mp4', exportedAt: '2026-12-07T10:00:00Z' },
      vimeo: { chosen: true, scheduledAt: '2026-12-16T10:00', videoPath: 'v.mp4', uploadedAt: '2026-12-07T10:00:00Z' },
    }),
  ], NOW);
  assert.equal(items.find((item) => item.platform === 'youtube')?.state, 'exported');
  assert.equal(items.find((item) => item.platform === 'vimeo')?.state, 'uploaded');
});

test('the summary counts each state and the total', () => {
  const items = queueFromProjects([
    project('C:/a', 'Alpha', { youtube: { chosen: true }, tiktok: { chosen: true, scheduledAt: '2026-12-01T10:00' } }),
  ], NOW);
  const summary = summarize(items);
  assert.equal(summary.total, 2);
  assert.equal(summary['not ready'], 1);
  assert.equal(summary.overdue, 1);
});

test('two projects on one platform at one minute are conflicts', () => {
  const items = queueFromProjects([
    project('C:/a', 'Alpha', { youtube: { chosen: true, scheduledAt: '2026-12-10T18:00' } }),
    project('C:/b', 'Beta', { youtube: { chosen: true, scheduledAt: '2026-12-10T18:00' } }),
    project('C:/c', 'Gamma', { youtube: { chosen: true, scheduledAt: '2026-12-10T19:00' } }),
  ], NOW);
  const keys = conflictKeys(items);
  assert.equal(keys.size, 2);
  assert.ok(keys.has('C:/a|youtube|2026-12-10T18:00'));
  assert.ok(!keys.has('C:/c|youtube|2026-12-10T19:00'));
});

test('a project with no plan contributes nothing', () => {
  assert.deepEqual(queueFromProjects([project('C:/a', 'Alpha', {})], NOW), []);
});

test('reading a project file parses its story, and a missing or broken file gives null', async () => {
  const story = { storyBible: { title: 'Alpha', publishPlan: { platforms: {} } } };
  const ok = await readProjectStory('C:/a', async () => new TextEncoder().encode(JSON.stringify(story)));
  assert.equal(ok?.title, 'Alpha');
  assert.equal(await readProjectStory('C:/a', async () => null), null);
  assert.equal(await readProjectStory('C:/a', async () => new TextEncoder().encode('{not json')), null);
  assert.equal(await readProjectStory('C:/a', async () => { throw new Error('denied'); }), null);
});
