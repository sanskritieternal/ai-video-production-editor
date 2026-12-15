import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VIDEO_MODEL_FACTS } from '../data/videoModelFacts.ts';
import { FACT_COVERED_DURATION_OPTIONS } from '../data/videoDurationOptions.ts';
import { buildLtxAudioInput, buildWanI2VInput, clampWanI2VFrames } from '../data/replicateVideoBodies.ts';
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
  assert.deepEqual(VIDEO_MODEL_FACTS.veo.durations, [8], 'Replicate allows 4, 6, 8 but the route always sends 8');
  assert.deepEqual(VIDEO_MODEL_FACTS['veo-fast'].durations, [8]);
  assert.deepEqual(VIDEO_MODEL_FACTS['kling-26'].durations, [5, 10]);
  assert.deepEqual(VIDEO_MODEL_FACTS['kling-25'].durations, [5], 'Replicate allows 5 and 10 but the route sends no duration');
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
  assert.deepEqual([...veo.durations], [8]);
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

test('a 5 s shot on Veo 3.1 says it will be made at 8 s; one on Kling 2.6 at 5 s; a fitting shot says nothing', () => {
  const veo = describeShotLimitNote('veo', { durationSec: 5 });
  assert.ok(veo);
  assert.equal(veo.blocks, false);
  assert.equal(veo.billedSeconds, 8);
  assert.equal(veo.text, 'Veo 3.1 (Replicate) makes 8 s; your 5 s shot will be made at 8 s.');
  assert.equal(describeShotLimitNote('veo-fast', { durationSec: 8, aspectRatio: '16:9' }), null);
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
  assert.deepEqual(FACT_COVERED_DURATION_OPTIONS.veo.options, [8]);
  assert.deepEqual(FACT_COVERED_DURATION_OPTIONS['wan-i2v'].options, [5, 6, 7]);
  assert.deepEqual(FACT_COVERED_DURATION_OPTIONS['p-video'].options, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(FACT_COVERED_DURATION_OPTIONS['kling-25'].options, [5]);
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
