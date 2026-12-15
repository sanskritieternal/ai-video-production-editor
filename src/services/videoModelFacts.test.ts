import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VIDEO_MODEL_FACTS } from '../data/videoModelFacts.ts';
import { FACT_COVERED_DURATION_OPTIONS } from '../data/videoDurationOptions.ts';
import { buildKlingTurboInput, buildLtxAudioInput, buildPVideoInput, buildVeoReplicateInput, buildWanI2VInput, clampPVideoDuration, clampWanI2VFrames, pickKlingTurboDuration, pickVeoDuration } from '../data/replicateVideoBodies.ts';
import { checkShotAgainstLimits, getVideoModelLimits, routeModelsForShot } from './modelLimits.ts';
import { describeShotLimitNote } from './shotLimitNote.ts';

// APP-899: the Replicate and xAI video models that no typed catalog covers have their limits written down from the provider's own docs.

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const videoPage = read('workspaces/VideoGenerationWorkspace.tsx');
const hub = read('workspaces/project-hub/modelCatalogs.ts');
const ids = Object.keys(VIDEO_MODEL_FACTS);

test('every model with written-down facts is on the Make Video page and in the Project hub', () => {
  for (const id of ids) {
    assert.ok(videoPage.includes(`'${id}'`), `${id} is not on the Make Video page`);
    assert.ok(hub.includes(`'${id}'`), `${id} is not in the Project hub`);
  }
});

