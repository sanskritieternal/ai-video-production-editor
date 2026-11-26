import assert from 'node:assert/strict';
import test from 'node:test';
import { asQuotaErrorIfExhausted, classifyQuotaError, GeminiQuotaError, isGeminiQuotaError, MAX_QUOTA_WAIT_MS, parseRetryAfterMs, runWithRetry } from './geminiRetry.ts';

const HARD = '[429] You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://ai.google.dev/gemini-api/docs/rate-limits.';
const PER_MINUTE = 'You exceeded your current quota. * Quota exceeded for metric: generate_content_free_tier_requests, limit: 15, quotaId: GenerateRequestsPerMinutePerProjectPerModel-FreeTier. Please retry in 21.9s.';
const PER_DAY = 'RESOURCE_EXHAUSTED: Quota exceeded for quotaId: GenerateRequestsPerDayPerProjectPerModel-FreeTier, limit: 0. Please retry in 30s.';
const PLAIN = '429 Resource has been exhausted (e.g. check quota).';

test('the wait Gemini names is read from the message', () => {
  assert.equal(parseRetryAfterMs('Please retry in 21.9s.'), 21_900);
  assert.equal(parseRetryAfterMs('{"retryDelay":"37s"}'), 37_000);
  assert.equal(parseRetryAfterMs('retry in 2m'), 120_000);
  assert.equal(parseRetryAfterMs('retry in 250ms'), 250);
  assert.equal(parseRetryAfterMs('nothing here'), undefined);
});

test('a quota that has run out is told apart from a short limit and from other errors', () => {
  assert.equal(classifyQuotaError(HARD).kind, 'exhausted', 'the message from the tracker: exceeded the current quota, check billing');
  assert.equal(classifyQuotaError(PER_DAY).kind, 'exhausted', 'a daily limit will not come back in 30 s, even though a wait is named');
  assert.deepEqual(classifyQuotaError(PER_MINUTE), { kind: 'transient', retryAfterMs: 21_900 });
  assert.deepEqual(classifyQuotaError(PLAIN), { kind: 'transient', retryAfterMs: undefined });
  assert.equal(classifyQuotaError('503 The model is overloaded').kind, 'none');
  assert.equal(classifyQuotaError('400 Bad request').kind, 'none');
  // a per-minute limit that asks for a very long wait is not worth waiting for
  assert.equal(classifyQuotaError(`429 You exceeded your current quota (GenerateRequestsPerMinute). Please retry in ${Math.round(MAX_QUOTA_WAIT_MS / 1000) + 30}s.`).kind, 'exhausted');
});

const harness = () => {
  const sleeps: number[] = [];
  const warnings: string[] = [];
  return { sleeps, warnings, options: { sleep: async (ms: number) => { sleeps.push(ms); }, warn: (m: string) => warnings.push(m), jitter: () => 0 } };
};

test('an exhausted quota stops at once with a plain message: one call, no waiting (APP-109)', async () => {
  const h = harness();
  let calls = 0;
  await assert.rejects(runWithRetry(async () => { calls += 1; throw new Error(HARD); }, h.options), (error: unknown) => {
    assert.ok(isGeminiQuotaError(error));
    assert.ok(error instanceof GeminiQuotaError);
    assert.match((error as Error).message, /has run out of quota/);
    assert.match((error as Error).message, /plan and billing/);
    assert.ok((error as Error).message.length < 400);
    return true;
  });
  assert.equal(calls, 1);
  assert.deepEqual(h.sleeps, [], 'the old helper waited 2, 4, 8 and 16 seconds and tried five times');
});

test('a per-minute limit waits as long as Gemini says and then succeeds', async () => {
  const h = harness();
  let calls = 0;
  const result = await runWithRetry(async () => { calls += 1; if (calls === 1) throw new Error(PER_MINUTE); return 'ok'; }, h.options);
  assert.equal(result, 'ok');
  assert.equal(calls, 2);
  assert.deepEqual(h.sleeps, [21_900]);
});

test('a plain 429 keeps the old backoff and gives up after the retries, with the last error', async () => {
  const h = harness();
  let calls = 0;
  await assert.rejects(runWithRetry(async () => { calls += 1; throw new Error(PLAIN); }, h.options), /Resource has been exhausted/);
  assert.equal(calls, 5);
  assert.deepEqual(h.sleeps, [2000, 4000, 8000, 16000]);
});

test('the other errors behave as before: overloaded and unknown errors retry, 400 and 404 and permission errors do not', async () => {
  const overloaded = harness();
  let calls = 0;
  assert.equal(await runWithRetry(async () => { calls += 1; if (calls < 3) throw new Error('model overloaded'); return 'done'; }, overloaded.options), 'done');
  assert.deepEqual(overloaded.sleeps, [2000, 4000]);

  for (const message of ['400 bad request', '404 model not found', '403 forbidden', 'PERMISSION_DENIED']) {
    const h = harness();
    let n = 0;
    await assert.rejects(runWithRetry(async () => { n += 1; throw new Error(message); }, h.options), new RegExp(message.split(' ')[0]));
    assert.equal(n, 1, `${message} is not retried`);
    assert.deepEqual(h.sleeps, []);
  }
  const permanent = harness();
  let m = 0;
  await assert.rejects(runWithRetry(async () => { m += 1; throw new Error('pipeline not set up'); }, { ...permanent.options, isPermanent: () => true }), /pipeline/);
  assert.equal(m, 1);
});

test('a raw quota error from a call that has no retry becomes the plain message; other errors are left alone', () => {
  const converted = asQuotaErrorIfExhausted(new Error(HARD));
  assert.ok(isGeminiQuotaError(converted));
  const other = new Error('503 overloaded');
  assert.equal(asQuotaErrorIfExhausted(other), other);
  const already = new GeminiQuotaError(HARD);
  assert.equal(asQuotaErrorIfExhausted(already), already);
  assert.equal(asQuotaErrorIfExhausted('not an error object'), 'not an error object');
});
