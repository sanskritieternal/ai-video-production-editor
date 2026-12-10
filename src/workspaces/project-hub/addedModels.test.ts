// The models added to the Project hub from the Make Image and Make Video pages (APP-458). The hub catalog imports pictures, so node
// cannot load it: this test reads the sources as text (the pattern of src/services/modelIdParity.test.ts) and fails when one added
// model loses its label, its picker entry, its aspect list or its MachGen model, or stops matching the page's label.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MACHGEN_VIDEO_MODELS } from '../../services/machgenModels.ts';

const read = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const catalogs = read('workspaces/project-hub/modelCatalogs.ts');

const ADDED_IMAGE = ['gen4-turbo', 'flux-3-klein-fal', 'flux-3-klein-fal-edit', 'wan-v27-pro-edit-fal', 'nano-banana-2-fal-edit', 'qwen-21-fal-edit',
  'gpt-image-25-flare-fal', 'gpt-image-25-flare-fal-edit', 'gpt-image-25-sunburst-fal', 'gpt-image-25-sunburst-fal-edit', 'z-turbo-img2img',
  'seedream-v55-fal', 'seedream-v55-fal-edit', 'gpt-image-26-flare-fal', 'gpt-image-26-flare-fal-edit', 'gpt-image-26-sunburst-fal', 'gpt-image-26-sunburst-fal-edit'];
const ADDED_VIDEO = ['happy-horse-t2v-fal', 'happy-horse-i2v-fal', 'flux-3-t2v-fal', 'flux-3-i2v-fal', 'kling-26',
  'machgen-minimax-h3-turbo', 'machgen-minimax-h3', 'machgen-ltx-23-pro', 'machgen-vidu-q3-turbo', 'machgen-wan22-a14b'];

const optionLabel = (source: string, id: string): string | undefined =>
  source.match(new RegExp(`\\{\\s*id: '${id}',\\s*label: '([^']+)'`))?.[1];
const block = (name: string): string => {
  const start = catalogs.indexOf(name);
  assert.ok(start >= 0, `${name} is missing from modelCatalogs.ts`);
  return catalogs.slice(start, catalogs.indexOf('};', start) + 2);
};

test('every added image model is in the guard sets, the label map and the picker, with the label the page uses', () => {
  const sets = (catalogs.match(/export const ADDED_IMAGE_MODELS[^;]*;/g) || []).join(' ');
  const page = read('workspaces/ImageGenerationWorkspace.tsx');
  const labels = block('export const REFERENCE_MODEL_LABELS');
  for (const id of ADDED_IMAGE) {
    assert.ok(sets.includes(`'${id}'`), `${id} is not in ADDED_IMAGE_MODELS`);
    assert.ok(labels.includes(`'${id}': '`), `${id} has no label in REFERENCE_MODEL_LABELS`);
    const hubLabel = optionLabel(catalogs, id);
    assert.ok(hubLabel, `${id} has no entry in REFERENCE_MODEL_OPTIONS`);
    assert.equal(hubLabel, optionLabel(page, id), `${id}: the hub label differs from Make Image`);
    assert.ok(labels.includes(`'${id}': '${hubLabel}'`), `${id}: the label map and the picker disagree`);
  }
});

test('every model that needs a picture is in the with-references set', () => {
  const withRefs = catalogs.slice(catalogs.indexOf('export const ADDED_IMAGE_MODELS_WITH_REFERENCES'), catalogs.indexOf('export const ADDED_IMAGE_MODELS = '));
  for (const id of ADDED_IMAGE.filter((entry) => entry.endsWith('-edit') || entry.includes('img2img'))) assert.ok(withRefs.includes(`'${id}'`), `${id} needs a reference`);
  for (const id of ['gen4-turbo', 'flux-3-klein-fal', 'gpt-image-25-flare-fal', 'gpt-image-25-sunburst-fal']) assert.ok(!withRefs.includes(`'${id}'`), `${id} is text-to-image`);
});

test('every added video model is in the id list, the picker and the aspect list, with the label the page uses', () => {
  const page = read('workspaces/VideoGenerationWorkspace.tsx');
  const list = catalogs.slice(catalogs.indexOf('export const FILMING_VIDEO_MODELS:'), catalogs.indexOf('export const FILMING_VIDEO_MODEL_OPTIONS'));
  const aspects = block('export const ADDED_VIDEO_ASPECT_RATIOS');
  for (const id of ADDED_VIDEO) {
    assert.ok(list.includes(`'${id}'`), `${id} is not in FILMING_VIDEO_MODELS`);
    assert.ok(aspects.includes(`'${id}': [`), `${id} has no entry in ADDED_VIDEO_ASPECT_RATIOS`);
    const hubLabel = optionLabel(catalogs, id);
    assert.ok(hubLabel, `${id} has no entry in FILMING_VIDEO_MODEL_OPTIONS`);
    assert.equal(hubLabel, optionLabel(page, id), `${id}: the hub label differs from Make Video`);
  }
});

test('each hub MachGen video id names a MachGen model that exists, and the five are all mapped', () => {
  const map = block('export const MACHGEN_HUB_VIDEO_IDS');
  const pairs = [...map.matchAll(/'(machgen-[^']+)': '([^']+)'/g)];
  assert.deepEqual(pairs.map((pair) => pair[1]).sort(), ADDED_VIDEO.filter((id) => id.startsWith('machgen-')).sort());
  for (const [, , model] of pairs) assert.ok(model in MACHGEN_VIDEO_MODELS, `${model} is not a MachGen video model`);
});
