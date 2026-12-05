import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_JOB_AGE_MS, ProviderJobStillRunningError, findPendingJob, forgetJob, listPendingJobs, rememberJob, requestKey } from './providerJobLedger.ts';

const makeStore = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } };
};

test('the same request gives the same key whatever the field order; any change gives another key', () => {
  const a = requestKey('fal', 'wan', { prompt: 'a cat', seconds: 5, nested: { x: 1, y: 2 } });
  const b = requestKey('fal', 'wan', { nested: { y: 2, x: 1 }, seconds: 5, prompt: 'a cat' });
  assert.equal(a, b);
  assert.notEqual(a, requestKey('fal', 'wan', { prompt: 'a cat', seconds: 6, nested: { x: 1, y: 2 } }));
  assert.notEqual(a, requestKey('fal', 'other-model', { prompt: 'a cat', seconds: 5, nested: { x: 1, y: 2 } }));
  assert.notEqual(a, requestKey('replicate', 'wan', { prompt: 'a cat', seconds: 5, nested: { x: 1, y: 2 } }));
});

test('a remembered job is found by its key, survives reading again, and is gone once forgotten', () => {
  const store = makeStore();
  const key = requestKey('fal', 'm', { p: 1 });
  rememberJob({ key, provider: 'fal', model: 'm', requestId: 'req-1', statusUrl: 'https://s' }, store, 1000);
  assert.equal(findPendingJob(key, store, 2000)?.requestId, 'req-1');
  assert.equal(listPendingJobs(store, 2000).length, 1);
  forgetJob(key, store, 2000);
  assert.equal(findPendingJob(key, store, 2000), undefined);
});

test('remembering the same request again replaces the entry instead of listing it twice', () => {
  const store = makeStore();
  rememberJob({ key: 'k', provider: 'fal', model: 'm', requestId: 'old' }, store, 1);
  rememberJob({ key: 'k', provider: 'fal', model: 'm', requestId: 'new' }, store, 2);
  assert.equal(listPendingJobs(store, 3).length, 1);
  assert.equal(findPendingJob('k', store, 3)?.requestId, 'new');
});

test('a job older than the maximum age is not offered for polling', () => {
  const store = makeStore();
  rememberJob({ key: 'k', provider: 'fal', model: 'm', requestId: 'r' }, store, 0);
  assert.ok(findPendingJob('k', store, MAX_JOB_AGE_MS - 1));
  assert.equal(findPendingJob('k', store, MAX_JOB_AGE_MS + 1), undefined);
});

test('damaged or missing storage reads as no jobs and never throws', () => {
  const store = makeStore();
  store.setItem('provider_jobs_v1', '{nope');
  assert.deepEqual(listPendingJobs(store), []);
  assert.equal(findPendingJob('k', null), undefined);
  rememberJob({ key: 'k', provider: 'fal', model: 'm', requestId: 'r' }, null);
  forgetJob('k', null);
});

test('the still-running error carries the ids and says the job was not resubmitted', () => {
  const error = new ProviderJobStillRunningError('fal', 'req-9', 'fal:m:abc');
  assert.equal(error.requestId, 'req-9');
  assert.equal(error.jobKey, 'fal:m:abc');
  assert.match(error.message, /not submitted again/);
  assert.ok(error instanceof Error);
});
