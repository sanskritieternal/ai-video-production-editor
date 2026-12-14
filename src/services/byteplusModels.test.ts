// BytePlus ModelArk (APP-711). Fake answers only: no key, no network, nothing billed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BYTEPLUS_BASE_URL, BYTEPLUS_UNVERIFIED, BYTEPLUS_VIDEO_HOST, BYTEPLUS_VIDEO_MODELS, buildByteplusVideoRequest, byteplusStatusUrl, byteplusSubmitUrl,
  readByteplusTask, readByteplusTaskId, runByteplusVideo, type ByteplusFetch,
} from './byteplusModels.ts';

const MODEL = 'dreamina-seedance-2-5-260628';

test('request body for text to video', () => {
  assert.deepEqual(buildByteplusVideoRequest(MODEL, 'a fox', { duration: 5, aspectRatio: '9:16', resolution: '1080p', audio: false, seed: 7 }), {
    model: MODEL, content: [{ type: 'text', text: 'a fox' }], ratio: '9:16', duration: 5, resolution: '1080p', watermark: false, generate_audio: false, seed: 7,
  });
});

test('request body clamps unknown values and adds frames', () => {
  const body = buildByteplusVideoRequest('dreamina-seedance-2-5-flash-261115', 'go', { duration: 100, aspectRatio: '7:3', resolution: '8k', imageUri: 'data:image/png;base64,AA', endImageUri: 'https://x/e.png' });
  assert.equal(body.duration, 30, 'verified range is 4 to 30 seconds');
  assert.equal(body.ratio, 'adaptive', 'with a first frame BytePlus accepts only adaptive');
  assert.equal(body.resolution, '720p');
  assert.equal(body.generate_audio, true);
  assert.deepEqual(body.content, [
    { type: 'text', text: 'go' },
    { type: 'image_url', image_url: { url: 'data:image/png;base64,AA' }, role: 'first_frame' },
    { type: 'image_url', image_url: { url: 'https://x/e.png' }, role: 'last_frame' },
  ]);
  const noStart = buildByteplusVideoRequest(MODEL, 'go', { endImageUri: 'https://x/e.png' });
  assert.equal((noStart.content as unknown[]).length, 1, 'an end frame alone is not sent');
});

test('resolutions, ratios, seed and duration follow the docs (create-video-generation-task-api)', () => {
  assert.equal(buildByteplusVideoRequest(MODEL, 'x', { resolution: '4k' }).resolution, '4k');
  assert.equal(buildByteplusVideoRequest('dreamina-seedance-2-5-flash-261115', 'x', { resolution: '1080p' }).resolution, '720p', 'flash has only 480p and 720p');
  assert.equal(buildByteplusVideoRequest(MODEL, 'x', { duration: 1 }).duration, 4);
  assert.equal(buildByteplusVideoRequest(MODEL, 'x', { aspectRatio: '21:9' }).ratio, '21:9');
  assert.equal(buildByteplusVideoRequest(MODEL, 'x', { aspectRatio: '2:1' }).ratio, '16:9');
  assert.equal(buildByteplusVideoRequest(MODEL, 'x', { seed: 2147483648 }).seed, undefined);
  assert.equal(buildByteplusVideoRequest(MODEL, 'x', { seed: -1 }).seed, -1);
});

test('the result video host is the one in the docs example and is not the key host', () => {
  assert.equal(BYTEPLUS_VIDEO_HOST, 'ark-content-generation-ap-southeast-1.tos-ap-southeast-1.volces.com');
  assert.notEqual(BYTEPLUS_VIDEO_HOST, 'ark.ap-southeast.bytepluses.com');
});

test('addresses', () => {
  assert.equal(byteplusSubmitUrl(), 'https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks');
  assert.equal(byteplusStatusUrl('cgt-1/x'), `${BYTEPLUS_BASE_URL}/contents/generations/tasks/cgt-1%2Fx`);
});

test('readers', () => {
  assert.equal(readByteplusTaskId({ id: 'cgt-1' }), 'cgt-1');
  assert.throws(() => readByteplusTaskId({}), /no task id/);
  assert.deepEqual(readByteplusTask({ status: 'running' }), { state: 'pending', status: 'running' });
  assert.deepEqual(readByteplusTask({ status: 'queued' }), { state: 'pending', status: 'queued' });
  assert.equal(readByteplusTask({ status: 'expired' }).state, 'failed');
  assert.deepEqual(readByteplusTask({ status: 'succeeded', content: { video_url: 'https://v/1.mp4' } }), { state: 'done', videoUrl: 'https://v/1.mp4' });
  assert.equal(readByteplusTask({ status: 'succeeded', content: {} }).state, 'failed');
  assert.deepEqual(readByteplusTask({ status: 'failed', error: { message: 'bad prompt' } }), { state: 'failed', message: 'bad prompt' });
  assert.equal(readByteplusTask(null).state, 'pending');
});

const reply = (status: number, body: unknown) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });

test('the runner submits, polls and returns the video address (fake answers)', async () => {
  const calls: Array<{ url: string; method: string; auth?: string }> = [];
  const answers = [reply(200, { id: 'cgt-9' }), reply(200, { status: 'queued' }), reply(200, { status: 'running' }), reply(200, { status: 'succeeded', content: { video_url: 'https://v/9.mp4' } })];
  const fetchImpl: ByteplusFetch = async (url, init) => { calls.push({ url, method: init.method, auth: init.headers.Authorization }); return answers.shift()!; };
  const url = await runByteplusVideo({ apiKey: ' key-1 ', model: MODEL, prompt: 'x', fetchImpl, sleep: async () => {} });
  assert.equal(url, 'https://v/9.mp4');
  assert.deepEqual(calls.map((call) => call.method), ['POST', 'GET', 'GET', 'GET']);
  assert.equal(calls[0].url, byteplusSubmitUrl());
  assert.equal(calls[1].url, byteplusStatusUrl('cgt-9'));
  assert.ok(calls.every((call) => call.auth === 'Bearer key-1'));
});

test('the runner reports a rejected submit, a failed task, a timeout and a missing key', async () => {
  await assert.rejects(runByteplusVideo({ apiKey: 'k', model: MODEL, prompt: 'x', sleep: async () => {}, fetchImpl: async () => reply(401, { error: { message: 'bad key' } }) }), /401.*bad key/);
  const failing = [reply(200, { id: 'a' }), reply(200, { status: 'failed', error: { message: 'blocked' } })];
  await assert.rejects(runByteplusVideo({ apiKey: 'k', model: MODEL, prompt: 'x', sleep: async () => {}, fetchImpl: async () => failing.shift()! }), /blocked/);
  const slow = [reply(200, { id: 'a' })];
  await assert.rejects(runByteplusVideo({ apiKey: 'k', model: MODEL, prompt: 'x', maxPolls: 2, sleep: async () => {}, fetchImpl: async () => slow.shift() || reply(200, { status: 'running' }) }), /did not finish/);
  let called = false;
  await assert.rejects(runByteplusVideo({ apiKey: '  ', model: MODEL, prompt: 'x', fetchImpl: async () => { called = true; return reply(200, {}); } }), /key is missing/);
  assert.equal(called, false);
});

test('the unverified list is kept and no model claims a price', () => {
  assert.ok(BYTEPLUS_UNVERIFIED.length >= 4);
  assert.ok(BYTEPLUS_UNVERIFIED.some((line) => /price/.test(line)) && BYTEPLUS_UNVERIFIED.some((line) => /Seedream/.test(line)));
  for (const spec of Object.values(BYTEPLUS_VIDEO_MODELS)) assert.equal(spec.usdPerSecond, null);
});
