import test from 'node:test';
import assert from 'node:assert/strict';
import { isDeadJobStatus, unfinishedJob } from './providerJobLedger.ts';
import { classifyFailure } from './providerFailure.ts';

test('a job that did not finish in time is never retried by a queue, so it is not paid for twice', () => {
  for (const [provider, id] of [['Replicate', 'k3j4h5'], ['xAI', 'req-504-timeout']]) {
    assert.equal(classifyFailure(unfinishedJob(provider, id)).retryable, false, provider);
  }
});

test('a job the provider no longer knows is forgotten; a passing failure keeps it', () => {
  assert.deepEqual([400, 404, 410, 422, 401, 403, 408, 429, 500, 503].map(isDeadJobStatus), [true, true, true, true, false, false, false, false, false, false]);
});

test('a size in a message is not read as an HTTP status', () => {
  assert.equal(classifyFailure('Image side must be at most 512 pixels.').kind, 'unknown');
  assert.equal(classifyFailure('Prompt is longer than 500 characters').retryable, false);
  for (const text of ['FAL Queue Error (503): down', 'HTTP 503', 'status 503', '503 Service Unavailable', '{"error":{"code":503}}']) assert.equal(classifyFailure(text).kind, 'server', text);
});
