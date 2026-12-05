import test from 'node:test';
import assert from 'node:assert/strict';
import { findInlinedSecrets } from './check-release-env.mjs';

test('a key in the environment or an env file is named; public values, empty values and placeholders are not', () => {
  assert.deepEqual(findInlinedSecrets({ VITE_GEMINI_API_KEY: 'abc', VITE_SUPABASE_ANON_KEY: 'public', VITE_GEMINI_MODEL: 'x', API_KEY: 'node only' }), ['VITE_GEMINI_API_KEY']);
  assert.deepEqual(findInlinedSecrets({}, ['# note\nVITE_HOCUSPOCUS_TOKEN="t"\nVITE_BRAVE_SEARCH_API_KEY=\nVITE_X_SECRET=<your-secret>\n']), ['VITE_HOCUSPOCUS_TOKEN']);
});
