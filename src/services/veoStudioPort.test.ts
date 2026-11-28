// VEO Studio's API Engine answers on port 38108 (v1.6 and later); v1.5.x used 51008. The editor's default connection uses the current port, and the
// first-run check looks on both (APP-152).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createVeoStudioConfig, detectVeoStudioBaseUrl, VEO_STUDIO_DEFAULT_BASE_URL, VEO_STUDIO_OLDER_BASE_URL } from './veoStudioVideo.ts';

const answersOn = (...urls: string[]) => async (url: string) => {
  if (urls.includes(url)) return { ok: false, status: 401, text: '{"error":"unauthorized"}' }; // any HTTP answer counts, even a refusal for a missing key
  throw new Error(`connect ECONNREFUSED ${url}`);
};

test('the default VEO Studio connection uses port 38108, and a base URL you pass still wins', () => {
  assert.equal(VEO_STUDIO_DEFAULT_BASE_URL, 'http://127.0.0.1:38108/v1');
  assert.equal(VEO_STUDIO_OLDER_BASE_URL, 'http://127.0.0.1:51008/v1');
  assert.equal(createVeoStudioConfig().baseUrl, 'http://127.0.0.1:38108/v1');
  assert.equal(createVeoStudioConfig('http://127.0.0.1:51008/v1').baseUrl, 'http://127.0.0.1:51008/v1');
  assert.equal(createVeoStudioConfig().protocol, 'veo-studio');
});

test('VEO Studio is found on the current port, or on the older one, and not when neither answers', async () => {
  assert.equal(await detectVeoStudioBaseUrl(answersOn(VEO_STUDIO_DEFAULT_BASE_URL)), VEO_STUDIO_DEFAULT_BASE_URL);
  assert.equal(await detectVeoStudioBaseUrl(answersOn(VEO_STUDIO_OLDER_BASE_URL)), VEO_STUDIO_OLDER_BASE_URL);
  assert.equal(await detectVeoStudioBaseUrl(answersOn()), null);
});

test('when both ports answer, the current one wins, and the older one is only tried after the current one fails', async () => {
  assert.equal(await detectVeoStudioBaseUrl(answersOn(VEO_STUDIO_DEFAULT_BASE_URL, VEO_STUDIO_OLDER_BASE_URL)), VEO_STUDIO_DEFAULT_BASE_URL);
  const tried: string[] = [];
  const found = await detectVeoStudioBaseUrl(async (url) => { tried.push(url); return answersOn(VEO_STUDIO_DEFAULT_BASE_URL)(url); });
  assert.equal(found, VEO_STUDIO_DEFAULT_BASE_URL);
  assert.deepEqual(tried, [VEO_STUDIO_DEFAULT_BASE_URL], 'the older port is not probed when the current one answers');
  const triedAll: string[] = [];
  await detectVeoStudioBaseUrl(async (url) => { triedAll.push(url); return answersOn()(url); });
  assert.deepEqual(triedAll, [VEO_STUDIO_DEFAULT_BASE_URL, VEO_STUDIO_OLDER_BASE_URL]);
});
