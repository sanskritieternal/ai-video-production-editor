import test from 'node:test';
import assert from 'node:assert/strict';

import { emptyPublishDetails } from './publishDetails.ts';
import { entryFor, queueState, readinessFor, type PlatformEntry, type PublishPlan } from './publishPlan.ts';
import { queueFromProjects } from './distributionQueue.ts';
import { buildPackage, captionText, readmeText, resolveVideoName, serializedCaption, videoTarget } from './publishPackage.ts';
import {
  clearUploaded, currentRevision, deliveryCurrency, deliveryReview, markUploaded, mediaIdOf, recordExport, recordFailure, replaceVideo,
} from './publishRevision.ts';
import { platformProfile } from './socialPlatforms.ts';

const details = (over: Record<string, unknown> = {}) => ({ ...emptyPublishDetails(), description: 'A caption', tags: ['film'], chosenTitle: 'A title', ...over });
const entryA = (): PlatformEntry => ({ chosen: true, videoPath: 'C:/films/a.mp4', mediaId: mediaIdOf('C:/films/a.mp4', 100, 1), video: { seconds: 60, format: 'horizontal' }, scheduledAt: '2026-12-10T18:00' });
const planOf = (entry: PlatformEntry): PublishPlan => ({ platforms: { youtube: entry } });
const AT = '2026-12-08T10:00:00.000Z';

const exported = (plan: PublishPlan, d = details()) => {
  const made = currentRevision('youtube', entryFor(plan, 'youtube'), d);
  return recordExport(plan, 'youtube', made, { at: AT, folder: 'Export/youtube', revision: 1, files: made.files, seconds: 60 });
};

// ---- APP-797: receipts bound to the media and text ----

test('an export made from video A does not count for video B', () => {
  const plan = exported(planOf(entryA()));
  assert.equal(deliveryReview('youtube', entryFor(plan, 'youtube'), details()).status, 'current');
  const replaced = replaceVideo(plan, 'youtube', details(), { path: 'C:/films/b.mp4', facts: { seconds: 30 }, mediaId: mediaIdOf('C:/films/b.mp4', 200, 2) });
  const review = deliveryReview('youtube', entryFor(replaced, 'youtube'), details());
  assert.equal(review.status, 'outdated');
  assert.deepEqual(review.changes.filter((label) => label === 'Video'), ['Video']);
  assert.equal(deliveryCurrency('youtube', entryFor(replaced, 'youtube'), details()).exportCurrent, false);
});

test('replacing the video after it was marked uploaded no longer shows as uploaded', () => {
  let plan = exported(planOf(entryA()));
  plan = markUploaded(plan, 'youtube', currentRevision('youtube', entryFor(plan, 'youtube'), details()), AT);
  const now = new Date('2026-12-09T12:00:00Z');
  const before = entryFor(plan, 'youtube');
  assert.equal(queueState(before, true, now, deliveryCurrency('youtube', before, details())), 'uploaded');
  const replaced = replaceVideo(plan, 'youtube', details(), { path: 'C:/films/b.mp4', facts: {}, mediaId: mediaIdOf('C:/films/b.mp4', 200, 2) });
  const entry = entryFor(replaced, 'youtube');
  assert.equal(deliveryReview('youtube', entry, details()).upload, 'older');
  assert.notEqual(queueState(entry, true, now, deliveryCurrency('youtube', entry, details())), 'uploaded');
  assert.ok(entry.uploadReceipt, 'the earlier upload is kept as history');
});

test('an entry saved before receipts existed is bound to its video when the video is replaced', () => {
  const legacy: PlatformEntry = { ...entryA(), exportedAt: AT, exportFolder: 'Export/youtube', uploadedAt: AT };
  assert.equal(deliveryReview('youtube', legacy, details()).legacy, true);
  assert.equal(deliveryReview('youtube', legacy, details()).status, 'current');
  const replaced = replaceVideo(planOf(legacy), 'youtube', details(), { path: 'C:/films/b.mp4', facts: {}, mediaId: mediaIdOf('C:/films/b.mp4', 5, 5) });
  const entry = entryFor(replaced, 'youtube');
  assert.equal(deliveryReview('youtube', entry, details()).status, 'outdated');
  assert.equal(deliveryReview('youtube', entry, details()).upload, 'older');
});

