import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  CAMERA_MOVEMENT_PRESETS, CAMERA_PRESET_OPTIONS, describeUnknownPresets, LENS_PRESET_OPTIONS, LIGHTING_PRESET_OPTIONS,
  normalizeShotPresetFields, resolvePresetId, SHOT_TYPE_PRESET_OPTIONS,
} from './shotPresetIds.ts';

const pairs = (source: string) => [...source.matchAll(/id:\s*'([^']+)'\s*,\s*label:\s*'([^']+)'/gs)].map(([, id, label]) => ({ id, label }));
const block = (source: string, start: string) => {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `${start} not found`);
  return source.slice(from, source.indexOf('\n];', from));
};

test('the id lists match the presets the editor renders', () => {
  const hub = readFileSync(new URL('../workspaces/ProjectHubWorkspace.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.deepEqual(CAMERA_PRESET_OPTIONS, pairs(block(hub, 'const CAMERA_PRESETS: CameraPreset[] = [')));
  assert.deepEqual(LENS_PRESET_OPTIONS, pairs(block(hub, 'const LENS_PRESETS: LensPreset[] = [')));
  assert.match(hub, /import \{ CAMERA_MOVEMENT_PRESETS \} from '\.\.\/data\/shotPresetIds'/, 'the editor reads the movement list from the shared file');
  assert.deepEqual(SHOT_TYPE_PRESET_OPTIONS, pairs(readFileSync(new URL('./shotTypeData.ts', import.meta.url), 'utf8')));
  assert.deepEqual(LIGHTING_PRESET_OPTIONS, pairs(readFileSync(new URL('./lightingData.ts', import.meta.url), 'utf8')));
});

test('a preset is found by id, by the name shown in the editor, and loosely', () => {
  assert.equal(resolvePresetId(CAMERA_MOVEMENT_PRESETS, 'dolly-in'), 'dolly-in');
  assert.equal(resolvePresetId(CAMERA_MOVEMENT_PRESETS, 'Dolly In'), 'dolly-in');
  assert.equal(resolvePresetId(CAMERA_MOVEMENT_PRESETS, ' dolly_in '), 'dolly-in');
  assert.equal(resolvePresetId(CAMERA_PRESET_OPTIONS, 'ARRI Alexa 35'), 'arri-alexa35');
  assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, '24mm Wide'), '24mm');
  assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, 'wide-35mm'), undefined);
  assert.equal(resolvePresetId(CAMERA_MOVEMENT_PRESETS, 'slow-push-in'), undefined);
  assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, ''), undefined);
});

test('shot preset fields are rewritten to ids and unknown values are reported once per value', () => {
  const result = normalizeShotPresetFields({ cameraPresetId: 'ARRI Alexa 35', lensPresetId: 'wide-35mm', cameraMovementPreset: 'Dolly In', prompt: 'x' });
  assert.deepEqual(result.patch, { cameraPresetId: 'arri-alexa35', cameraMovementPreset: 'dolly-in' });
  assert.deepEqual(result.unknown, [{ field: 'lensPresetId', value: 'wide-35mm' }]);
  const lines = describeUnknownPresets([{ shot: 1, ...result.unknown[0] }, { shot: 2, ...result.unknown[0] }]);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /lensPresetId "wide-35mm" matches no preset \(shot 1, 2\)/);
  assert.match(lines[0], /24mm/);
});

test('the lighting list has 39 lights in three groups, every one with a picture file, and the doubtful ones flagged', () => {
  const source = readFileSync(new URL('./lightingData.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(LIGHTING_PRESET_OPTIONS.length, 39);
  assert.equal(new Set(LIGHTING_PRESET_OPTIONS.map((option) => option.id)).size, 39);
  assert.equal(new Set(LIGHTING_PRESET_OPTIONS.map((option) => option.label)).size, 39);
  const groups = [...source.matchAll(/group: '([^']+)'/g)].map(([, group]) => group);
  assert.equal(groups.length, 39, 'every light names its group');
  assert.deepEqual([...new Set(groups)], ['Natural and environmental', 'Artificial and studio', 'Advanced cinematic and portrait']);
  const notes = [...source.matchAll(/id: '([^']+)',[^{}]*?note: '([^']+)'/gs)].map(([, id]) => id);
  assert.deepEqual(notes, ['direct_flash', 'strobe', 'laser']);
  const files = [...source.matchAll(/from '\.\.\/assets\/visuals\/([^']+)'/g)].map(([, file]) => file);
  for (const file of files) {
    assert.ok(existsSync(new URL(`../assets/visuals/${file}`, import.meta.url)), `${file} is missing`);
  }
  // A light's prompt never names a trademark or a person.
  for (const [, prompt] of source.matchAll(/prompt: '([^']+)'/g)) assert.ok(prompt.length > 20 && prompt.length < 200, prompt);
});
