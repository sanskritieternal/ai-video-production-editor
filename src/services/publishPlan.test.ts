import test from 'node:test';
import assert from 'node:assert/strict';

import { PLATFORM_IDS, PLATFORM_PROFILES, captionProblems, platformProfile, videoProblems } from './socialPlatforms.ts';
import {
  chosenPlatforms, conflictingItems, emptyPublishPlan, entryFor, queueState, readinessFor, setChosen, sortQueue, updateEntry,
  type QueueItem,
} from './publishPlan.ts';

test('every platform the owner named has exactly one profile, with a check date and a note', () => {
  assert.equal(PLATFORM_PROFILES.length, 16);
  assert.equal(new Set(PLATFORM_IDS).size, PLATFORM_IDS.length);
  for (const profile of PLATFORM_PROFILES) {
    assert.match(profile.lastChecked, /^\d{4}-\d{2}-\d{2}$/, profile.id);
    assert.ok(profile.note.length > 0, profile.id);
  }
});

test('platforms without a public posting route are marked export only', () => {
  for (const id of ['snapchat', 'whatsapp', 'wechat', 'bilibili', 'rumble'] as const) assert.equal(platformProfile(id).directPost, 'export-only', id);
  assert.equal(platformProfile('youtube').directPost, 'planned');
});

test('unknown limits are null, not guessed', () => {
  assert.equal(platformProfile('rumble').maxSeconds, null);
  assert.equal(platformProfile('rumble').captionMax, null);
});

test('a too-long video and a horizontal video on a vertical platform are both reported', () => {
  const instagram = platformProfile('instagram');
  const problems = videoProblems(instagram, { seconds: 200, format: 'horizontal' });
  assert.equal(problems.length, 2);
  assert.match(problems[0], /180 seconds/);
  assert.match(problems[1], /vertical/);
});

test('unknown facts are not problems', () => {
  assert.deepEqual(videoProblems(platformProfile('youtube'), {}), []);
  assert.deepEqual(videoProblems(platformProfile('instagram'), { seconds: null, megabytes: null }), []);
});

test('a caption over the limit and too many hashtags are reported', () => {
  const x = platformProfile('x');
  assert.equal(captionProblems(x, 'a'.repeat(281), []).length, 1);
  const instagram = platformProfile('instagram');
  const tags = Array.from({ length: 31 }, (_, i) => `#t${i}`);
  assert.match(captionProblems(instagram, 'ok', tags)[0], /31 hashtags/);
  assert.deepEqual(captionProblems(x, 'short', ['#a']), []);
});

test('turning a platform off keeps its schedule and video', () => {
  let plan = setChosen(undefined, 'youtube', true);
  plan = updateEntry(plan, 'youtube', { scheduledAt: '2026-12-10T18:00', videoPath: 'C:/films/final.mp4' });
  plan = setChosen(plan, 'youtube', false);
  assert.equal(entryFor(plan, 'youtube').chosen, false);
  assert.equal(entryFor(plan, 'youtube').scheduledAt, '2026-12-10T18:00');
  assert.equal(entryFor(plan, 'youtube').videoPath, 'C:/films/final.mp4');
  assert.deepEqual(chosenPlatforms(plan), []);
});

test('updates never change the input plan', () => {
  const before = emptyPublishPlan();
  const after = setChosen(before, 'tiktok', true);
  assert.deepEqual(before.platforms, {});
  assert.equal(entryFor(after, 'tiktok').chosen, true);
});

test('readiness lists what is missing, and the upload is not needed to be ready', () => {
  const entry = { chosen: true, videoPath: 'C:/films/final.mp4', video: { seconds: 60, format: 'vertical' as const }, scheduledAt: '2026-12-10T18:00' };
  const ready = readinessFor('tiktok', entry, { caption: 'A caption', hashtags: ['#film'] });
  assert.equal(ready.ready, true);
  assert.equal(ready.checks.find((check) => check.key === 'uploaded')?.done, false);
  const missing = readinessFor('tiktok', { chosen: true }, { caption: '', hashtags: [] });
  assert.equal(missing.ready, false);
  assert.deepEqual(missing.checks.filter((check) => !check.done && check.key !== 'uploaded').map((check) => check.key), ['video', 'caption', 'schedule']);
});

test('a problem with the video blocks readiness with its reason', () => {
  const entry = { chosen: true, videoPath: 'x.mp4', video: { seconds: 999, format: 'vertical' as const }, scheduledAt: '2026-12-10T18:00' };
  const readiness = readinessFor('instagram', entry, { caption: 'ok', hashtags: [] });
  assert.equal(readiness.ready, false);
  assert.match(readiness.checks.find((check) => check.key === 'tags')?.reason || '', /180 seconds/);
});

test('queue state: uploaded wins, then overdue, then exported, then ready', () => {
  const now = new Date('2026-12-08T12:00:00Z');
  assert.equal(queueState({ chosen: true, uploadedAt: '2026-12-01T00:00:00Z', scheduledAt: '2026-12-02T00:00:00Z' }, true, now), 'uploaded');
  assert.equal(queueState({ chosen: true, scheduledAt: '2026-12-07T00:00:00Z' }, true, now), 'overdue');
  assert.equal(queueState({ chosen: true, scheduledAt: '2026-12-10T00:00:00Z', exportedAt: '2026-12-07T10:00:00Z' }, true, now), 'exported');
  assert.equal(queueState({ chosen: true, scheduledAt: '2026-12-10T00:00:00Z' }, true, now), 'ready to export');
  assert.equal(queueState({ chosen: true }, false, now), 'not ready');
});

const item = (over: Partial<QueueItem>): QueueItem => ({ projectPath: 'p', projectName: 'Film', platform: 'youtube', platformName: 'YouTube', state: 'ready to export', ...over });

test('the queue sorts by time, items without a time last', () => {
  const sorted = sortQueue([item({ projectName: 'B', scheduledAt: '2026-12-11T10:00' }), item({ projectName: 'C' }), item({ projectName: 'A', scheduledAt: '2026-12-10T10:00' })]);
  assert.deepEqual(sorted.map((entry) => entry.projectName), ['A', 'B', 'C']);
});

test('two items on one platform at the same minute are conflicts; different platforms are not', () => {
  const conflicts = conflictingItems([
    item({ projectName: 'A', scheduledAt: '2026-12-10T18:00' }),
    item({ projectName: 'B', scheduledAt: '2026-12-10T18:00' }),
    item({ projectName: 'C', platform: 'vimeo', platformName: 'Vimeo', scheduledAt: '2026-12-10T18:00' }),
  ]);
  assert.deepEqual(conflicts.map((entry) => entry.projectName), ['A', 'B']);
});
