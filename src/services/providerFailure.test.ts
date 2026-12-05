import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyFailure, raceAbort, retryDelayMs, withProviderRetry } from './providerFailure.ts';

test('failures from different providers are read into the same kinds', () => {
  const cases: Array<[unknown, string, boolean]> = [
    [new Error('fal request failed: 401 Unauthorized'), 'auth', false],
    [{ status: 403, message: 'Forbidden' }, 'auth', false],
    [new Error('Incorrect API key provided'), 'auth', false],
    [new Error('Replicate: 402 Payment Required: insufficient credit'), 'quota-exhausted', false],
    [new Error('You exceeded your current quota, please check your plan and billing details'), 'quota-exhausted', false],
    [new Error('HTTP 429 Too Many Requests'), 'rate-limited', true],
    [{ status: 429, message: 'Rate limit reached' }, 'rate-limited', true],
    [new Error('Request blocked by the content policy'), 'content-policy', false],
    [{ status: 422, message: 'Unprocessable: image too small' }, 'bad-request', false],
    [new Error('Invalid parameter: duration'), 'bad-request', false],
    [new Error('Request timed out after 120 s'), 'timeout', true],
    [{ status: 504 }, 'timeout', true],
    [new Error('fetch failed ECONNREFUSED 127.0.0.1:8188'), 'network', true],
    [new Error('The model is overloaded, try again'), 'server', true],
    [{ statusCode: 503, message: 'Service Unavailable' }, 'server', true],
    [Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }), 'cancelled', false],
    [new Error('Something odd happened'), 'unknown', false],
  ];
  for (const [input, kind, retryable] of cases) {
    const failure = classifyFailure(input);
    assert.equal(failure.kind, kind, `${JSON.stringify(input instanceof Error ? input.message : input)} -> ${failure.kind}`);
    assert.equal(failure.retryable, retryable, `${kind} retryable`);
    assert.ok(failure.summary.length > 0 && failure.nextStep.length > 0);
  }
});

test('a rate limit that names its wait is waited for exactly, capped at 90 seconds', () => {
  const named = classifyFailure(new Error('429 rate limit. Please retry in 21.9s'));
  assert.equal(named.kind, 'rate-limited');
  assert.equal(named.retryAfterMs, 21900);
  assert.equal(retryDelayMs(named, 1), 21900);
  const long = classifyFailure(new Error('429 Too Many Requests, retry in 10m'));
  assert.ok((long.retryAfterMs ?? 0) <= 90_000);
  const plain = classifyFailure(new Error('503 busy'));
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => retryDelayMs(plain, n)), [2000, 4000, 8000, 16000, 30000, 30000]);
});

test('withProviderRetry tries again only for failures that may pass, and never more than maxAttempts', async () => {
  const waits: number[] = [];
  const sleep = async (ms: number) => { waits.push(ms); };
  let calls = 0;
  const value = await withProviderRetry(async () => { calls += 1; if (calls < 3) throw new Error('503 busy'); return 'ok'; }, { maxAttempts: 4, sleep });
  assert.equal(value, 'ok');
  assert.equal(calls, 3);
  assert.deepEqual(waits, [2000, 4000]);

  calls = 0;
  await assert.rejects(withProviderRetry(async () => { calls += 1; throw new Error('401 Unauthorized'); }, { maxAttempts: 5, sleep }), /401/);
  assert.equal(calls, 1, 'a refused key is not retried');

  calls = 0;
  await assert.rejects(withProviderRetry(async () => { calls += 1; throw new Error('503 busy'); }, { maxAttempts: 2, sleep }), /503/);
  assert.equal(calls, 2);

  calls = 0;
  await assert.rejects(withProviderRetry(async () => { calls += 1; throw new Error('503 busy'); }, { sleep }), /503/);
  assert.equal(calls, 1, 'the default is a single try: a retry can be billed again');
});

test('a stop ends the wait for a call that cannot be called back, and ends a retry wait', async () => {
  const controller = new AbortController();
  const never = new Promise<string>(() => {});
  const racing = raceAbort(never, controller.signal);
  controller.abort();
  await assert.rejects(racing, (error: Error) => error.name === 'AbortError' && /may still finish/.test(error.message));
  await assert.rejects(raceAbort(Promise.resolve('x'), controller.signal), /Stopped/);
  assert.equal(await raceAbort(Promise.resolve('fine')), 'fine');

  const second = new AbortController();
  let retried = 0;
  const run = withProviderRetry(async () => { throw new Error('503 busy'); }, {
    maxAttempts: 3,
    signal: second.signal,
    onRetry: () => { retried += 1; },
    sleep: (_ms, signal) => new Promise((_resolve, reject) => { signal?.addEventListener('abort', () => reject(Object.assign(new Error('Stopped by you.'), { name: 'AbortError' }))); }),
  });
  await new Promise((resolve) => setTimeout(resolve, 5));
  second.abort();
  await assert.rejects(run, /Stopped/);
  assert.equal(retried, 1);
});
