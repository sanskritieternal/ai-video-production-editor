import assert from 'node:assert/strict';
import test from 'node:test';
import { findModelCapability, resolveModelAvailability } from './modelCapabilityRegistry.ts';
import { getModelProvider, getProvidersWithSavedKey } from './modelProviderRegistry.ts';
import { listModels } from './modelPrefs.ts';
import {
  CUSTOM_ENDPOINTS_STORAGE_KEY,
  customEndpointKeyStorage,
  deleteEndpoint,
  listEndpointChoices,
  readEndpoints,
  registerCustomEndpoints,
  resolveTextTarget,
  saveEndpoint,
  type CustomEndpoint,
} from './customEndpoints.ts';
import { defaultJsonMapping, mappingProblem } from './endpointMapping.ts';
import { endpointVideoShape, probeEndpoint, resolveResultUrl, runEndpointMedia, runEndpointText, type EndpointHttp } from './endpointRunner.ts';
import { allBulkRoutes, getBulkRoute, resolveBulkRouteId, routesFor } from './bulkQueueRoutes.ts';

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => { data[key] = value; },
    removeItem: (key: string) => { delete data[key]; },
  };
};

const reply = (text: unknown, extra: Partial<Awaited<ReturnType<EndpointHttp>>> = {}) => ({ ok: true, status: 200, text: typeof text === 'string' ? text : JSON.stringify(text), ...extra });
const PNG = 'iVBORw0KGgoAAAANSUhEUg==';

const scripted = (answers: Array<ReturnType<typeof reply>>) => {
  const calls: Array<{ url: string; method?: string; headers?: Record<string, string>; body?: any }> = [];
  const http: EndpointHttp = async (url, init = {}) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body });
    const next = answers.shift();
    assert.ok(next, `unexpected request to ${url}`);
    return next;
  };
  return { calls, http };
};

const imageEndpoint: CustomEndpoint = { id: 'ep-pictures', label: 'Pictures', baseUrl: 'https://api.example.com/v1', models: [{ id: 'paint-1', label: 'Paint 1' }], media: 'image' };
const videoEndpoint: CustomEndpoint = { id: 'ep-clips', label: 'Clips', baseUrl: 'https://api.example.com/v1', models: [{ id: 'move-1', label: 'Move 1' }], media: 'video' };

test('an endpoint saved before kinds existed is still an OpenAI-compatible text endpoint, unchanged on disk', () => {
  const old = JSON.stringify([{ id: 'ep-old', label: 'Old', baseUrl: 'https://api.example.com/v1', models: [{ id: 'm', label: 'M' }] }]);
  const storage = memoryStorage({ [CUSTOM_ENDPOINTS_STORAGE_KEY]: old, [customEndpointKeyStorage('ep-old')]: 'sk-old' });
  assert.deepEqual(readEndpoints(storage), JSON.parse(old));
  registerCustomEndpoints(storage);
  assert.equal(getModelProvider('ep-old')?.protocol, 'openai-compatible');
  assert.equal(resolveTextTarget('ep-old', storage)?.apiKey, 'sk-old');
  deleteEndpoint('ep-old', storage);
});

