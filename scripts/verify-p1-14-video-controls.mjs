import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/workspaces/VideoGenerationWorkspace.tsx', import.meta.url), 'utf8');

const sliceBetween = (start, end) => {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex + start.length);
  assert.ok(startIndex >= 0 && endIndex > startIndex, `Could not locate ${start}`);
  return source.slice(startIndex, endIndex);
};

const idsFrom = (text) => new Set(Array.from(text.matchAll(/(?:id:\s*|^\s{2})(?:'([^']+)'|([a-z][\w-]*))(?=[:,])/gm), (match) => match[1] || match[2]));
const modelIds = new Set(Array.from(sliceBetween('const MODEL_OPTIONS', 'const MODEL_OPTION_GROUPS').matchAll(/id:\s*'([^']+)'/g), (match) => match[1]));
const aspectIds = idsFrom(sliceBetween('const MODEL_ASPECT_RATIOS', 'const MODELS_WITH_ASPECT_RATIO_CONTROL'));
const durationIds = idsFrom(sliceBetween('const VIDEO_DURATION_OPTIONS', 'const closestDurationOption'));

assert.ok(modelIds.size >= 40, `Expected the complete video catalog, found ${modelIds.size}`);
assert.deepEqual([...aspectIds].sort(), [...modelIds].sort(), 'Every video model must have an explicit aspect-ratio record.');
assert.deepEqual([...durationIds].sort(), [...modelIds].sort(), 'Every video model must have an explicit duration record.');

for (const required of [
  'data-testid="video-request-summary"',
  'data-testid="video-aspect-ratio-controls"',
  'data-testid="video-aspect-ratio-controlled"',
  'data-testid="video-stop-waiting"',
  "generationError ? 'Retry Generation'",
  "A provider job already submitted may continue in the provider account.",
]) {
  assert.ok(source.includes(required), `Missing truthful video-workspace behavior: ${required}`);
}

const ignoredAspectModels = [
  'seedance', 'seedance-25-i2v-fal', 'wan-i2v', 'happy-horse-i2v-fal',
  'kling-25', 'aurora-fal', 'kling-motion', 'ltx', 'ltx-audio',
];
const aspectControlBlock = sliceBetween('const MODELS_WITH_ASPECT_RATIO_CONTROL', 'const getFixedVideoOutputLabel');
for (const modelId of ignoredAspectModels) {
  assert.ok(!aspectControlBlock.includes(`'${modelId}'`), `${modelId} must not expose an ignored aspect-ratio control.`);
}

assert.ok(source.includes("modelId === 'kling-v3-pro-i2v-fal';"), 'Kling I2V end-frame support must remain enabled.');
assert.ok(!source.includes("modelOption?.supportsEndFrame === true || supportsKlingAdvanced"), 'Text-to-video models must not inherit an ignored end-frame control.');
assert.ok(!source.includes('generation-action-bar sticky'), 'The generation action area must not cover controls while scrolling.');

console.log(`P1-14 control truth gate passed for ${modelIds.size} video routes.`);
