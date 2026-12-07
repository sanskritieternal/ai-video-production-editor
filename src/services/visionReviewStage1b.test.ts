import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_VISION_THRESHOLDS } from './visionReview.ts';
import { extractClipFrames, type ExtractFramesFn } from './visionReviewFrames.ts';
import { createVisionReviewHistory, resultFromHistory, visionReviewCacheKey, type VisionHistoryStorage } from './visionReviewHistory.ts';

const memoryStorage = (initial: string | null = null): VisionHistoryStorage & { value: () => string | null } => {
  let value = initial;
  return { read: () => value, write: (next) => { value = next; }, value: () => value };
};

test('extractClipFrames asks for evenly spaced times and returns frames in time order', async () => {
  let asked: number[] = [];
  const extract: ExtractFramesFn = async (payload) => {
    asked = payload.times;
    return {
      ok: true,
      frames: [...payload.times].reverse().map((time) => ({ time, mimeType: 'image/jpeg', base64: `frame-${time}` })),
      failed: [],
    };
  };
  const result = await extractClipFrames({ filePath: 'C:/clips/S01.mp4', durationSec: 8, maxFrames: 3 }, extract);
  assert.deepEqual(asked, [2, 4, 6]);
  assert.deepEqual(result.frames.map((frame) => frame.timestampSec), [2, 4, 6]);
  assert.deepEqual(result.failed, []);
});

test('extractClipFrames keeps the frames that worked and reports the ones that did not', async () => {
  const extract: ExtractFramesFn = async () => ({
    ok: true,
    frames: [{ time: 2, mimeType: 'image/png', base64: 'ok' }],
    failed: [{ time: 4, error: 'seek failed' }],
  });
  const result = await extractClipFrames({ filePath: 'x.mp4', durationSec: 8, maxFrames: 2 }, extract);
  assert.equal(result.frames.length, 1);
  assert.deepEqual(result.failed, [{ time: 4, error: 'seek failed' }]);
});

test('extractClipFrames throws when no frame can be read or the shell reports an error', async () => {
  await assert.rejects(
    extractClipFrames({ filePath: 'x.mp4', durationSec: 8 }, async () => ({ ok: false, frames: [], failed: [], error: 'ffmpeg missing' })),
    /ffmpeg missing/,
  );
  await assert.rejects(
    extractClipFrames({ filePath: 'x.mp4', durationSec: 8 }, async () => ({ ok: true, frames: [], failed: [{ time: 2, error: 'no stream' }] })),
    /No frame could be read.*no stream/,
  );
  await assert.rejects(extractClipFrames({ filePath: 'x.mp4', durationSec: 0 }, async () => assert.fail('no call expected')), /no usable length/);
});

test('extractClipFrames drops a frame in an unsupported image type', async () => {
  const result = await extractClipFrames({ filePath: 'x.mp4', durationSec: 8, maxFrames: 2 }, async () => ({
    ok: true,
    frames: [
      { time: 2, mimeType: 'image/gif', base64: 'nope' },
      { time: 4, mimeType: 'image/jpeg', base64: 'yes' },
    ],
    failed: [],
  }));
  assert.deepEqual(result.frames.map((frame) => frame.timestampSec), [4]);
  assert.match(result.failed[0].error, /Unsupported frame type/);
});

const keyInput = {
  clipKey: 'S01-01:v3',
  references: [{ name: 'Maya', base64: 'AAA' }],
  provider: 'openai' as const,
  model: 'gpt-test',
  criteria: ['identity', 'environment'],
  thresholds: DEFAULT_VISION_THRESHOLDS,
  shotDescription: 'Maya at the gate',
};

test('the cache key is stable for the same inputs and changes when any input changes', () => {
  const base = visionReviewCacheKey(keyInput);
  assert.equal(visionReviewCacheKey({ ...keyInput, criteria: ['environment', 'identity'] }), base, 'criteria order should not matter');
  assert.notEqual(visionReviewCacheKey({ ...keyInput, model: 'gpt-other' }), base);
  assert.notEqual(visionReviewCacheKey({ ...keyInput, references: [{ name: 'Maya', base64: 'BBB' }] }), base, 'a swapped picture is a new review');
  assert.notEqual(visionReviewCacheKey({ ...keyInput, clipKey: 'S01-01:v4' }), base, 'a re-filmed clip is a new review');
  assert.notEqual(visionReviewCacheKey({ ...keyInput, thresholds: { ...DEFAULT_VISION_THRESHOLDS, passAt: 90 } }), base);
});

test('history records newest last, reads back by key and filters by shot', () => {
  const storage = memoryStorage();
  const history = createVisionReviewHistory(storage, 10);
  history.record({ key: 'a', shot: 1, verdict: 'PASS', source: 'vision', correction: '', criteria: [] }, '2026-12-07T10:00:00.000Z');
  history.record({ key: 'b', shot: 2, verdict: 'DRIFT', source: 'vision', correction: 'widen the gate', criteria: [] }, '2026-12-07T10:01:00.000Z');
  assert.equal(history.get('b')?.verdict, 'DRIFT');
  assert.deepEqual(history.list(2).map((entry) => entry.key), ['b']);
  assert.deepEqual(history.list().map((entry) => entry.key), ['b', 'a']);
});

test('history keeps only the newest entries up to the limit', () => {
  const history = createVisionReviewHistory(memoryStorage(), 2);
  for (const key of ['a', 'b', 'c']) {
    history.record({ key, shot: 1, verdict: 'PASS', source: 'vision', correction: '', criteria: [] });
  }
  assert.deepEqual(history.list().map((entry) => entry.key), ['c', 'b']);
});

test('corrupt stored history is ignored instead of breaking the batch', () => {
  const history = createVisionReviewHistory(memoryStorage('{not json'));
  assert.equal(history.get('anything'), undefined);
  assert.deepEqual(history.list(), []);
  history.record({ key: 'z', shot: 1, verdict: 'PASS', source: 'vision', correction: '', criteria: [] });
  assert.equal(history.get('z')?.verdict, 'PASS');
});

test('a cached entry comes back as the same review result', () => {
  const history = createVisionReviewHistory(memoryStorage());
  const entry = history.record({ key: 'k', shot: 3, provider: 'anthropic', model: 'claude-test', verdict: 'NEEDS_REVIEW', source: 'embedding-fallback', correction: '', criteria: [], fallbackReason: 'overloaded' });
  const result = resultFromHistory(entry);
  assert.equal(result.verdict, 'NEEDS_REVIEW');
  assert.equal(result.source, 'embedding-fallback');
  assert.equal(result.fallbackReason, 'overloaded');
});