test('image, video and voice endpoints join the registry for their own pickers, several per kind', () => {
  const storage = memoryStorage();
  const add = (label: string, media: 'image' | 'video' | 'audio') => {
    const result = saveEndpoint({ label, baseUrl: 'http://127.0.0.1:9000/v1', models: [{ id: 'one', label: 'One' }], media }, storage);
    assert.ok(result.ok);
  };
  add('Painter', 'image');
  add('Painter two', 'image');
  add('Mover', 'video');
  add('Speaker', 'audio');
  assert.deepEqual(listEndpointChoices('image', storage).map((choice) => choice.id), ['ep-painter/one', 'ep-painter-two/one']);
  assert.equal(findModelCapability('ep-painter/one', 'image-workspace')?.media, 'image');
  assert.equal(findModelCapability('ep-mover/one', 'video-workspace')?.media, 'video');
  assert.equal(findModelCapability('ep-speaker/one', 'sound-workspace')?.media, 'voice');
  // A local server needs no key, so its models are ready.
  const ready = getProvidersWithSavedKey((key) => storage.getItem(key));
  assert.equal(resolveModelAvailability(findModelCapability('ep-mover/one', 'settings')!, ready), 'ready');
  // The "custom" video provider in Settings lists added endpoints as well as the saved connection.
  const ids = listModels({ entryPoint: 'settings', media: 'video', provider: 'custom' }).map((item) => item.id);
  assert.ok(ids.includes('custom-video') && ids.includes('ep-mover/one'));
  // None of them is offered as a text model.
  assert.equal(resolveTextTarget('ep-painter', storage), undefined);
  for (const endpoint of readEndpoints(storage)) deleteEndpoint(endpoint.id, storage);
  assert.equal(findModelCapability('ep-painter/one', 'settings'), undefined);
});

test('editing an endpoint keeps its kind and key, and moving it to another server forgets the key', () => {
  const storage = memoryStorage();
  const first = saveEndpoint({ label: 'Painter', baseUrl: 'https://api.example.com/v1', models: [{ id: 'a', label: 'A' }], media: 'image', apiKey: 'sk-one' }, storage);
  assert.ok(first.ok);
  const same = saveEndpoint({ id: 'ep-painter', label: 'Painter', baseUrl: 'https://api.example.com/v2', models: [{ id: 'b', label: 'B' }] }, storage);
  assert.ok(same.ok && same.endpoint.media === 'image' && !same.keyDropped);
  assert.equal(storage.getItem(customEndpointKeyStorage('ep-painter')), 'sk-one');
  const moved = saveEndpoint({ id: 'ep-painter', label: 'Painter', baseUrl: 'https://other.example.com/v1', models: [{ id: 'b', label: 'B' }] }, storage);
  assert.ok(moved.ok && moved.keyDropped);
  assert.equal(storage.getItem(customEndpointKeyStorage('ep-painter')), null);
  deleteEndpoint('ep-painter', storage);
});

test('a custom JSON endpoint is only saved with a usable mapping', () => {
  const storage = memoryStorage();
  const base = { label: 'Own', baseUrl: 'http://127.0.0.1:8000', models: [{ id: 'default', label: 'Own' }], media: 'text' as const, format: 'json' as const };
  const bad = saveEndpoint({ ...base, mapping: { submitPath: 'generate', requestBody: '{oops', textField: 'text' } }, storage);
  assert.ok(!bad.ok);
  assert.equal(mappingProblem({ ...defaultJsonMapping('text'), submitPath: 'https://elsewhere.example.com/x' }, 'text')?.includes('relative'), true);
  assert.ok(mappingProblem({ ...defaultJsonMapping('video'), statusPath: 'jobs/{{jobId}}' }, 'video'));
  const good = saveEndpoint({ ...base, mapping: defaultJsonMapping('text') }, storage);
  assert.ok(good.ok);
  assert.equal(resolveTextTarget('ep-own', storage)?.json?.id, 'ep-own');
  deleteEndpoint('ep-own', storage);
});

test('a custom JSON text endpoint sends the mapped body and reads the named field', async () => {
  const endpoint: CustomEndpoint = {
    id: 'ep-writer', label: 'Writer', baseUrl: 'http://127.0.0.1:8000/api', models: [{ id: 'w', label: 'W' }], format: 'json',
    mapping: { submitPath: 'say', requestBody: '{"q":"{{prompt}}","m":"{{model}}"}', textField: 'out.0.text', authHeader: 'X-API-Key' },
  };
  const { calls, http } = scripted([reply({ out: [{ text: 'Hello' }] })]);
  assert.equal(await runEndpointText(endpoint, { prompt: 'Hi', model: 'w' }, { http, apiKey: 'secret' }), 'Hello');
  assert.equal(calls[0].url, 'http://127.0.0.1:8000/api/say');
  assert.deepEqual(calls[0].body, { q: 'Hi', m: 'w' });
  assert.deepEqual(calls[0].headers, { 'X-API-Key': 'secret' });
});