test('every fact names a provider docs page it was read from', () => {
  for (const [id, fact] of Object.entries(VIDEO_MODEL_FACTS)) {
    assert.ok(fact.sources.length > 0, id);
    for (const url of fact.sources) assert.match(url, /^https:\/\/(replicate\.com|docs\.grok\.com|ai\.google\.dev|veostudio\.net)\//, `${id}: ${url}`);
  }
});

test('lengths are whole seconds, sorted and without repeats; sizes and shapes are not empty strings', () => {
  for (const [id, fact] of Object.entries(VIDEO_MODEL_FACTS)) {
    const durations = fact.durations ?? [];
    assert.ok(durations.every((seconds) => Number.isInteger(seconds) && seconds > 0), id);
    assert.deepEqual([...durations], [...new Set(durations)].sort((a, b) => a - b), `${id} durations must be sorted and unique`);
    assert.ok((fact.aspectRatios ?? []).every((ratio) => /^\d+:\d+$/.test(ratio)), id);
    assert.ok((fact.resolutions ?? []).every((size) => /^\d+[pk]$/.test(size)), id);
  }
});

test('the lengths written down match the provider docs read on 2026-12-15', () => {
  assert.deepEqual(VIDEO_MODEL_FACTS.veo.durations, [4, 6, 8], 'Replicate: integer enum 4, 6, 8; the route sends the chosen one');
  assert.deepEqual(VIDEO_MODEL_FACTS['veo-fast'].durations, [4, 6, 8]);
  assert.deepEqual(VIDEO_MODEL_FACTS['kling-26'].durations, [5, 10]);
  assert.deepEqual(VIDEO_MODEL_FACTS['kling-25'].durations, [5, 10], 'Replicate: integer enum 5 and 10; the route sends the chosen one');
  assert.deepEqual(VIDEO_MODEL_FACTS['p-video'].durations, Array.from({ length: 20 }, (_, index) => index + 1), 'Replicate: integer 1 to 20');
  assert.deepEqual(VIDEO_MODEL_FACTS['kling-motion'].durations, [], 'no duration field');
  assert.deepEqual(VIDEO_MODEL_FACTS['ltx-audio'].durations, [], 'no duration field: the audio sets the length');
  assert.deepEqual(VIDEO_MODEL_FACTS['ltx-23-pro'].durations, [6, 8, 10]);
  assert.deepEqual(VIDEO_MODEL_FACTS.ltx.durations, [6, 8, 10, 12, 14, 16, 18, 20]);
  assert.deepEqual(VIDEO_MODEL_FACTS['wan-i2v'].durations, [5, 6, 7], '81 to 121 frames at 16 fps (frames = seconds * 16 + 1)');
  assert.equal(VIDEO_MODEL_FACTS['grok-video'].durations, undefined, 'the xAI docs give no list of lengths');
});

test('getVideoModelLimits reads the facts after the typed catalogs, and a fact that is left out becomes no limit', () => {
  const veo = getVideoModelLimits('veo')!;
  assert.equal(veo.source, 'provider-docs');
  assert.deepEqual([...veo.durations], [4, 6, 8]);
  const grok = getVideoModelLimits('grok-video')!;
  assert.equal(grok.source, 'provider-docs');
  assert.deepEqual([...grok.durations], []);
  assert.deepEqual([...grok.aspectRatios], []);
  assert.equal(grok.endFrame, true, 'unknown is not a block');
  assert.deepEqual(checkShotAgainstLimits(grok, { startFrame: true, endFrame: true, durationSec: 12, aspectRatio: '9:16', resolution: '480p', audio: true }), []);
  assert.equal(getVideoModelLimits('machgen-ltx-23-pro')?.source, 'machgen', 'a typed catalog still comes first');
  assert.equal(getVideoModelLimits('seedance'), null, 'Seedance 1.5 Pro has no Replicate page to read, so nothing is written down');
  assert.equal(getVideoModelLimits('gemini-omni'), null);
});

test('a 5 s shot on Veo 3.1 says it will be made at 4 s; one on Kling 2.6 at 5 s; a fitting shot says nothing', () => {
  const veo = describeShotLimitNote('veo', { durationSec: 5 });
  assert.ok(veo);
  assert.equal(veo.blocks, false);
  assert.equal(veo.billedSeconds, 4);
  assert.equal(veo.text, 'Veo 3.1 (Replicate) makes 4, 6 or 8 s; your 5 s shot will be made at 4 s.');
  assert.equal(describeShotLimitNote('veo-fast', { durationSec: 8, aspectRatio: '16:9' }), null);
  assert.equal(describeShotLimitNote('veo', { durationSec: 6 }), null);
  assert.equal(describeShotLimitNote('veo', { durationSec: 12 })?.blocks, true, 'longer than 8 s cannot be made');
  assert.equal(describeShotLimitNote('kling-25', { startFrame: true, durationSec: 10 }), null);
  assert.equal(describeShotLimitNote('kling-25', { startFrame: true, durationSec: 7 })?.text, 'Kling 2.5 Turbo makes 5 or 10 s; your 7 s shot will be made at 5 s.');
  assert.equal(describeShotLimitNote('p-video', { durationSec: 15 }), null);
  assert.equal(describeShotLimitNote('p-video', { durationSec: 25 })?.blocks, true);
  const kling = describeShotLimitNote('kling-26', { startFrame: true, durationSec: 7 });
  assert.equal(kling?.text, 'Kling 2.6 makes 5 or 10 s; your 7 s shot will be made at 5 s.');
  assert.equal(describeShotLimitNote('kling-26', { startFrame: true, durationSec: 10 }), null);
  assert.match(describeShotLimitNote('ltx-23-pro', { durationSec: 7 })!.text, /makes 6, 8 or 10 s; your 7 s shot will be made at (6|8) s/);
  assert.match(describeShotLimitNote('kling-26', { startFrame: true, endFrame: true, durationSec: 5 })!.text, /cannot end on a given picture\. This shot will not work with this model\./);
});

test('a model that takes no length, or whose length is unknown, says nothing about the length', () => {
  assert.equal(describeShotLimitNote('ltx-audio', { startFrame: true, durationSec: 7 }), null);
  assert.equal(describeShotLimitNote('kling-motion', { startFrame: true, durationSec: 7 }), null);
  assert.equal(describeShotLimitNote('grok-video', { durationSec: 12 }), null);
});

test('the router treats the written-down models as known, and never sends a long shot to a model that cannot make it', () => {
  const routing = routeModelsForShot(['veo', 'kling-26', 'p-video', 'grok-video', 'seedance'], { durationSec: 10 });
  assert.deepEqual(routing.unknown, ['seedance']);
  assert.ok(routing.rejected.some((entry) => entry.id === 'veo'));
  assert.ok(routing.accepted.some((entry) => entry.id === 'kling-26'));
});

test('every length the Make Video page offers for a covered model is a length the provider facts allow', () => {
  for (const [id, config] of Object.entries(FACT_COVERED_DURATION_OPTIONS)) {
    const fact = VIDEO_MODEL_FACTS[id];
    assert.ok(fact, `${id} has no facts`);
    const allowed = fact.durations ?? [];
    if (allowed.length === 0) {
      assert.equal(config.supported, false, `${id} takes no length, so the control must be off`);
      continue;
    }
    for (const seconds of config.options) assert.ok(allowed.includes(seconds), `${id}: the page offers ${seconds} s`);
    assert.ok(allowed.includes(config.fallback), `${id}: fallback ${config.fallback} s`);
    if (config.supported) assert.deepEqual(config.options, [...allowed], `${id}: the page offers every length the app can get`);
  }
  for (const id of Object.keys(FACT_COVERED_DURATION_OPTIONS)) assert.ok(videoPage.includes('...FACT_COVERED_DURATION_OPTIONS'), id);
  assert.deepEqual(FACT_COVERED_DURATION_OPTIONS.veo.options, [4, 6, 8]);
  assert.deepEqual(FACT_COVERED_DURATION_OPTIONS['veo-fast'].options, [4, 6, 8]);
  assert.deepEqual(FACT_COVERED_DURATION_OPTIONS['wan-i2v'].options, [5, 6, 7]);
  assert.deepEqual(FACT_COVERED_DURATION_OPTIONS['p-video'].options, Array.from({ length: 20 }, (_, index) => index + 1));
  assert.deepEqual(FACT_COVERED_DURATION_OPTIONS['kling-25'].options, [5, 10]);
});

test('Wan 2.2 I2V Fast: the frame count always lands inside the schema range of 81 to 121', () => {
  assert.equal(clampWanI2VFrames(undefined), 81);
  assert.equal(clampWanI2VFrames(NaN), 81);
  assert.equal(clampWanI2VFrames(49), 81, '3 s at 16 fps');
  assert.equal(clampWanI2VFrames(33), 81);
  assert.equal(clampWanI2VFrames(81), 81);
  assert.equal(clampWanI2VFrames(97), 97);
  assert.equal(clampWanI2VFrames(113), 113);
  assert.equal(clampWanI2VFrames(129), 121, '8 s at 16 fps');
  assert.equal(clampWanI2VFrames(193), 121, '12 s at 16 fps');
  for (const seconds of FACT_COVERED_DURATION_OPTIONS['wan-i2v'].options) {
    const frames = clampWanI2VFrames(Math.max(33, Math.round(seconds * 16) + 1));
    assert.equal(frames, seconds * 16 + 1, `${seconds} s is sent as is`);
  }
  const body = buildWanI2VInput('a cat', 'data:image/png;base64,AAAA', { numFrames: 161, fps: 16 });
  assert.deepEqual(body, { prompt: 'a cat', image: 'data:image/png;base64,AAAA', resolution: '720p', num_frames: 121, frames_per_second: 16, interpolate_output: false });
});

test('Lightricks audio-to-video: the body has only the fields the schema has', () => {
  assert.deepEqual(buildLtxAudioInput('data:audio/wav;base64,AAAA'), { audio: 'data:audio/wav;base64,AAAA' });
  const full = buildLtxAudioInput('data:audio/wav;base64,AAAA', { imageDataUri: 'data:image/png;base64,BBBB', prompt: '  a cat sings  ' });
  assert.deepEqual(full, { audio: 'data:audio/wav;base64,AAAA', image: 'data:image/png;base64,BBBB', prompt: 'a cat sings' });
  for (const key of Object.keys(buildLtxAudioInput('x', { imageDataUri: 'y', prompt: 'z', guidanceScale: 3 }))) assert.ok(['audio', 'image', 'prompt', 'guidance_scale'].includes(key), key);
  assert.ok(!('duration' in full) && !('resolution' in full) && !('seed' in full));
});

test('Veo 3.1 on Replicate: the body carries the chosen length, one of 4, 6 or 8', () => {
  assert.equal(pickVeoDuration(undefined), 8);
  assert.equal(pickVeoDuration(NaN), 8);
  assert.equal(pickVeoDuration(4), 4);
  assert.equal(pickVeoDuration(6), 6);
  assert.equal(pickVeoDuration(8), 8);
  assert.equal(pickVeoDuration(5), 4, 'a tie goes to the shorter one');
  assert.equal(pickVeoDuration(7), 6);
  assert.equal(pickVeoDuration(30), 8);
  assert.equal(pickVeoDuration(1), 4);
  assert.deepEqual(buildVeoReplicateInput('a cat', { aspectRatio: '16:9', resolution: '720p' }), { prompt: 'a cat', aspect_ratio: '16:9', resolution: '720p', duration: 8 });
  assert.deepEqual(
    buildVeoReplicateInput('a cat', { aspectRatio: '9:16', resolution: '1080p', durationSeconds: 6, imageDataUri: 'data:image/png;base64,AAAA', generateAudio: false }),
    { prompt: 'a cat', aspect_ratio: '9:16', resolution: '1080p', duration: 6, generate_audio: false, image: 'data:image/png;base64,AAAA' },
  );
  assert.ok(!('generate_audio' in buildVeoReplicateInput('a cat', { aspectRatio: '16:9', resolution: '720p', generateAudio: true })));
});

test('Kling 2.5 Turbo on Replicate: the body carries the chosen length, 5 or 10', () => {
  assert.equal(pickKlingTurboDuration(undefined), 5);
  assert.equal(pickKlingTurboDuration(5), 5);
  assert.equal(pickKlingTurboDuration(10), 10);
  assert.equal(pickKlingTurboDuration(8), 10);
  assert.equal(pickKlingTurboDuration(7), 5);
  assert.equal(pickKlingTurboDuration(3), 5);
  assert.equal(pickKlingTurboDuration(15), 10);
  assert.deepEqual(buildKlingTurboInput('a cat', 'data:image/png;base64,AAAA'), { prompt: 'a cat', image: 'data:image/png;base64,AAAA', duration: 5 });
  assert.deepEqual(buildKlingTurboInput('a cat', 'data:image/png;base64,AAAA', 10), { prompt: 'a cat', image: 'data:image/png;base64,AAAA', duration: 10 });
});

test('P-Video on Replicate: the length is clamped to 1..20 and left out when audio is given', () => {
  assert.equal(clampPVideoDuration(undefined), 5);
  assert.equal(clampPVideoDuration(NaN), 5);
  assert.equal(clampPVideoDuration(0), 1);
  assert.equal(clampPVideoDuration(1), 1);
  assert.equal(clampPVideoDuration(10), 10);
  assert.equal(clampPVideoDuration(15.4), 15);
  assert.equal(clampPVideoDuration(20), 20);
  assert.equal(clampPVideoDuration(45), 20);
  assert.equal(buildPVideoInput('a cat', { durationSeconds: 18 }).duration, 18);
  assert.equal(buildPVideoInput('a cat', { durationSeconds: 18, audioDataUri: 'data:audio/wav;base64,AAAA' }).duration, undefined);
  const plain = buildPVideoInput('a cat');
  assert.deepEqual(plain, { prompt: 'a cat', image: undefined, audio: undefined, duration: 5, aspect_ratio: '16:9', resolution: '720p', fps: 24, draft_mode: false, prompt_upsampling: true, seed: undefined });
});
