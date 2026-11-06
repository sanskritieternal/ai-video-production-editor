import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCustomVideoBaseUrl, readCustomVideoField, resolveCustomVideoUrl, waitForCustomVideoJob } from './customVideoEndpoint.ts';

test('custom video URLs remain on the configured loopback server', () => {
  assert.equal(normalizeCustomVideoBaseUrl('http://127.0.0.1:8000/'), 'http://127.0.0.1:8000');
  assert.equal(resolveCustomVideoUrl('http://127.0.0.1:8000', '/jobs/one'), 'http://127.0.0.1:8000/jobs/one');
  assert.throws(() => normalizeCustomVideoBaseUrl('https://example.com'), /localhost/);
  assert.throws(() => resolveCustomVideoUrl('http://127.0.0.1:8000', 'http://example.com/video.mp4'), /configured local server/);
  assert.throws(() => normalizeCustomVideoBaseUrl('http://key@127.0.0.1:8000'), /credentials/);
});

test('custom video response fields can be mapped without executing code', () => {
  const response = { output: { files: { video: 'clip.mp4' }, videos: [{ url: '/clip.mp4' }] } };
  assert.equal(readCustomVideoField(response, 'output.files.video'), 'clip.mp4');
  assert.equal(readCustomVideoField(response, 'output.videos[0].url'), '/clip.mp4');
  assert.equal(readCustomVideoField(response, 'output.missing'), undefined);
  assert.equal(readCustomVideoField(response, '__proto__.constructor'), undefined);
});

test('custom video jobs poll until a video is ready', async () => {
  const ids: string[] = [];
  const result = await waitForCustomVideoJob({ status: 'pending', id: 'job-1' }, async (id) => {
    ids.push(id);
    return ids.length === 1 ? { status: 'pending', id } : { status: 'complete', videoUrl: '/files/clip.mp4' };
  }, { sleep: async () => {} });
  assert.deepEqual(ids, ['job-1', 'job-1']);
  assert.equal(result.videoUrl, '/files/clip.mp4');
});

test('custom video jobs report malformed and failed responses', async () => {
  await assert.rejects(waitForCustomVideoJob({ status: 'pending' }, async () => ({ status: 'complete', videoUrl: 'x' }), { sleep: async () => {} }), /without an ID/);
  await assert.rejects(waitForCustomVideoJob({ status: 'failed', message: 'GPU unavailable' }, async () => ({ status: 'complete', videoUrl: 'x' })), /GPU unavailable/);
});