test('an OpenAI-compatible image request reads base64, and a link on another server is fetched without the key', async () => {
  const direct = scripted([reply({ data: [{ b64_json: PNG }] })]);
  const made = await runEndpointMedia(imageEndpoint, { prompt: 'a cat', model: 'paint-1', aspectRatio: '9:16' }, { http: direct.http, apiKey: 'sk-secret' });
  assert.equal(made.mimeType, 'image/png');
  assert.equal(direct.calls[0].url, 'https://api.example.com/v1/images/generations');
  assert.deepEqual(direct.calls[0].body, { model: 'paint-1', prompt: 'a cat', n: 1, size: '1024x1536' });
  assert.equal(direct.calls[0].headers?.Authorization, 'Bearer sk-secret');

  const linked = scripted([reply({ data: [{ url: 'https://cdn.example.net/cat.png' }] }), reply('', { base64: PNG, contentType: 'image/png' })]);
  await runEndpointMedia(imageEndpoint, { prompt: 'a cat', model: 'paint-1' }, { http: linked.http, apiKey: 'sk-secret' });
  assert.equal(linked.calls[1].url, 'https://cdn.example.net/cat.png');
  assert.deepEqual(linked.calls[1].headers, {});
});

test('result links cannot point an internet endpoint at this computer, or drop to http', () => {
  assert.throws(() => resolveResultUrl('https://api.example.com/v1', 'http://127.0.0.1:8000/x.png'), /this computer/);
  assert.throws(() => resolveResultUrl('https://api.example.com/v1', 'http://cdn.example.net/x.png'), /not https/);
  assert.equal(resolveResultUrl('http://127.0.0.1:8000', 'files/x.png').sameServer, true);
});

test('an OpenAI-compatible video job is polled and downloaded from the same server', async () => {
  const { calls, http } = scripted([
    reply({ id: 'video_1', status: 'queued' }),
    reply({ id: 'video_1', status: 'in_progress' }),
    reply({ id: 'video_1', status: 'completed' }),
    reply('', { base64: 'AAAAIGZ0eXA=', contentType: 'video/mp4' }),
  ]);
  const made = await runEndpointMedia(videoEndpoint, { prompt: 'rain', model: 'move-1', durationSeconds: 8 }, { http, apiKey: 'k', sleep: async () => undefined });
  assert.equal(made.mimeType, 'video/mp4');
  assert.deepEqual(calls.map((call) => call.url), [
    'https://api.example.com/v1/videos',
    'https://api.example.com/v1/videos/video_1',
    'https://api.example.com/v1/videos/video_1',
    'https://api.example.com/v1/videos/video_1/content',
  ]);
  assert.equal(calls[0].body.seconds, '8');
  assert.deepEqual(endpointVideoShape(videoEndpoint).durations, [4, 8, 12]);
});

test('a failed job, an error answer and a refused picture are reported without the key', async () => {
  const failed = scripted([reply({ id: 'v', status: 'failed', error: { message: 'no credit' } })]);
  await assert.rejects(runEndpointMedia(videoEndpoint, { prompt: 'p', model: 'move-1' }, { http: failed.http }), /no credit/);
  const refused = scripted([reply({ error: { message: 'bad key sk-secret' } }, { ok: false, status: 401 })]);
  await assert.rejects(runEndpointMedia(imageEndpoint, { prompt: 'p', model: 'paint-1' }, { http: refused.http, apiKey: 'sk-secret' }), (error: Error) => /HTTP 401/.test(error.message) && !error.message.includes('sk-secret'));
  const none = scripted([]);
  const noSlot: CustomEndpoint = { ...imageEndpoint, format: 'json', mapping: { submitPath: 'generate', requestBody: '{"p":"{{prompt}}"}', base64Field: 'image' } };
  await assert.rejects(runEndpointMedia(noSlot, { prompt: 'p', model: 'paint-1', imageBase64: PNG, imageMimeType: 'image/png' }, { http: none.http }), /does not take a reference picture/);
});

