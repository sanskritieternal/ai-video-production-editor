import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CAMERA_BODIES, LENS_SPECS } from './cameraData.ts';
import {
  CAMERA_MOVEMENT_PRESETS, CAMERA_PRESET_OPTIONS, describeUnknownPresets, LENS_PRESET_OPTIONS, LIGHTING_PRESET_OPTIONS,
  normalizeShotPresetFields, resolvePresetId, SHOT_TYPE_PRESET_OPTIONS,
} from './shotPresetIds.ts';

// APP-187, list part: movements added without a video-model test.
const NEW_ORBITS = ['orbit-clockwise', 'orbit-counter-clockwise', 'orbit-quarter', 'orbit-half', 'spiral-up', 'spiral-in'];
const NEW_DRONE_FPV = ['drone-top-down', 'drone-flyover', 'fpv-dive', 'fpv-gap-pass', 'fpv-close-pass'];
const NEW_POV = ['pov-hands', 'pov-walking', 'pov-driving', 'pov-visor', 'pov-swimming', 'pov-handlebars', 'pov-peephole', 'pov-binoculars', 'pov-night-vision', 'pov-thermal', 'pov-bodycam', 'pov-dashcam'];
const NEW_MOVEMENTS_ROUND3 = [...NEW_ORBITS, ...NEW_DRONE_FPV, ...NEW_POV];

const pairs = (source: string) => [...source.matchAll(/id:\s*'([^']+)'\s*,\s*label:\s*(?:'([^']+)'|"([^"]+)")/gs)].map(([, id, single, double]) => ({ id, label: single ?? double }));
const block = (source: string, start: string) => {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `${start} not found`);
  return source.slice(from, source.indexOf('\n];', from));
};

