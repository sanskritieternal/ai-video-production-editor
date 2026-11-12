import assert from 'node:assert/strict';
import test from 'node:test';
import { assertProviderOutputReady } from './providerOutputPreflight.ts';

test('billable provider output is blocked before submission when unconfigured', () => {
  assert.throws(() => assertProviderOutputReady('elevenlabs', false, false), /ElevenLabs API Key is missing/);
  assert.throws(() => assertProviderOutputReady('fal', false, false), /FAL API key is missing/);
  assert.throws(() => assertProviderOutputReady('worldlabs', false, false), /World Labs API key not set/);
});

test('local credentials and explicit managed proxies are accepted without fallback', () => {
  assert.doesNotThrow(() => assertProviderOutputReady('fal', true, false));
  assert.doesNotThrow(() => assertProviderOutputReady('fal', false, true));
});