const formText = (call: { rawBody?: { bytes: Uint8Array } }) => Buffer.from(call.rawBody!.bytes).toString('latin1');
const recording = (answers: Array<ReturnType<typeof reply>>) => {
  const calls: Array<{ url: string; body?: unknown; rawBody?: { contentType: string; bytes: Uint8Array }; headers?: Record<string, string> }> = [];
  const http: EndpointHttp = async (url, init = {}) => { calls.push({ url, body: init.body, rawBody: init.rawBody, headers: init.headers }); return answers.shift()!; };
  return { calls, http };
};

test('an OpenAI-compatible image request with a reference picture goes to images/edits as a form with the file', async () => {
  const { calls, http } = recording([reply({ data: [{ b64_json: PNG }] })]);
  await runEndpointMedia(imageEndpoint, { prompt: 'a "red" cat', model: 'paint-1', aspectRatio: '16:9', references: [{ base64: PNG, mimeType: 'image/png' }] }, { http, apiKey: 'k' });
  assert.equal(calls[0].url, 'https://api.example.com/v1/images/edits');
  assert.equal(calls[0].body, undefined);
  assert.equal(calls[0].headers?.Authorization, 'Bearer k');
  const boundary = /^multipart\/form-data; boundary=(.+)$/.exec(calls[0].rawBody!.contentType)![1];
  const body = formText(calls[0]);
  assert.ok(body.startsWith(`--${boundary}\r\n`) && body.endsWith(`\r\n--${boundary}--\r\n`));
  for (const [name, value] of [['model', 'paint-1'], ['prompt', 'a "red" cat'], ['n', '1'], ['size', '1536x1024']]) assert.ok(body.includes(`name="${name}"\r\n\r\n${value}\r\n`), name);
  assert.ok(body.includes(`name="image"; filename="reference.png"\r\nContent-Type: image/png\r\n\r\n${Buffer.from(PNG, 'base64').toString('latin1')}\r\n`));
});

test('an OpenAI-compatible clip sends its start picture as input_reference, drawn at the clip size', async () => {
  const { calls, http } = recording([reply({ data: 1, id: 'v', status: 'completed' }), reply('', { base64: 'AAAAIGZ0eXA=', contentType: 'video/mp4' })]);
  const wanted: Array<string | undefined> = [];
  await runEndpointMedia(videoEndpoint, { prompt: 'rain', model: 'move-1', durationSeconds: 4, aspectRatio: '9:16', imageBase64: `data:image/png;base64,${PNG}`, imageMimeType: 'image/png' }, {
    http, preparePicture: async (picture, options) => { wanted.push(options.exactSize); return { ...picture, mimeType: 'image/jpeg' }; },
  });
  assert.deepEqual(wanted, ['720x1280']);
  assert.equal(calls[0].url, 'https://api.example.com/v1/videos');
  const body = formText(calls[0]);
  assert.ok(body.includes('name="input_reference"; filename="reference.jpg"'));
  assert.ok(body.includes('name="seconds"\r\n\r\n4\r\n'));
});

test('an OpenAI-compatible request refuses pictures it has no place for before anything is sent', async () => {
  const none = scripted([]);
  const one = { base64: PNG, mimeType: 'image/png' };
  await assert.rejects(runEndpointMedia(imageEndpoint, { prompt: 'p', model: 'paint-1', references: [one, one] }, { http: none.http }), /one reference picture/);
  await assert.rejects(runEndpointMedia(videoEndpoint, { prompt: 'p', model: 'move-1', references: [one] }, { http: none.http }), /start picture, not reference/);
  await assert.rejects(runEndpointMedia(videoEndpoint, { prompt: 'p', model: 'move-1', endImage: one }, { http: none.http }), /end frame/);
  assert.equal(none.calls.length, 0);
});

