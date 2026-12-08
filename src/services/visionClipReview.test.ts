import test from 'node:test';
import assert from 'node:assert/strict';
import { VISION_CRITERIA, type CriterionJudgement } from './visionReview.ts';
import { reviewFilmedClip, verdictFromVisionResult, type FilmedClipReviewDeps } from './visionClipReview.ts';
import { createVisionReviewHistory, type VisionHistoryStorage } from './visionReviewHistory.ts';
import type { VisionTransport } from './visionReviewProviders.ts';

const memory = (): VisionHistoryStorage => {
  let value: string | null = null;
  return { read: () => value, write: (next) => { value = next; } };
};

const reference = { name: 'Maya', mimeType: 'image/png' as const, base64: 'REF' };

const answer = (score: number, correction = '') => JSON.stringify({
  criteria: VISION_CRITERIA.map((criterion) => ({ criterion, score, confidence: 0.9, frameTimestamps: [1.5], explanation: score < 60 ? `${criterion} is off` : 'ok' })),
  correction,
});

const openaiReply = (content: string) => JSON.stringify({ choices: [{ message: { content } }] });

const makeDeps = (overrides: Partial<FilmedClipReviewDeps> & { reply?: string; status?: number } = {}) => {
  const calls = { transport: 0, extract: 0 };
  const deps: FilmedClipReviewDeps = {
    extractFrames: async (payload) => {
      calls.extract += 1;
      return { ok: true, frames: payload.times.map((time) => ({ time, mimeType: 'image/jpeg', base64: `frame-${time}` })), failed: [] };
    },
    transport: (async () => {
      calls.transport += 1;
      return { status: overrides.status ?? 200, text: async () => overrides.reply ?? openaiReply(answer(90)) };
    }) as VisionTransport,
    readKey: () => 'KEY-TEST',
    history: createVisionReviewHistory(memory()),
    ...overrides,
  };
  return { deps, calls };
};

const input = {
  filePath: 'F:/proj/media/videos/shot_06_video.mp4',
  durationSec: 6,
  shotDescription: 'Maya at the gate',
  references: [reference],
  provider: 'openai' as const,
  model: 'gpt-5-nano',
};

test('a clip that matches comes back as an aligned verdict with its frames counted', async () => {
  const { deps, calls } = makeDeps();
  const outcome = await reviewFilmedClip(input, deps);
  assert.equal(outcome.verdict.status, 'aligned');
  assert.equal(outcome.verdict.score, 90);
  assert.equal(outcome.source, 'vision');
  assert.equal(outcome.cached, false);
  assert.equal(calls.transport, 1);
});

test('a second review of the same frames is reused from history without a provider call', async () => {
  const { deps, calls } = makeDeps();
  await reviewFilmedClip(input, deps);
  const again = await reviewFilmedClip(input, deps);
  assert.equal(again.cached, true);
  assert.equal(again.verdict.status, 'aligned');
  assert.equal(calls.transport, 1, 'no second provider call');
});

test('a re-filmed clip with different frames is reviewed again', async () => {
  const { deps, calls } = makeDeps();
  await reviewFilmedClip(input, deps);
  deps.extractFrames = async (payload) => ({ ok: true, frames: payload.times.map((time) => ({ time, mimeType: 'image/jpeg', base64: `new-${time}` })), failed: [] });
  const again = await reviewFilmedClip(input, deps);
  assert.equal(again.cached, false);
  assert.equal(calls.transport, 2);
});

test('a drifted clip becomes a drift verdict with issues and the correction', () => {
  const criteria: CriterionJudgement[] = VISION_CRITERIA.map((criterion) => ({ criterion, score: 90, confidence: 0.9, frameTimestamps: [], explanation: '' }));
  criteria[3] = { criterion: 'environment', score: 40, confidence: 0.9, frameTimestamps: [3], explanation: 'The gate is missing' };
  const verdict = verdictFromVisionResult({ verdict: 'DRIFT', criteria, correction: 'Put the gate back in frame' });
  assert.equal(verdict.status, 'drift');
  assert.equal(verdict.issues.length, 1);
  assert.equal(verdict.issues[0].category, 'environment');
  assert.equal(verdict.issues[0].severity, 'high');
  assert.equal(verdict.promptFix, 'Put the gate back in frame');
});

test('no key means the clip is not reviewed and the caller is told why', async () => {
  const { deps, calls } = makeDeps({ readKey: () => '' });
  await assert.rejects(reviewFilmedClip(input, deps), /No openai key is set/);
  assert.equal(calls.transport, 0);
});

test('a provider failure throws with the provider message, so the caller can fall back', async () => {
  const { deps } = makeDeps({ status: 401, reply: '{"error":{"message":"invalid key"}}' });
  await assert.rejects(reviewFilmedClip(input, deps), /openai answered 401/);
});

test('a bad answer from the model throws rather than reading as a score', async () => {
  const { deps } = makeDeps({ reply: openaiReply('I think it looks fine.') });
  await assert.rejects(reviewFilmedClip(input, deps), /did not return JSON/);
});

test('no readable frame stops the review before any provider call', async () => {
  const { deps, calls } = makeDeps({
    extractFrames: async () => ({ ok: false, frames: [], failed: [], error: 'ffmpeg missing' }),
  });
  await assert.rejects(reviewFilmedClip(input, deps), /ffmpeg missing/);
  assert.equal(calls.transport, 0);
});
