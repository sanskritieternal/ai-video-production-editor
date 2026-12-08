import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VISION_CRITERIA,
  decideVisionVerdict,
  parseVisionAnswer,
  runVisionReview,
  sampleFrameTimes,
  type CriterionJudgement,
  type VisionReviewRequest,
} from './visionReview.ts';
import { buildVisionRequest, extractVisionText, sendVisionReview, type VisionTransport } from './visionReviewProviders.ts';

const image = { mimeType: 'image/png' as const, base64: 'AAAA' };
const request: VisionReviewRequest = {
  shotDescription: 'Maya stands at the herb garden gate at dawn.',
  references: [{ name: 'Maya', ...image }],
  frames: [{ timestampSec: 2, ...image }, { timestampSec: 4, ...image }],
  criteria: VISION_CRITERIA,
};

const judge = (score: number, confidence = 0.9, criterion: CriterionJudgement['criterion'] = 'identity'): CriterionJudgement => ({
  criterion,
  score,
  confidence,
  frameTimestamps: [],
  explanation: '',
});

const allCriteriaJson = (score: number, confidence = 0.9, correction = '') => JSON.stringify({
  criteria: VISION_CRITERIA.map((criterion) => ({ criterion, score, confidence, frameTimestamps: [2], explanation: 'ok' })),
  correction,
});

test('a clip matching every criterion with confidence is PASS', () => {
  assert.equal(decideVisionVerdict(VISION_CRITERIA.map((c) => judge(90, 0.9, c))), 'PASS');
});

test('one confident criterion below the drift line makes the clip DRIFT', () => {
  const criteria = VISION_CRITERIA.map((c) => judge(90, 0.9, c));
  criteria[3] = judge(40, 0.8, 'environment');
  assert.equal(decideVisionVerdict(criteria), 'DRIFT');
});

test('a low score the model is not sure of does not decide DRIFT on its own', () => {
  const criteria = VISION_CRITERIA.map((c) => judge(90, 0.9, c));
  criteria[3] = judge(40, 0.2, 'environment');
  assert.equal(decideVisionVerdict(criteria), 'NEEDS_REVIEW');
});

test('scores between the drift line and the pass line need review', () => {
  assert.equal(decideVisionVerdict(VISION_CRITERIA.map((c) => judge(70, 0.9, c))), 'NEEDS_REVIEW');
});

test('no criteria at all needs review, never PASS', () => {
  assert.equal(decideVisionVerdict([]), 'NEEDS_REVIEW');
});

test('parseVisionAnswer accepts the contract and strips a code fence', () => {
  const answer = parseVisionAnswer('```json\n' + allCriteriaJson(85, 0.9, 'Hold the gate height') + '\n```');
  assert.equal(answer.criteria.length, VISION_CRITERIA.length);
  assert.equal(answer.correction, 'Hold the gate height');
});

test('parseVisionAnswer rejects missing criteria, bad ranges and unknown names', () => {
  assert.throws(() => parseVisionAnswer('not json'), /did not return JSON/);
  assert.throws(() => parseVisionAnswer(JSON.stringify({ criteria: [] })), /left out/);
  assert.throws(() => parseVisionAnswer(JSON.stringify({ criteria: [{ criterion: 'identity', score: 150, confidence: 1 }] })), /out of range/);
  assert.throws(() => parseVisionAnswer(JSON.stringify({ criteria: [{ criterion: 'vibes', score: 50, confidence: 1 }] })), /Unknown criterion/);
});

test('sampleFrameTimes spreads frames evenly and never returns the first or last instant', () => {
  assert.deepEqual(sampleFrameTimes(8, 3), [2, 4, 6]);
  assert.deepEqual(sampleFrameTimes(2, 4), [0.67, 1.33]);
  assert.deepEqual(sampleFrameTimes(0, 4), []);
});

test('runVisionReview returns the vision verdict when the model answers well', async () => {
  const result = await runVisionReview(request, {
    provider: 'openai',
    model: 'gpt-test',
    reviewWith: async () => allCriteriaJson(92, 0.9),
    embeddingFallback: async () => assert.fail('the fallback should not run'),
  });
  assert.equal(result.source, 'vision');
  assert.equal(result.verdict, 'PASS');
  assert.equal(result.provider, 'openai');
});

test('runVisionReview falls back to embeddings and says why when the provider fails', async () => {
  const result = await runVisionReview(request, {
    provider: 'anthropic',
    model: 'claude-test',
    reviewWith: async () => { throw new Error('anthropic answered 500: overloaded'); },
    embeddingFallback: async () => ({ verdict: 'NEEDS_REVIEW', criteria: [] }),
  });
  assert.equal(result.source, 'embedding-fallback');
  assert.equal(result.verdict, 'NEEDS_REVIEW');
  assert.match(result.fallbackReason ?? '', /overloaded/);
});

