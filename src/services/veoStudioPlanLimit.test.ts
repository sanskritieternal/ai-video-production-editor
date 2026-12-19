import test from 'node:test';
import assert from 'node:assert/strict';
import { accountRequest, fetchPlanLimit, parsePlanLimit, pickPlanEndpoint } from './veoStudioPlanLimit.ts';
import type { CustomEndpoint } from './customEndpoints.ts';

const reply = (status: number, body: unknown) => (async () => ({ ok: status >= 200 && status < 300, status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) })) as unknown as typeof fetch;

test('the real answer of GET /account (an API Unlimited plan, 2026-12-19) gives 4 from concurrency.max', () => {
  const real = {
    success: true, plan: { name: 'API Unlimited', expires_at: '2027-01-05T12:47:06.000Z', days_left: 18 }, concurrency: { active: 0, max: 4 },
    videos: { video_limit: null, videos_used: 545, image_limit: null, images_used: 794 }, api: { daily_limit: null, used_today: 9, monthly_limit: null, used_month: 1309 },
    voiceovers: { allowed: true, daily_limit: null, used_today: 0, max_concurrent: 2, rate_limit: { requests: 30, window_seconds: 600 } },
  };
  assert.equal(parsePlanLimit(real), 4, 'the voiceover limit of 2 is not the video limit');
  assert.equal(parsePlanLimit({ ...real, concurrency: { active: 1, max: 8 } }), 8);
});

test('the plan limit is read from in_progress.max, as the VEO Studio connector names it', () => {
  assert.equal(parsePlanLimit({ plan: { name: 'API Unlimited' }, in_progress: { active: 0, max: 4 } }), 4);
  assert.equal(parsePlanLimit({ in_progress: { active: 2, max: 8 } }), 8);
  assert.equal(parsePlanLimit({ account: { in_progress: { max: 12 } } }), 12);
});

test('fallback names are used when in_progress.max is missing, and a number out of range is kept in range', () => {
  assert.equal(parsePlanLimit({ max_concurrent: 16 }), 16);
  assert.equal(parsePlanLimit({ in_progress: { limit: 6 } }), 6);
  assert.equal(parsePlanLimit({ in_progress: { max: 500 } }), 32, 'kept at the largest the box takes');
});

test('an answer without a usable number gives nothing', () => {
  for (const json of [null, {}, { in_progress: {} }, { in_progress: { max: 0 } }, { in_progress: { max: 'many' } }, 'text']) {
    assert.equal(parsePlanLimit(json), null, JSON.stringify(json));
  }
});

test('the request is GET {base}/account with the key as a bearer token, and a slash at the end of the address is ignored', () => {
  assert.deepEqual(accountRequest('https://api.veostudio.net/v1', 'k1'), { url: 'https://api.veostudio.net/v1/account', headers: { Authorization: 'Bearer k1' } });
  assert.equal(accountRequest('https://api.veostudio.net/v1/', 'k1').url, 'https://api.veostudio.net/v1/account');
});

test('a good answer gives the limit and the plan name; the key is sent only as the bearer header', async () => {
  let seen: { url?: string; headers?: Record<string, string> } = {};
  const fetchFn = (async (url: string, init: { headers: Record<string, string> }) => { seen = { url, headers: init.headers }; return { ok: true, status: 200, text: async () => JSON.stringify({ plan: { name: 'API Unlimited' }, in_progress: { active: 0, max: 4 } }) }; }) as unknown as typeof fetch;
  const result = await fetchPlanLimit({ baseUrl: 'https://api.veostudio.net/v1', apiKey: 'secret' }, fetchFn);
  assert.deepEqual(result, { ok: true, limit: 4, plan: 'API Unlimited' });
  assert.equal(seen.url, 'https://api.veostudio.net/v1/account');
  assert.equal(seen.headers?.Authorization, 'Bearer secret');
});

test('problems are said in plain words: no key, a refused key, an answer that is not JSON, no number', async () => {
  assert.deepEqual(await fetchPlanLimit({ baseUrl: 'https://api.veostudio.net/v1', apiKey: '' }, reply(200, {})), { ok: false, error: 'No key is saved for this endpoint. Add it in Settings, AI providers.' });
  const refused = await fetchPlanLimit({ baseUrl: 'https://api.veostudio.net/v1', apiKey: 'bad' }, reply(401, { error: { message: 'Invalid API key' } }));
  assert.deepEqual(refused, { ok: false, error: 'HTTP 401: Invalid API key' });
  const notJson = await fetchPlanLimit({ baseUrl: 'https://api.veostudio.net/v1', apiKey: 'k' }, reply(200, '<html>'));
  assert.equal(notJson.ok, false);
  const noNumber = await fetchPlanLimit({ baseUrl: 'https://api.veostudio.net/v1', apiKey: 'k' }, reply(200, { plan: { name: 'x' } }));
  assert.deepEqual(noNumber, { ok: false, error: 'The account answer has no number for how many may run at the same time.' });
});

test('a network error is returned, not thrown', async () => {
  const boom = (async () => { throw new Error('connect ECONNREFUSED'); }) as unknown as typeof fetch;
  assert.deepEqual(await fetchPlanLimit({ baseUrl: 'https://api.veostudio.net/v1', apiKey: 'k' }, boom), { ok: false, error: 'connect ECONNREFUSED' });
});

test('the endpoint to ask is one on the VEO Studio host that has a key, videos first', () => {
  const endpoint = (id: string, media: CustomEndpoint['media'], baseUrl: string): CustomEndpoint => ({ id, label: id, baseUrl, models: [], media, format: 'openai' });
  const list = [
    endpoint('ep-other', 'video', 'https://api.example.com/v1'),
    endpoint('ep-veo-images', 'image', 'https://api.veostudio.net/v1'),
    endpoint('ep-veo-video', 'video', 'https://api.veostudio.net/v1'),
  ];
  assert.equal(pickPlanEndpoint(list, () => true)?.id, 'ep-veo-video');
  assert.equal(pickPlanEndpoint(list, (id) => id === 'ep-veo-images')?.id, 'ep-veo-images', 'a picture endpoint with a key is enough');
  assert.equal(pickPlanEndpoint(list, () => false), null, 'no key, nothing to ask');
  assert.equal(pickPlanEndpoint([endpoint('ep-other', 'video', 'https://api.example.com/v1')], () => true), null, 'only the VEO Studio host has this account call');
});