test('editing the caption or the title after an export marks the package outdated and names the change', () => {
  const plan = exported(planOf(entryA()));
  const entry = entryFor(plan, 'youtube');
  const caption = deliveryReview('youtube', entry, details({ description: 'A different caption' }));
  assert.equal(caption.status, 'outdated');
  assert.deepEqual(caption.changes, ['Caption']);
  const title = deliveryReview('youtube', entry, details({ chosenTitle: 'Another title' }));
  assert.ok(title.changes.includes('Title'));
});

test('a slow export of A that finishes after B was chosen does not certify B', () => {
  const entryAtStart = entryA();
  const madeFromA = currentRevision('youtube', entryAtStart, details());
  let plan = planOf(entryAtStart);
  plan = replaceVideo(plan, 'youtube', details(), { path: 'C:/films/b.mp4', facts: {}, mediaId: mediaIdOf('C:/films/b.mp4', 200, 2) });
  plan = recordExport(plan, 'youtube', madeFromA, { at: AT, folder: 'Export/youtube', revision: 1, files: madeFromA.files });
  const entry = entryFor(plan, 'youtube');
  assert.equal(entry.videoPath, 'C:/films/b.mp4');
  assert.equal(deliveryReview('youtube', entry, details()).status, 'outdated');
  assert.equal(deliveryCurrency('youtube', entry, details()).exportCurrent, false);
});

test('exporting twice with the same inputs shows no differences and the same revision', () => {
  const first = exported(planOf(entryA()));
  const again = recordExport(first, 'youtube', currentRevision('youtube', entryFor(first, 'youtube'), details()), { at: '2026-12-09T10:00:00.000Z', folder: 'Export/youtube', revision: 2, files: [] });
  const review = deliveryReview('youtube', entryFor(again, 'youtube'), details());
  assert.equal(review.status, 'current');
  assert.deepEqual(review.changes, []);
  assert.equal(entryFor(first, 'youtube').exportReceipt?.key, entryFor(again, 'youtube').exportReceipt?.key);
});

test('a failed attempt is told apart from a current package and an outdated one, and the earlier package stays on record', () => {
  const plan = exported(planOf(entryA()));
  const made = currentRevision('youtube', entryFor(plan, 'youtube'), details());
  const failed = recordFailure(plan, 'youtube', made, { at: '2026-12-09T10:00:00.000Z', reason: 'No space left on device' });
  const review = deliveryReview('youtube', entryFor(failed, 'youtube'), details());
  assert.equal(review.status, 'failed');
  assert.equal(review.failure?.reason, 'No space left on device');
  assert.equal(entryFor(failed, 'youtube').exportReceipt?.key, made.key);
  const retried = recordExport(failed, 'youtube', made, { at: '2026-12-10T10:00:00.000Z', folder: 'Export/youtube', revision: 2, files: [] });
  assert.equal(deliveryReview('youtube', entryFor(retried, 'youtube'), details()).status, 'current');
  assert.deepEqual(entryFor(retried, 'youtube').history?.map((event) => event.kind), ['exported', 'failed', 'exported']);
});

test('a never-exported entry is "not-exported"; clearing the upload mark keeps the history', () => {
  assert.equal(deliveryReview('youtube', entryA(), details()).status, 'not-exported');
  let plan = exported(planOf(entryA()));
  plan = markUploaded(plan, 'youtube', currentRevision('youtube', entryFor(plan, 'youtube'), details()), AT);
  plan = clearUploaded(plan, 'youtube');
  assert.equal(entryFor(plan, 'youtube').uploadedAt, undefined);
  assert.ok(entryFor(plan, 'youtube').history?.some((event) => event.kind === 'uploaded'));
});

