import test from 'node:test';
import assert from 'node:assert/strict';
import { createVeoStudioConfig, generateVeoStudioVideo } from './veoStudioVideo.ts';
import { generateWithCustomVideoAdapter, getCustomVideoDurationConfig, isCustomVideoAdapterReady, validateCustomVideoAdapterConfig } from './customVideoAdapter.ts';

const config = { ...createVeoStudioConfig(), authValue: 'test-only' };
test('VEO text and image requests use their own endpoints and poll done/success before downloading without credentials', async () => {
  for (const image of [false, true]) {
    const calls: any[] = [];
    let polls = 0;
    const item = await generateVeoStudioVideo(config, { prompt: 'A tree', durationSeconds: 4, aspectRatio: '9:16',
      ...(image ? { imageBase64: 'AQID', imageMimeType: 'image/png' } : {}),
    }, {
      sleep: async (ms) => { assert.equal(ms, 15000); },
      http: async (url, init) => {
        calls.push({ url, ...init });
        return { ok: true, status: 200, text: JSON.stringify(init?.body ? { job_id: 'job/1', status: 'queued' } : ++polls === 1 ?
          { done: false, status: 'running', results: [{ download_url: 'https://storage.googleapis.com/early.mp4' }] } :
          { done: true, success: true, results: [{ status: 'completed', download_url: 'https://storage.googleapis.com/final.mp4' }] }) };
      },
      download: async (...args) => {
        assert.deepEqual(args, ['https://storage.googleapis.com/final.mp4']);
        return { ok: true, base64: 'AQID', contentType: 'video/mp4' };
      },
    });
    assert.equal(calls[0].url, `http://127.0.0.1:38108/v1/video/${image ? 'image' : 'text'}`);
    assert.equal(calls[0].body.duration, 4);
    assert.equal(calls[0].body.quality, '1080');
    assert.equal(calls[0].body.num_videos, 1);
    assert.equal(calls[0].body.image, image ? 'data:image/png;base64,AQID' : undefined);
    assert.equal(calls[1].url, 'http://127.0.0.1:38108/v1/jobs/job%2F1');
    assert.ok(calls.every((call) => call.headers['X-API-Key'] === 'test-only'));
    assert.equal(item.duration, 4);
    assert.match(item.url, /^data:video\/mp4;base64,/);
    assert.deepEqual(new Uint8Array(await (await fetch(item.url)).arrayBuffer()), new Uint8Array([1, 2, 3]));
  }
});

test('VEO failures, partial results, missing output and timeouts never download or resubmit', async () => {
  for (const payload of [
    { done: true, success: false, error: 'Account unavailable' },
    { done: true, success: true, results: [] },
    { status: 'partial' }, { status: 'running', done: false },
  ]) {
    let submits = 0;
    await assert.rejects(generateVeoStudioVideo({ ...config, maxPolls: 1 }, { prompt: 'Tree' }, {
      sleep: async () => {}, http: async (_url, init) => {
        if (init?.body) submits++;
        return { ok: true, status: 200, text: JSON.stringify(init?.body ? { job_id: 'job1' } : payload) };
      }, download: async () => { assert.fail('Must not download failed or unfinished jobs'); },
    }));
    assert.equal(submits, 1);
  }
});

test('resuming a VEO job only polls and downloads, without submitting another generation', async () => {
  const item = await generateVeoStudioVideo(config, { prompt: 'Original prompt', resumeJobId: 'job_existing' }, {
    http: async (url, init) => {
      assert.equal(url, 'http://127.0.0.1:38108/v1/jobs/job_existing');
      assert.equal(init?.body, undefined);
      return { ok: true, status: 200, text: JSON.stringify({ done: true, success: true, results: [{ download_url: 'https://storage.googleapis.com/clip' }] }) };
    }, download: async () => ({ ok: true, base64: 'AQID', contentType: 'video/mp4' }),
  });
  assert.match(item.url, /^data:video\/mp4;base64,/);
});

test('VEO validates its fixed capabilities, credentials and loopback settings', async () => {
  assert.equal(isCustomVideoAdapterReady(config), true);
  assert.equal(isCustomVideoAdapterReady({ ...config, authValue: '' }), false);
  assert.deepEqual(getCustomVideoDurationConfig(config), { supported: true, options: [4, 6, 8], fallback: 8 });
  assert.throws(() => validateCustomVideoAdapterConfig({ ...config, baseUrl: 'http://example.com/v1' }, true));
  assert.throws(() => validateCustomVideoAdapterConfig({ ...config, pollIntervalMs: 0 }, true));
  assert.throws(() => validateCustomVideoAdapterConfig({ ...config, authValue: '' }, true));
  for (const input of [{ prompt: 'Tree', durationSeconds: 5 }, { prompt: 'Tree', aspectRatio: '1:1' }]) {
    await assert.rejects(generateVeoStudioVideo(config, input, { download: async () => ({ ok: true }) }));
  }
});

test('custom provider dispatches VEO generation through desktop bridge', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const calls: any[] = [];
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { electron: { localAi: {
    request: async (payload: any) => {
      calls.push(payload);
      return { ok: true, status: 200, body: JSON.stringify(payload.body ? { job_id: 'bridge-job' } :
        { done: true, success: true, results: [{ download_url: 'https://storage.googleapis.com/clip.mp4' }] }) };
    }, downloadVeoVideo: async (payload: any) => { calls.push(payload); return { ok: true, base64: 'AQID', contentType: 'video/mp4' }; },
  } } } });
  try {
    const item = await generateWithCustomVideoAdapter(config, { prompt: 'Bridge' }, { sleep: async () => {} });
    assert.deepEqual(calls[2], { url: 'https://storage.googleapis.com/clip.mp4' });
    assert.match(item.url, /^data:video\/mp4;base64,/);
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('a quality asked for one clip wins over the quality saved in Settings', async () => {
  for (const [asked, saved, sent] of [['720', '1080', '720'], [undefined, '720', '720'], ['1080', '720', '1080']] as const) {
    const bodies: any[] = [];
    await generateVeoStudioVideo({ ...config, quality: saved }, { prompt: 'A tree', durationSeconds: 4, quality: asked }, {
      sleep: async () => {},
      http: async (_url, init) => {
        if (init?.body) bodies.push(init.body);
        return { ok: true, status: 200, text: JSON.stringify(init?.body ? { job_id: 'j1', status: 'queued' } : { done: true, success: true, results: [{ status: 'completed', download_url: 'https://storage.googleapis.com/a.mp4' }] }) };
      },
      download: async () => ({ ok: true, base64: 'AQID', contentType: 'video/mp4' }),
    });
    assert.equal(bodies[0].quality, sent, `asked ${asked}, saved ${saved}`);
  }
});
