import test from 'node:test';
import assert from 'node:assert/strict';

import { providerKeyHint, statusOfError, withProviderKeyHint } from './providerKeyHint.ts';

const KEY = 'AQ.secret-key-0123456789-L8w';

test('401, 402 and 403 get a hint naming the provider and the last four characters', () => {
  for (const status of [401, 402, 403]) {
    const hint = providerKeyHint('Google Gemini', KEY, status);
    assert.match(hint, /Google Gemini key ending …-L8w was used/);
    assert.match(hint, /Test key/);
  }
});

test('other statuses, and no status, get no hint', () => {
  for (const status of [200, 400, 404, 429, 500, null, undefined]) assert.equal(providerKeyHint('Replicate', KEY, status as number), '');
});

test('the key itself never appears in the hint', () => {
  assert.equal(providerKeyHint('xAI', KEY, 401).includes(KEY), false);
  assert.equal(providerKeyHint('xAI', KEY, 401).includes('secret'), false);
});

test('a missing key still gives a hint, without a tail', () => {
  assert.match(providerKeyHint('fal.ai', '', 401), /The fal\.ai key was used/);
  assert.match(providerKeyHint('fal.ai', undefined, 402), /The fal\.ai key was used/);
});

test('statusOfError reads the status field, the JSON code in a Google message, and the invalid-key wording', () => {
  assert.equal(statusOfError(Object.assign(new Error('x'), { status: 402 })), 402);
  assert.equal(statusOfError(new Error('{"error":{"code":402,"message":"Your prepayment credits are depleted."}}')), 402);
  assert.equal(statusOfError(new Error('{"error":{"code":400,"message":"API key not valid. Please pass a valid API key."}}')), 401);
  assert.equal(statusOfError(new Error('{"error":{"code":400,"message":"Bad request."}}')), 400);
  assert.equal(statusOfError(new Error('API key not valid. Please pass a valid API key.')), 401);
  assert.equal(statusOfError(new Error('something else')), null);
  assert.equal(statusOfError('text'), null);
});

test('withProviderKeyHint adds the hint to a 402 error once, keeps the original text and type', () => {
  class ApiError extends Error { status = 402; }
  const error = new ApiError('{"error":{"code":402,"message":"Your prepayment credits are depleted."}}');
  const out = withProviderKeyHint(error, 'Google Gemini', KEY);
  assert.equal(out, error);
  assert.ok(out instanceof ApiError);
  assert.match(out.message, /prepayment credits are depleted/);
  assert.match(out.message, /key ending …-L8w was used/);
  const again = withProviderKeyHint(out, 'Google Gemini', KEY);
  assert.equal((again.message.match(/key ending/g) || []).length, 1);
});

test('withProviderKeyHint leaves unrelated errors and non-errors alone', () => {
  const plain = new Error('model not found 404');
  assert.equal(withProviderKeyHint(plain, 'Google Gemini', KEY).message, 'model not found 404');
  assert.equal(withProviderKeyHint('text', 'Google Gemini', KEY), 'text');
  assert.equal(withProviderKeyHint(null, 'Google Gemini', KEY), null);
});