test('the Distribution queue shows an outdated or failed delivery with a note and does not call it exported or uploaded', () => {
  const outdated = (() => {
    const plan = exported(planOf(entryA()));
    return replaceVideo(plan, 'youtube', details(), { path: 'C:/films/b.mp4', facts: { seconds: 20 }, mediaId: mediaIdOf('C:/films/b.mp4', 9, 9) });
  })();
  const items = queueFromProjects([{ path: 'C:/p', name: 'P', storyBible: { publishPlan: outdated, publishDetails: details() } as never }], new Date('2026-12-08T12:00:00'));
  assert.equal(items[0].state, 'ready to export');
  assert.equal(items[0].detail, 'Changed since the last export');
});

// ---- APP-798: the same text everywhere ----

test('the caption that is counted is the caption that is written', () => {
  const d = details({ description: 'a'.repeat(280), tags: ['film'] });
  const written = buildPackage({ projectName: 'P', platform: 'x', entry: { chosen: true }, details: d, madeAt: '' }).files.find((file) => file.relativePath.endsWith('caption.txt'))!.text;
  assert.equal(written, `${captionText(d)}\n`);
  assert.equal(captionText(d).length, 280 + 2 + 5);
  const readiness = readinessFor('x', { chosen: true, videoPath: 'v.mp4', scheduledAt: '2026-12-10T18:00' }, { caption: d.description, hashtags: d.tags });
  assert.equal(readiness.ready, false);
  assert.match(readiness.problems[0], /287 characters; X \(Twitter\) allows 280/);
});

test('the limit is exact: the limit passes, one more fails', () => {
  const entry = { chosen: true, videoPath: 'v.mp4', scheduledAt: '2026-12-10T18:00' };
  assert.deepEqual(readinessFor('x', entry, { caption: 'a'.repeat(280), hashtags: [] }).problems, []);
  assert.equal(readinessFor('x', entry, { caption: 'a'.repeat(281), hashtags: [] }).problems.length, 1);
  // 273 characters, a blank line and "#film" (5) are exactly 280.
  assert.deepEqual(readinessFor('x', entry, { caption: 'a'.repeat(273), hashtags: ['film'] }).problems, []);
  assert.equal(readinessFor('x', entry, { caption: 'a'.repeat(274), hashtags: ['film'] }).problems.length, 1);
});

test('empty tags, spaces and tags that already start with # are normalized before counting', () => {
  assert.equal(serializedCaption('Hi', ['', '  ', '#', '#film', ' ##art ', 'two words']), 'Hi\n\n#film #art #twowords');
  const entry = { chosen: true, videoPath: 'v.mp4', scheduledAt: '2026-12-10T18:00' };
  const tags = Array.from({ length: 30 }, (_, index) => `t${index}`);
  assert.deepEqual(readinessFor('instagram', entry, { caption: 'ok', hashtags: [...tags, '', '#'] }).problems.filter((problem) => /hashtags/.test(problem)), []);
  assert.match(readinessFor('instagram', entry, { caption: 'ok', hashtags: [...tags, 'one-more'] }).problems.join(' '), /31 hashtags/);
});

test('an emoji counts as one character, whitespace around the text is not counted', () => {
  const entry = { chosen: true, videoPath: 'v.mp4', scheduledAt: '2026-12-10T18:00' };
  assert.deepEqual(readinessFor('x', entry, { caption: `  ${'😀'.repeat(280)}  `, hashtags: [] }).problems, []);
  assert.equal(readinessFor('x', entry, { caption: '😀'.repeat(281), hashtags: [] }).problems.length, 1);
});

