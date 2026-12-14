import test from 'node:test';
import assert from 'node:assert/strict';
import { readableProviderError, READABLE_ERROR_MAX } from './providerErrorText.ts';

test('a JSON error body becomes its message, with the code and status as detail', () => {
  const out = readableProviderError('{"error":{"code":400,"message":"stand-in: simulated provider error","status":"INVALID_ARGUMENT"}}');
  assert.equal(out.message, 'stand-in: simulated provider error');
  assert.equal(out.detail, 'HTTP 400 · INVALID_ARGUMENT');
});

test('words before the JSON are kept as detail and an Error object is read', () => {
  const out = readableProviderError(new Error('Gemini API error: {"error":{"code":429,"message":"Quota exceeded for this project.","status":"RESOURCE_EXHAUSTED"}}'));
  assert.equal(out.message, 'Quota exceeded for this project.');
  assert.equal(out.detail, 'Gemini API error · HTTP 429 · RESOURCE_EXHAUSTED');
});

test('a body wrapped inside another message is unwrapped', () => {
  const inner = JSON.stringify({ error: { code: 503, message: 'The model is overloaded.', status: 'UNAVAILABLE' } });
  const out = readableProviderError(JSON.stringify({ error: { code: 500, message: inner } }));
  assert.equal(out.message, 'The model is overloaded.');
  assert.match(out.detail, /503/);
});

test('plain text is kept, flattened and shortened', () => {
  assert.deepEqual(readableProviderError('  Not   enough\ncredits '), { message: 'Not enough credits', detail: '' });
  const long = readableProviderError('x'.repeat(500));
  assert.equal(long.message.length, READABLE_ERROR_MAX);
  assert.ok(long.message.endsWith('…'));
});

test('a long JSON message is shortened and broken JSON falls back to the text', () => {
  const out = readableProviderError(JSON.stringify({ error: { message: 'y'.repeat(400) } }));
  assert.equal(out.message.length, READABLE_ERROR_MAX);
  assert.equal(readableProviderError('oops {not json').message, 'oops {not json');
  assert.deepEqual(readableProviderError(''), { message: '', detail: '' });
  assert.deepEqual(readableProviderError(null), { message: '', detail: '' });
});
