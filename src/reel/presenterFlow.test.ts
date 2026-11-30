import test from 'node:test';
import assert from 'node:assert/strict';
import { bytesToBase64, makePresenterVideo } from './presenterFlow.ts';

const clip = (index: number, offset: number, duration: number) => ({ index, url: '', offset, duration, timing: 'voice' as const });
const track = { clips: [clip(0, 0.35, 4), clip(1, 4.55, 5)] };
const image = { base64: 'aW1n', mimeType: 'image/png' };

test('the steps run in order, the provider gets the voice file and the picture, and the video comes back as bytes', async () => {
  const order: string[] = [];
  let sent: unknown;
  const made = await makePresenterVideo({ track, image, mode: 'aurora-fal' }, {
    audio: async () => { order.push('audio'); return { base64: 'YXVk', mimeType: 'audio/wav' }; },
    generate: async (request) => { order.push('generate'); sent = request; return { url: 'blob:presenter', duration: 9.4 }; },
    fetchBytes: async (url) => { order.push(`fetch ${url}`); return new Uint8Array([1, 2, 3]); },
    onStatus: (m) => order.push(m.slice(0, 9)),
  });
  assert.deepEqual(order.filter((x) => !x.endsWith('…') && !/^Asking|^Preparin|^Fetching/.test(x)), ['audio', 'generate', 'fetch blob:presenter']);
  assert.deepEqual([...made.bytes], [1, 2, 3]);
  assert.equal(made.seconds, 9.4);
  assert.equal(made.check.cost.label, 'about $1.37 for 10 s of presenter video');
  const request = sent as { mode: string; avatarImage: unknown; audio: { mimeType: string }; settings: unknown };
  assert.equal(request.mode, 'aurora-fal');
  assert.deepEqual(request.avatarImage, image);
  assert.equal(request.audio.mimeType, 'audio/wav');
  assert.deepEqual(request.settings, { auroraResolution: '480p' });
});

test('a refused check stops everything before the voice is built or the provider is called', async () => {
  let called = 0;
  const steps = { audio: async () => { called += 1; return { base64: 'x', mimeType: 'audio/wav' }; }, generate: async () => { called += 1; return { url: 'u' }; }, fetchBytes: async () => { called += 1; return new Uint8Array([1]); } };
  await assert.rejects(makePresenterVideo({ track: null, image, mode: 'aurora-fal' }, steps), /Record the voice first/);
  await assert.rejects(makePresenterVideo({ track, image: null, mode: 'aurora-fal' }, steps), /picture of the presenter/);
  await assert.rejects(makePresenterVideo({ track: { clips: [clip(0, 0.35, 40)] }, image, mode: 'omni-human' }, steps), /takes at most 35/);
  assert.equal(called, 0);
});

test('a failing audio step never reaches the provider; an empty or missing video is an error', async () => {
  let generated = 0;
  await assert.rejects(makePresenterVideo({ track, image, mode: 'aurora-fal' }, {
    audio: async () => { throw new Error('ffmpeg failed'); }, generate: async () => { generated += 1; return { url: 'u' }; }, fetchBytes: async () => new Uint8Array([1]),
  }), /ffmpeg failed/);
  assert.equal(generated, 0);
  await assert.rejects(makePresenterVideo({ track, image, mode: 'aurora-fal' }, { audio: async () => ({ base64: 'x', mimeType: 'audio/wav' }), generate: async () => ({ url: '' }), fetchBytes: async () => new Uint8Array([1]) }), /no video/);
  await assert.rejects(makePresenterVideo({ track, image, mode: 'aurora-fal' }, { audio: async () => ({ base64: 'x', mimeType: 'audio/wav' }), generate: async () => ({ url: 'u' }), fetchBytes: async () => new Uint8Array(0) }), /empty/);
});

test('bytes become base64 even for a long file', () => {
  assert.equal(bytesToBase64(new Uint8Array([105, 109, 103])), 'aW1n');
  assert.equal(bytesToBase64(new Uint8Array(300_000)).length, Math.ceil(300_000 / 3) * 4);
});