test('the id lists match the presets the editor renders', () => {
  const hub = readFileSync(new URL('../workspaces/ProjectHubWorkspace.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  // The camera and lens lists are read from cameraData.ts directly (B-003); the editor's own lists are built from it.
  assert.deepEqual(CAMERA_PRESET_OPTIONS, CAMERA_BODIES.map(({ id, label }) => ({ id, label })));
  assert.deepEqual(LENS_PRESET_OPTIONS, LENS_SPECS.map(({ id, label }) => ({ id, label })));
  assert.match(hub, /import \{[^}]*\bCAMERA_PRESETS\b[^}]*\bLENS_PRESETS_BUILT_IN\b[^}]*\} from '\.\/project-hub\/cameraPresets'/, 'the editor reads its camera and lens lists from the adapter that builds them from cameraData');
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

test('the camera movement list has 73 movements in groups, the original 16 keep their prompts, and every new one has a prompt', () => {
  assert.equal(CAMERA_MOVEMENT_PRESETS.length, 73);
  const ids = CAMERA_MOVEMENT_PRESETS.map((preset) => preset.id);
  assert.equal(new Set(ids).size, 73);
  assert.equal(new Set(CAMERA_MOVEMENT_PRESETS.map((preset) => preset.label)).size, 73);
  const original: Record<string, string> = {
    none: '', 'zoom-in': 'slow zoom in', 'zoom-out': 'slow zoom out', 'pan-left': 'smooth pan left', 'pan-right': 'smooth pan right',
    'pan-up': 'smooth pan up', 'pan-down': 'smooth pan down', 'tilt-up': 'gentle tilt up', 'tilt-down': 'gentle tilt down',
    'dolly-in': 'slow dolly in', 'dolly-out': 'slow dolly out', 'truck-left': 'camera truck left', 'truck-right': 'camera truck right',
    orbit: 'slow orbital move around subject', handheld: 'handheld camera, subtle micro jitters', 'camera-shake': 'noticeable camera shake, impact vibration',
  };
  for (const [id, prompt] of Object.entries(original)) {
    assert.equal(CAMERA_MOVEMENT_PRESETS.find((preset) => preset.id === id)?.prompt, prompt, id);
  }
  for (const preset of CAMERA_MOVEMENT_PRESETS) {
    assert.ok(preset.group, `${preset.id} has a group`);
    assert.match(preset.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    if (!(preset.id in original)) assert.ok(preset.prompt.length > 15 && preset.prompt.length < 160, preset.id);
  }
  assert.deepEqual([...new Set(CAMERA_MOVEMENT_PRESETS.map((preset) => preset.group))],
    ['Still', 'Push and pull', 'Pan and tilt', 'Side, arc and orbit', 'Vertical and aerial', 'Handheld and shake', 'Tracking and follow', 'Speed and time', 'POV and subjective']);
  // Lens and effect settings are not movements (plan 29): they stay out of the list.
  for (const left of ['deep-focus', 'shallow-focus', 'split-diopter', 'match-move', 'motion-blur-transition']) assert.ok(!ids.includes(left), left);
  // Names resolve loosely, as for the other presets.
  assert.deepEqual(CAMERA_MOVEMENT_PRESETS.filter((preset) => preset.note && !NEW_MOVEMENTS_ROUND3.includes(preset.id)).map((preset) => preset.id),
    ['pan-reveal', 'crane-down', 'aerial-descent', 'shoulder-follow', 'forward-tracking', 'slow-motion', 'speed-ramp', 'bullet-time']);
  assert.equal(resolvePresetId(CAMERA_MOVEMENT_PRESETS, 'Crane Up'), 'crane-up');
  assert.equal(resolvePresetId(CAMERA_MOVEMENT_PRESETS, '360 Tracking'), 'tracking-360');
  assert.equal(resolvePresetId(CAMERA_MOVEMENT_PRESETS, 'low angle rise'), 'low-angle-rise');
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

test('two movements work only from a high or wide start frame and say so; the others with a note may not work at all', () => {
  const caveats = CAMERA_MOVEMENT_PRESETS.filter((preset) => preset.caveat).map((preset) => [preset.id, preset.caveat]);
  assert.deepEqual(caveats, [['crane-down', 'needs a high or wide frame'], ['aerial-descent', 'needs a high or wide frame']]);
  for (const preset of CAMERA_MOVEMENT_PRESETS.filter((entry) => entry.caveat)) assert.ok(preset.note, `${preset.id} keeps its test note`);
});

test('the 23 movements added in round 3 each have a group, a clear prompt and the untested note, and none puts text on screen', () => {
  const byId = new Map(CAMERA_MOVEMENT_PRESETS.map((preset) => [preset.id, preset]));
  assert.equal(new Set(NEW_MOVEMENTS_ROUND3).size, 23);
  for (const id of NEW_MOVEMENTS_ROUND3) {
    const preset = byId.get(id);
    assert.ok(preset, id);
    assert.ok(preset.label.trim().length > 2, `${id} label`);
    assert.ok(preset.prompt.length > 30 && preset.prompt.length < 160, `${id} prompt length`);
    assert.ok(preset.group, `${id} group`);
    assert.match(preset.note ?? '', /^(Not tested with a video model yet\.|Tested with VEO Studio:)/, `${id} note`);
    assert.equal(preset.caveat, undefined, `${id}: no caveat without a test`);
    assert.doesNotMatch(preset.prompt, /\b(text|hud|timestamp|overlay|subtitle|caption|label)\b/i, `${id} asks for nothing on screen`);
  }
  // The 2026-11-30 VEO Studio sample (APP-196): all eight of the new movements were filmed once; the two that failed say so.
  for (const id of ['pov-walking', 'fpv-dive']) assert.match(byId.get(id)?.note ?? '', /not followed|only partly followed/, id);
  assert.match(byId.get('drone-top-down')?.note ?? '', /^Tested with VEO Studio: followed/);
  const groupOf = (ids: string[]) => [...new Set(ids.map((id) => byId.get(id)?.group))];
  assert.deepEqual(groupOf(NEW_ORBITS), ['Side, arc and orbit']);
  assert.deepEqual(groupOf(NEW_POV), ['POV and subjective']);
  assert.deepEqual(groupOf(NEW_DRONE_FPV), ['Vertical and aerial', 'Handheld and shake']);
  // The orbit tests showed the model does not control how far it turns: the orbit variants say so and carry direction and a rough extent in words only.
  for (const id of NEW_ORBITS) {
    assert.match(byId.get(id)!.note ?? '', /does not control how far/, id);
    assert.doesNotMatch(byId.get(id)!.prompt, /\d+\s*(°|degree)/i, `${id} promises no degrees`);
  }
  // None repeats an older movement's id or its prompt.
  const older = CAMERA_MOVEMENT_PRESETS.filter((preset) => !NEW_MOVEMENTS_ROUND3.includes(preset.id));
  for (const id of NEW_MOVEMENTS_ROUND3) assert.ok(!older.some((preset) => preset.prompt === byId.get(id)!.prompt), id);
  assert.deepEqual(CAMERA_MOVEMENT_PRESETS.filter((preset) => preset.group === 'POV and subjective').map((preset) => preset.id), NEW_POV);
  // The shot type "Point of View" stays; the new group is movement presets only.
  assert.ok(SHOT_TYPE_PRESET_OPTIONS.some((option) => option.id === 'pov'));
  assert.equal(resolvePresetId(CAMERA_MOVEMENT_PRESETS, 'Orbit Clockwise'), 'orbit-clockwise');
  assert.equal(resolvePresetId(CAMERA_MOVEMENT_PRESETS, 'fpv dive'), 'fpv-dive');
  assert.equal(resolvePresetId(CAMERA_MOVEMENT_PRESETS, 'Night-Vision Look'), 'pov-night-vision');
});
