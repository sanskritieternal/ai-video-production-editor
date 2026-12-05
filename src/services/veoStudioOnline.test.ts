import assert from 'node:assert/strict';
import test from 'node:test';
import { buildEndpointRecords, listEndpointChoices, type CustomEndpoint } from './customEndpoints.ts';
import { mappingFor, runEndpointMedia, endpointVideoShape, type EndpointHttp } from './endpointRunner.ts';
import { mappingProblem, OPENAI_MAPPINGS, type EndpointMedia } from './endpointMapping.ts';
import { isVeoStudioOnline, veoStudioInput, veoStudioMapping } from './veoStudioOnline.ts';

// What Fetch models saved for every type on the owner's machine.
const ALL = ['omni-10', 'veo-3.1-lite', 'nano-banana-pro', 'nano-banana-2.1', 'nano-banana-lite'].map((id) => ({ id, label: id }));
const saved = (media: EndpointMedia, extra: Partial<CustomEndpoint> = {}): CustomEndpoint => ({
  id: `ep-veo-${media}`, label: `veo ${media}`, baseUrl: 'https://api.veostudio.net/v1', models: ALL, ...(media === 'text' ? {} : { media }), ...extra,
});
const storageWith = (endpoints: CustomEndpoint[]) => ({ getItem: () => JSON.stringify(endpoints), setItem: () => {}, removeItem: () => {} });

test('only an OpenAI-compatible endpoint on the VEO Studio address is treated as VEO Studio', () => {
  assert.ok(isVeoStudioOnline(saved('image')));
  assert.ok(!isVeoStudioOnline({ baseUrl: 'https://api.example.com/v1' }));
  assert.ok(!isVeoStudioOnline({ baseUrl: 'https://api.veostudio.net.example.com/v1' }));
  assert.ok(!isVeoStudioOnline(saved('image', { format: 'json' })));
  assert.equal(mappingFor(saved('image', { baseUrl: 'https://api.example.com/v1' })), OPENAI_MAPPINGS.image);
});

test('each saved endpoint offers only the models of its kind, and text offers none', () => {
  const storage = storageWith(['text', 'image', 'video', 'audio'].map((media) => saved(media as EndpointMedia)));
  const ids = (media: EndpointMedia) => listEndpointChoices(media, storage).map((choice) => choice.modelId);
  assert.deepEqual(ids('text'), []);
  assert.deepEqual(ids('image'), ['nano-banana-pro', 'nano-banana-2.1', 'nano-banana-lite']);
  assert.deepEqual(ids('video'), ['veo-3.1-lite', 'omni-10']);
  assert.deepEqual(ids('audio'), ['voiceover']);
  assert.deepEqual(buildEndpointRecords(saved('text')), []);
});

test('the mappings are valid and lengths follow the model', () => {
  for (const media of ['image', 'video', 'audio'] as const) assert.equal(mappingProblem(veoStudioMapping(media), media), null);
  assert.deepEqual(endpointVideoShape(saved('video'), 'omni-10').durations, [10]);
  assert.deepEqual(endpointVideoShape(saved('video'), 'veo-3.1-lite').durations, [4, 6, 8]);
  assert.deepEqual(endpointVideoShape(saved('video'), 'veo-3.1-lite').aspectRatios, ['16:9', '9:16']);
});

test('a request is fitted to what the API accepts', () => {
  const video = veoStudioInput({}, 'video', { prompt: 'x', model: 'nano-banana-pro', aspectRatio: '1:1', durationSeconds: 5 });
  assert.deepEqual([video.model, video.aspectRatio, video.durationSeconds], ['veo-3.1-lite', '16:9', 4]);
  assert.equal(veoStudioInput({}, 'video', { prompt: 'x', model: 'omni-10', aspectRatio: '9:16', durationSeconds: 4 }).durationSeconds, 10);
  assert.equal(veoStudioInput({}, 'image', { prompt: 'x', model: 'nano-banana-lite', aspectRatio: '21:9' }).aspectRatio, '16:9');
  const text = 'A line that is long enough to be read aloud.';
  assert.equal(veoStudioInput({}, 'audio', { prompt: text, model: 'voiceover', voice: 'en-US-AriaNeural' }).voice, 'en-us-andrew');
  assert.equal(veoStudioInput({}, 'audio', { prompt: text, model: 'voiceover', voice: 'en-gb-sonia' }).voice, 'en-gb-sonia');
  assert.equal(veoStudioInput({ voice: 'Kore' }, 'audio', { prompt: text, model: 'voiceover', voice: 'alloy' }).voice, 'Kore');
  assert.throws(() => veoStudioInput({}, 'audio', { prompt: 'Too short.', model: 'voiceover' }), /20 characters/);
});

const reply = (value: unknown, status = 200) => ({ ok: status < 400, status, text: JSON.stringify(value), contentType: 'application/json' });

test('an endpoint saved as OpenAI-compatible sends VEO Studio requests and follows the job', async () => {
  for (const wrapped of [true, false]) {
    const calls: Array<{ url: string; method: string; body: unknown }> = [];
    const item = { id: 'job-1', status: 'queued', error: null, download_url: null };
    const http: EndpointHttp = async (url, init = {}) => {
      calls.push({ url, method: init.method || 'GET', body: init.body });
      if (init.method === 'POST') return reply(wrapped ? { success: true, image: item } : { success: true, ...item });
      if (url.endsWith('/images/job-1')) return reply({ success: true, image: { ...item, status: 'completed', download_url: 'https://files.example.com/a.png?sig=1' } });
      return { ok: true, status: 200, text: '', base64: 'iVBORw0KGgoAAAA', contentType: 'image/png' };
    };
    const result = await runEndpointMedia(saved('image'), { prompt: 'A calm river', model: 'nano-banana-pro', aspectRatio: '16:9' }, { http, apiKey: 'k', sleep: async () => {} });
    assert.equal(result.mimeType, 'image/png');
    assert.equal(calls[0].url, 'https://api.veostudio.net/v1/images');
    assert.deepEqual(calls[0].body, { prompt: 'A calm river', model: 'nano-banana-pro', aspect_ratio: '16:9' });
  }
});

test('a failed job, a refused request and a blocked download say why', async () => {
  const run = (http: EndpointHttp) => runEndpointMedia(saved('video'), { prompt: 'A calm river', model: 'veo-3.1-lite' }, { http, apiKey: 'secret-key', sleep: async () => {} });
  await assert.rejects(run(async () => reply({ success: true, video: { id: 'j', status: 'failed', error: 'The safety filter refused it.' } })), /safety filter/);
  await assert.rejects(run(async () => reply({ success: false, error: 'Daily limit reached', errorCode: 'DAILY_LIMIT_REACHED' }, 429)), /HTTP 429: Daily limit reached/);
  await assert.rejects(run(async (_url, init = {}) => (init.method === 'POST'
    ? reply({ success: true, video: { id: 'j', status: 'completed', download_url: 'https://store.example.com/v.mp4?sig=abc' } })
    : { ok: false, status: 502, text: 'Remote host is not allowed by the desktop request bridge.' })), (error: Error) => /store\.example\.com returned HTTP 502/.test(error.message) && !error.message.includes('sig=abc'));
});