test('the chosen title is checked against the platform title limit', () => {
  const entry = { chosen: true, videoPath: 'v.mp4', scheduledAt: '2026-12-10T18:00' };
  const max = platformProfile('youtube').titleMax as number;
  assert.deepEqual(readinessFor('youtube', entry, { caption: 'ok', hashtags: [], title: 't'.repeat(max) }).problems, []);
  assert.match(readinessFor('youtube', entry, { caption: 'ok', hashtags: [], title: 't'.repeat(max + 1) }).problems[0], /The title is 101 characters; YouTube allows 100/);
  assert.deepEqual(readinessFor('tiktok', entry, { caption: 'ok', hashtags: [], title: 't'.repeat(500) }).problems, [], 'a platform without a title has no title limit');
});

test('the queue and the panel use the same caption check', () => {
  const d = details({ description: 'a'.repeat(280), tags: ['film'] });
  const items = queueFromProjects([{ path: 'C:/p', name: 'P', storyBible: { publishPlan: planWith('x'), publishDetails: d } as never }], new Date('2026-12-08T12:00:00'));
  assert.equal(items[0].state, 'not ready');
});
const planWith = (id: string): PublishPlan => ({ platforms: { [id]: { chosen: true, videoPath: 'v.mp4', scheduledAt: '2026-12-20T10:00' } } });

// ---- APP-801: one destination name ----

test('the readme names the file the package really holds', () => {
  const videoPath = 'C:\\films\\café.mp4';
  const readme = readmeText({ projectName: 'P', platform: 'youtube', entry: { chosen: true }, videoPath, madeAt: 'now' });
  assert.match(readme, /Video: `café\.mp4`/);
  assert.equal(videoTarget('youtube', videoPath), 'Export/youtube/café.mp4');
});

test('accented, Hindi and CJK names are kept; symbols and reserved names are made safe', () => {
  assert.equal(resolveVideoName('/x/café.mp4'), 'café.mp4');
  assert.equal(resolveVideoName('/x/वीडियो फ़िल्म.mp4'), 'वीडियो फ़िल्म.mp4');
  assert.equal(resolveVideoName('D:\\视频\\最终版.mov'), '最终版.mov');
  assert.equal(resolveVideoName('/x/Final Cut (v2).mp4'), 'Final Cut _v2_.mp4');
  assert.equal(resolveVideoName('/x/a:b?c*.mp4'), 'a_b_c_.mp4');
  assert.equal(resolveVideoName('/x/CON.mp4'), '_CON.mp4');
  assert.equal(resolveVideoName('/x/???.mp4'), 'video.mp4');
  assert.equal(resolveVideoName('/x/clip.mp4. '), 'clip.mp4');
});

test('two different source names give two different destinations, and the same name always gives the same one', () => {
  assert.notEqual(resolveVideoName('/a/café.mp4'), resolveVideoName('/a/cafe.mp4'));
  assert.notEqual(resolveVideoName('/a/视频一.mp4'), resolveVideoName('/a/视频二.mp4'));
  assert.equal(resolveVideoName('/a/café.mp4'), resolveVideoName('/b/café.mp4'));
  // A decomposed "é" (e + combining accent) and a composed one are the same name once normalized.
  assert.equal(resolveVideoName('/a/cafe\u0301.mp4'), resolveVideoName('/a/caf\u00e9.mp4'));
});

// ---- APP-807: the review ----

test('the review lists the files, the final caption, the measured length and what is missing', () => {
  const entry: PlatformEntry = { chosen: true, videoPath: 'C:/films/a.mp4', video: { megabytes: 5 }, mediaId: 'm' };
  const review = deliveryReview('youtube', entry, details({ pinnedComment: 'Hello' }));
  assert.deepEqual(review.files, ['caption.txt', 'readme.md', 'title.txt', 'pinned_comment.txt', 'a.mp4', 'package-manifest.json']);
  assert.equal(review.caption, 'A caption\n\n#film');
  assert.equal(review.captionLength, 16);
  assert.equal(review.captionMax, 5000);
  assert.ok(review.missing.includes('The length of the video was not measured.'));
  assert.ok(review.missing.includes('No time set.'));
  assert.equal(deliveryReview('youtube', entryA(), details()).seconds, 60);
});
