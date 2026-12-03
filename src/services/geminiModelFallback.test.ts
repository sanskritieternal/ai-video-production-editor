import test from 'node:test';
import assert from 'node:assert/strict';

import { isModelNotFoundError, pickFallbackModel, withModelFallback } from './geminiModelFallback.ts';

test('recognises the API "model not found" error', () => {
  assert.equal(isModelNotFoundError(new Error('{"error":{"code":404,"message":"models/gemini-3.1-flash-preview is not found for API version v1beta, or is not supported for generateContent."}}')), true);
  assert.equal(isModelNotFoundError(new Error('429 RESOURCE_EXHAUSTED')), false);
});

test('picks the next listed model of the same family', () => {
  const available = new Set(['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.5-flash-image']);
  assert.equal(pickFallbackModel('gemini-3.1-flash-preview', available), 'gemini-2.5-flash');
  assert.equal(pickFallbackModel('gemini-3.1-pro-preview', available), 'gemini-2.5-pro');
  assert.equal(pickFallbackModel('gemini-3.1-flash-image-preview', available), 'gemini-2.5-flash-image');
});

test('falls back to the chain when the list is unknown, and never to the same model', () => {
  assert.equal(pickFallbackModel('gemini-3.1-flash-preview', null), 'gemini-3-flash-preview');
  assert.equal(pickFallbackModel('unknown-model', null), null);
  assert.equal(pickFallbackModel('gemini-3.1-flash-preview', new Set(['gemini-3.1-flash-preview'])), null);
});

test('a 402 from Google names the key that was used (its last four characters) and keeps the original text', async () => {
  const key = 'AQ.secret-key-0123456789-L8w';
  const fake = { apiKey: key, models: { generateContent: async () => { throw new Error('{"error":{"code":402,"message":"Your prepayment credits are depleted."}}'); } } };
  const client = withModelFallback(fake as never) as unknown as { models: { generateContent: (p: { model: string }) => Promise<unknown> } };
  await assert.rejects(() => client.models.generateContent({ model: 'gemini-3-pro-image-preview' }), (error: Error) => {
    assert.match(error.message, /prepayment credits are depleted/);
    assert.match(error.message, /Google Gemini key ending …-L8w was used/);
    assert.equal(error.message.includes(key), false);
    return true;
  });
});

test('an error that is not about the key is passed on unchanged', async () => {
  const fake = { apiKey: 'AQ.abcdefgh-1234', models: { generateContent: async () => { throw new Error('503 overloaded'); } } };
  const client = withModelFallback(fake as never) as unknown as { models: { generateContent: (p: { model: string }) => Promise<unknown> } };
  await assert.rejects(() => client.models.generateContent({ model: 'gemini-3-pro-image-preview' }), (error: Error) => error.message === '503 overloaded');
});
