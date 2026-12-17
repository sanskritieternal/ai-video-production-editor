import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  GEMINI_BASE_URL_ENV,
  GEMINI_BASE_URL_STORAGE_KEY,
  GEMINI_DEFAULT_BASE_URL,
  geminiApiUrl,
  geminiClientOptions,
  getGeminiBaseUrlOverride,
  parseGeminiBaseUrlOverride,
} from './geminiBaseUrl.ts';
import { buildTextRequest } from './referenceRankingProviders.ts';

const globals = globalThis as unknown as { localStorage?: unknown };

afterEach(() => {
  delete process.env[GEMINI_BASE_URL_ENV];
  delete globals.localStorage;
});

describe('Gemini base address', () => {
  it('is Google and adds no client options when nothing is set', () => {
    assert.equal(getGeminiBaseUrlOverride(), null);
    assert.deepEqual(geminiClientOptions(), {});
    assert.equal(geminiApiUrl('/v1beta/models?pageSize=1'), 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1');
    assert.equal(GEMINI_DEFAULT_BASE_URL, 'https://generativelanguage.googleapis.com');
    assert.equal(buildTextRequest('gemini', 'gemini-x', 'k', 'hi').url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-x:generateContent');
  });

  it('follows the environment variable when it is a loopback address', () => {
    process.env[GEMINI_BASE_URL_ENV] = 'http://127.0.0.1:38999/';
    assert.equal(getGeminiBaseUrlOverride(), 'http://127.0.0.1:38999');
    assert.deepEqual(geminiClientOptions(), { httpOptions: { baseUrl: 'http://127.0.0.1:38999' } });
    assert.equal(geminiApiUrl('/v1beta/models'), 'http://127.0.0.1:38999/v1beta/models');
    assert.equal(buildTextRequest('gemini', 'gemini-x', 'k', 'hi').url, 'http://127.0.0.1:38999/v1beta/models/gemini-x:generateContent');
  });

  it('follows the page storage key when no variable is set', () => {
    const store = new Map<string, string>([[GEMINI_BASE_URL_STORAGE_KEY, 'http://localhost:4000']]);
    globals.localStorage = { getItem: (key: string) => store.get(key) ?? null };
    assert.equal(getGeminiBaseUrlOverride(), 'http://localhost:4000');
  });

  it('ignores any address that is not a plain loopback origin with a port', () => {
    for (const bad of ['', '  ', 'https://127.0.0.1:1', 'http://example.com:80', 'http://127.0.0.1', 'http://127.0.0.1:5/v1beta', 'http://user:pw@127.0.0.1:5', 'http://127.0.0.1.evil.com:5', 'http://127.0.0.1:5?x=1', 'nonsense']) {
      assert.equal(parseGeminiBaseUrlOverride(bad), null, bad);
    }
    process.env[GEMINI_BASE_URL_ENV] = 'https://evil.example.com';
    assert.equal(getGeminiBaseUrlOverride(), null);
    assert.deepEqual(geminiClientOptions(), {});
  });
});
