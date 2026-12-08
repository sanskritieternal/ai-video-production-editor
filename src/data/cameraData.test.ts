// B-003: the camera bodies and lenses live in cameraData.ts only. This file reads that module directly (no source scraping).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CAMERA_BODIES, LENS_SPECS, cameraSpecById, lensFocalLengthText, lensSpecById } from './cameraData.ts';
import { CAMERA_PROMPTS, LENS_PROMPTS } from './promptPhrases.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('there are 9 camera bodies and 19 lenses, each with the words from promptPhrases.ts and a unique id and label', () => {
  assert.equal(CAMERA_BODIES.length, 9);
  assert.equal(LENS_SPECS.length, 19);
  assert.deepEqual(CAMERA_BODIES.map((spec) => spec.id), Object.keys(CAMERA_PROMPTS));
  assert.deepEqual(LENS_SPECS.map((spec) => spec.id), Object.keys(LENS_PROMPTS));
  for (const spec of CAMERA_BODIES) assert.equal(spec.prompt, CAMERA_PROMPTS[spec.id], spec.id);
  for (const spec of LENS_SPECS) assert.equal(spec.prompt, LENS_PROMPTS[spec.id], spec.id);
  for (const list of [CAMERA_BODIES, LENS_SPECS]) {
    assert.equal(new Set(list.map((spec) => spec.id)).size, list.length);
    assert.equal(new Set(list.map((spec) => spec.label)).size, list.length);
  }
  assert.equal(cameraSpecById('arri-alexa35')?.prompt, 'shot on ARRI Alexa 35, cinematic digital, high dynamic range');
  assert.equal(lensSpecById('85mm')?.label, '85mm Portrait');
});

test('every lens has a numeric focal length and squeeze, every camera body a sensor size', () => {
  for (const spec of LENS_SPECS.filter((item) => item.id !== 'auto')) {
    assert.ok(typeof spec.focalMm === 'number' && spec.focalMm >= 8 && spec.focalMm <= 200, `${spec.id} focalMm`);
    assert.ok(spec.squeeze >= 1, `${spec.id} squeeze`);
    // the words name the same focal length as the number
    assert.match(spec.prompt, new RegExp(`\\b${spec.focalMm}mm\\b`), `${spec.id} prompt names ${spec.focalMm}mm`);
  }
  assert.equal(lensSpecById('auto')?.focalMm, undefined);
  assert.equal(lensFocalLengthText(lensSpecById('auto')!), '-');
  assert.equal(lensFocalLengthText(lensSpecById('macro-100')!), '100mm');
  assert.deepEqual(LENS_SPECS.filter((spec) => spec.squeeze !== 1).map((spec) => [spec.id, spec.squeeze]), [['anamorphic-40', 2]]);
  assert.equal(lensSpecById('anamorphic-40')?.type, 'Anamorphic');
  for (const spec of CAMERA_BODIES.filter((item) => item.id !== 'auto')) {
    assert.ok(spec.sensor && spec.sensor.widthMm > 5 && spec.sensor.heightMm > 5 && spec.sensor.widthMm >= spec.sensor.heightMm, `${spec.id} sensor`);
  }
  assert.equal(cameraSpecById('auto')?.sensor, undefined);
});

test('the one forced picture shape is the 2.39:1 anamorphic, spelled the way each picker spells it', () => {
  assert.deepEqual(LENS_SPECS.filter((spec) => spec.aspectOverride).map((spec) => spec.id), ['anamorphic-40']);
  assert.deepEqual(lensSpecById('anamorphic-40')?.aspectOverride, {
    imageGeneration: '239:100', projectHub: '2.39:1', hint: 'cinemascope 2.39:1, anamorphic de-squeezed, widescreen framing',
  });
});

test('no file other than cameraData.ts holds a camera or lens list: the Project Hub and the pickers build theirs from it', () => {
  const adapter = read('../workspaces/project-hub/cameraPresets.ts');
  const pictures = read('./cameraPictures.ts');
  assert.match(adapter, /from '\.\.\/\.\.\/data\/cameraData'/);
  assert.match(pictures, /from '\.\/cameraData'/);
  const sources = [
    ['ProjectHubWorkspace.tsx', read('../workspaces/ProjectHubWorkspace.tsx')],
    ...readdirSync(new URL('../workspaces/project-hub/', import.meta.url)).filter((name) => /\.tsx?$/.test(name) && name !== 'cameraPresets.ts')
      .map((name) => [name, read(`../workspaces/project-hub/${name}`)]),
    ['ImageGenerationWorkspace.tsx', read('../workspaces/ImageGenerationWorkspace.tsx')],
    ['LensSelection.tsx', read('../components/LensSelection.tsx')],
  ];
  for (const [name, source] of sources) {
    assert.doesNotMatch(source, /\b(CAMERA_PROMPTS|LENS_PROMPTS)\b/, `${name} reads no camera or lens words of its own`);
    assert.doesNotMatch(source, /id:\s*'(arri-alexa35|red-vraptor|anamorphic-40|fisheye-8)'/, `${name} holds no camera or lens literal`);
    assert.doesNotMatch(source, /assets\/(cameras|lenses)\//, `${name} imports no camera or lens picture`);
  }
  assert.doesNotMatch(read('../workspaces/ProjectHubWorkspace.tsx'), /(const|let) (CAMERA_PRESETS|LENS_PRESETS_BUILT_IN)\b/);
});
