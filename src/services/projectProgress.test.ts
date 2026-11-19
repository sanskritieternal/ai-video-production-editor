import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateProjectProgress } from './projectProgress.ts';

const shot = (imageUrl = '', videoUrl = '', extra = {}) => ({ imageUrl, videoUrl, ...extra });

test('empty and legacy projects do not claim measurable production or delivery completion', () => {
  const result = calculateProjectProgress({ hasProvider: false, referenceCount: 0, shots: [], timelineClipCount: 0 });
  assert.equal(result.setup.percent, 0);
  assert.equal(result.production.state, 'unknown');
  assert.equal(result.production.percent, null);
  assert.equal(result.delivery.state, 'unknown');
});

test('an empty project with available device history reports delivery as not applicable', () => {
  const result = calculateProjectProgress({ hasProvider: false, referenceCount: 0, shots: [], timelineClipCount: 0, deliveryJobs: [] });
  assert.equal(result.delivery.state, 'not-applicable');
  assert.equal(result.delivery.percent, null);
});

test('setup readiness cannot hide mostly unrendered planned shots', () => {
  const shots = Array.from({ length: 190 }, (_, index) => shot('frame.png', index === 0 ? 'video.mp4' : ''));
  const result = calculateProjectProgress({ hasProvider: true, referenceCount: 1, shots, timelineClipCount: 1, deliveryJobs: [] });
  assert.equal(result.setup.percent, 100);
  assert.equal(result.production.percent, 1);
  assert.equal(result.production.completed, 1);
  assert.equal(result.production.total, 190);
  assert.equal(result.delivery.state, 'not-started');
});

test('partial storyboard and active filming remain truthful and actionable', () => {
  const result = calculateProjectProgress({ hasProvider: true, referenceCount: 2, shots: [shot('a.png'), shot('', '', { isFilming: true }), shot()], timelineClipCount: 0, deliveryJobs: [] });
  assert.equal(result.setup.percent, 75);
  assert.equal(result.production.state, 'in-progress');
  assert.equal(result.production.percent, 0);
  assert.equal(result.production.active, 1);
});

test('production completes only when every planned shot has rendered video', () => {
  const result = calculateProjectProgress({ hasProvider: true, referenceCount: 1, shots: [shot('a.png', 'a.mp4'), shot('b.png', 'b.mp4')], timelineClipCount: 2, deliveryJobs: [] });
  assert.equal(result.production.state, 'complete');
  assert.equal(result.production.percent, 100);
  assert.equal(result.delivery.state, 'not-started');
});

test('delivery distinguishes pending, blocked and completed final outputs', () => {
  const base = { hasProvider: true, referenceCount: 1, shots: [shot('a.png', 'a.mp4')], timelineClipCount: 1, timelineName: 'Film' };
  const pending = calculateProjectProgress({ ...base, deliveryJobs: [{ kind: 'media', status: 'running', progress: 42, timelineName: 'Film' }] });
  assert.equal(pending.delivery.state, 'in-progress');
  assert.equal(pending.delivery.percent, 42);
  const blocked = calculateProjectProgress({ ...base, deliveryJobs: [{ kind: 'media', status: 'error', timelineName: 'Film' }] });
  assert.equal(blocked.delivery.state, 'blocked');
  const cancelled = calculateProjectProgress({ ...base, deliveryJobs: [{ kind: 'media', status: 'cancelled', timelineName: 'Film' }] });
  assert.equal(cancelled.delivery.state, 'blocked');
  const complete = calculateProjectProgress({ ...base, deliveryJobs: [{ kind: 'media', status: 'done', outputPath: 'exports/final.mp4', timelineName: 'Film' }] });
  assert.equal(complete.delivery.state, 'complete');
  assert.equal(complete.delivery.percent, 100);
});

test('delivery evidence is scoped to the current project timeline', () => {
  const result = calculateProjectProgress({ hasProvider: true, referenceCount: 1, shots: [shot('a.png', 'a.mp4')], timelineClipCount: 1, timelineName: 'Current', deliveryJobs: [
    { kind: 'media', status: 'done', outputPath: 'other.mp4', timelineName: 'Other' },
    { kind: 'media', status: 'done', outputPath: 'legacy.mp4' },
  ] });
  assert.equal(result.delivery.state, 'not-started');
  assert.equal(result.delivery.completedOutputs, 0);
});

test('interchange and audio-only outputs do not claim final-film delivery', () => {
  const result = calculateProjectProgress({ hasProvider: true, referenceCount: 1, shots: [shot('a.png', 'a.mp4')], timelineClipCount: 1, deliveryJobs: [
    { kind: 'interchange', status: 'done', outputPath: 'film.fcpxml' },
    { kind: 'audio', status: 'done', outputPath: 'mix.wav' },
  ] });
  assert.equal(result.delivery.state, 'not-started');
  assert.equal(result.delivery.completedOutputs, 0);
});

test('the reference check says how many listed references still have no image', async () => {
  const { describeReferences } = await import('./projectProgress.ts');
  assert.equal(describeReferences(0, 0), 'Add at least one visual reference.');
  assert.equal(describeReferences(3, 0), '3 references available.');
  assert.equal(describeReferences(1, 2), '1 reference available. 2 have no image yet, so frames cannot use them.');
  assert.equal(describeReferences(4, 1), '4 references available. 1 has no image yet, so frames cannot use it.');
  assert.equal(describeReferences(0, 5), '5 references are listed but none has an image. Generate or upload the images in Concept.');
  const result = calculateProjectProgress({ hasProvider: true, referenceCount: 0, referencesWithoutImage: 5, shots: [], timelineClipCount: 0 });
  const check = result.setup.checks.find((entry) => entry.id === 'references');
  assert.equal(check?.complete, false);
  assert.match(check?.detail || '', /none has an image/);
});