test('runVisionReview falls back when a clip has no frames', async () => {
  const result = await runVisionReview({ ...request, frames: [] }, {
    provider: 'gemini',
    model: 'gemini-test',
    reviewWith: async () => allCriteriaJson(92),
    embeddingFallback: async () => ({ verdict: 'PASS', criteria: [] }),
  });
  assert.equal(result.source, 'embedding-fallback');
  assert.match(result.fallbackReason ?? '', /No frames/);
});

test('buildVisionRequest puts the key only in the header and sends the frames to each provider', () => {
  const gemini = buildVisionRequest('gemini', 'gemini-test', 'KEY-123', request);
  assert.equal(gemini.headers['x-goog-api-key'], 'KEY-123');
  assert.equal(gemini.body.includes('KEY-123'), false);
  assert.match(gemini.url, /models\/gemini-test:generateContent$/);

  const openai = buildVisionRequest('openai', 'gpt-test', 'KEY-123', request);
  assert.equal(openai.headers.Authorization, 'Bearer KEY-123');
  assert.equal(openai.body.includes('KEY-123'), false);
  assert.equal(JSON.parse(openai.body).messages[0].content.filter((p: { type: string }) => p.type === 'image_url').length, 3);

  const anthropic = buildVisionRequest('anthropic', 'claude-test', 'KEY-123', request);
  assert.equal(anthropic.headers['x-api-key'], 'KEY-123');
  assert.equal(JSON.parse(anthropic.body).messages[0].content.filter((p: { type: string }) => p.type === 'image').length, 3);
});

test('extractVisionText reads each provider reply shape', () => {
  assert.equal(extractVisionText('gemini', JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }] })), '{"a":1}');
  assert.equal(extractVisionText('openai', JSON.stringify({ choices: [{ message: { content: '{"a":1}' } }] })), '{"a":1}');
  assert.equal(extractVisionText('anthropic', JSON.stringify({ content: [{ type: 'text', text: '{"a":1}' }] })), '{"a":1}');
  assert.throws(() => extractVisionText('openai', JSON.stringify({ choices: [] })), /no text/);
});

test('sendVisionReview retries a rate limit and then succeeds', async () => {
  let calls = 0;
  const transport: VisionTransport = async () => {
    calls += 1;
    if (calls === 1) return { status: 429, text: async () => '{"error":{"message":"slow down"}}' };
    return { status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: '{"criteria":[]}' } }] }) };
  };
  const text = await sendVisionReview('openai', 'gpt-test', 'KEY', request, { transport, wait: async () => {} });
  assert.equal(calls, 2);
  assert.equal(text, '{"criteria":[]}');
});

test('sendVisionReview does not retry a bad key and never shows the key in the error', async () => {
  let calls = 0;
  const transport: VisionTransport = async () => {
    calls += 1;
    return { status: 401, text: async () => 'invalid key KEY-SECRET' };
  };
  await assert.rejects(
    sendVisionReview('anthropic', 'claude-test', 'KEY-SECRET', request, { transport, wait: async () => {} }),
    (error: Error) => !error.message.includes('KEY-SECRET') && /401/.test(error.message),
  );
  assert.equal(calls, 1);
});

test('sendVisionReview refuses to run without a key', async () => {
  await assert.rejects(
    sendVisionReview('gemini', 'gemini-test', '  ', request, { transport: async () => assert.fail('no call should be made') }),
    /No gemini key is set/,
  );
});

test('Kimi and DeepSeek get an OpenAI-style request with the frames as base64 image_url parts, and no response_format or temperature', () => {
  const expected = { moonshot: 'https://api.moonshot.ai/v1/chat/completions', deepseek: 'https://api.deepseek.com/v1/chat/completions' } as const;
  for (const provider of ['moonshot', 'deepseek'] as const) {
    const call = buildVisionRequest(provider, 'some-vision-model', 'KEY-123', request);
    assert.equal(call.url, expected[provider]);
    assert.equal(call.headers.Authorization, 'Bearer KEY-123');
    assert.equal(call.body.includes('KEY-123'), false);
    const body = JSON.parse(call.body);
    assert.equal('response_format' in body, false);
    assert.equal('temperature' in body, false);
    const images = body.messages[0].content.filter((part: { type: string }) => part.type === 'image_url');
    assert.equal(images.length, 3, 'one reference and two frames');
    assert.match(images[0].image_url.url, /^data:image\/png;base64,/);
  }
});

test('a reply from Kimi is read as an OpenAI-style reply, and its errors name Kimi, not OpenAI', async () => {
  const ok: VisionTransport = async () => ({ status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: '{"criteria":[]}' } }] }) });
  assert.equal(await sendVisionReview('moonshot', 'kimi-k3', 'KEY', request, { transport: ok }), '{"criteria":[]}');
  const bad: VisionTransport = async () => ({ status: 401, text: async () => 'invalid key KEY-SECRET' });
  await assert.rejects(
    sendVisionReview('deepseek', 'deepseek-flash', 'KEY-SECRET', request, { transport: bad, wait: async () => {} }),
    (error: Error) => /^deepseek answered 401/.test(error.message) && !error.message.includes('KEY-SECRET'),
  );
});