test('Test asks for the model list or only whether the server answers, and says what it did not prove', async () => {
  const listed = await probeEndpoint(
    { baseUrl: 'https://api.example.com/v1', format: 'openai', apiKey: 'k' },
    { http: scripted([]).http, fetchFn: (async () => new Response(JSON.stringify({ data: [{ id: 'a' }] }))) as typeof fetch },
  );
  assert.ok(listed.ok && /No prompt was sent/.test(listed.message));
  const answered = await probeEndpoint({ baseUrl: 'http://127.0.0.1:8000', format: 'json' }, { http: scripted([reply('', { ok: false, status: 404 })]).http });
  assert.ok(answered.ok && /not proven/.test(answered.message));
  const denied = await probeEndpoint({ baseUrl: 'http://127.0.0.1:8000', format: 'json', apiKey: 'k' }, { http: scripted([reply('', { ok: false, status: 401 })]).http });
  assert.equal(denied.ok, false);
});

test('the bulk queue offers every added image and video model as a route', () => {
  const storage = memoryStorage();
  const previous = (globalThis as any).window;
  (globalThis as any).window = { localStorage: storage };
  try {
    assert.ok(saveEndpoint({ label: 'Mover', baseUrl: 'http://127.0.0.1:9000/v1', models: [{ id: 'one', label: 'One' }], media: 'video' }, storage).ok);
    assert.ok(routesFor('video').some((route) => route.id === 'ep-mover/one'));
    assert.deepEqual(getBulkRoute('ep-mover/one')?.durations(), [4, 8, 12]);
    assert.equal(resolveBulkRouteId('One (Mover)', 'video'), 'ep-mover/one');
    assert.ok(!routesFor('image').some((route) => route.id === 'ep-mover/one'));
    deleteEndpoint('ep-mover', storage);
    assert.ok(!allBulkRoutes().some((route) => route.id === 'ep-mover/one'));
  } finally {
    (globalThis as any).window = previous;
  }
});

test('a default of "Custom endpoint" is not replaced by the VEO Studio-only shortcut', async () => {
  const storage = memoryStorage();
  const previous = (globalThis as any).window;
  (globalThis as any).window = { localStorage: storage };
  try {
    const { getDefaultImageModel, getDefaultVideoModel, getDefaultHubImageModel, getDefaultHubVideoModel, setAiModelDefaults, setAiProviderDefaults, getAiProviderDefaults } = await import('./aiProviderDefaults.ts');
    const { createVeoStudioConfig } = await import('./veoStudioVideo.ts');
    storage.setItem('custom_video_adapter_v1', JSON.stringify({ ...createVeoStudioConfig(), authValue: 'veo_test' }));
    assert.equal(getDefaultImageModel(), 'veo-studio-image');
    assert.ok(saveEndpoint({ label: 'Painter', baseUrl: 'http://127.0.0.1:9000/v1', models: [{ id: 'one', label: 'One' }], media: 'image' }, storage).ok);
    assert.ok(saveEndpoint({ label: 'Mover', baseUrl: 'http://127.0.0.1:9000/v1', models: [{ id: 'two', label: 'Two' }], media: 'video' }, storage).ok);
    setAiProviderDefaults({ ...getAiProviderDefaults(), image: 'custom', video: 'custom' });
    setAiModelDefaults({ image: 'ep-painter/one', video: 'ep-mover/two', voice: '' });
    assert.equal(getDefaultImageModel(), 'ep-painter/one');
    assert.equal(getDefaultVideoModel(), 'ep-mover/two');
    assert.equal(getDefaultHubVideoModel(), 'ep-mover/two');
    assert.equal(getDefaultHubImageModel(), 'ep-painter/one');
    setAiModelDefaults({ image: '', video: 'custom-video', voice: '' });
    assert.equal(getDefaultVideoModel(), 'custom-video');
    deleteEndpoint('ep-painter', storage);
    deleteEndpoint('ep-mover', storage);
  } finally {
    (globalThis as any).window = previous;
  }
});
