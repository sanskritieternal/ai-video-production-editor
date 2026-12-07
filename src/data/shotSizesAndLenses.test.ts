// APP-185 (more shot sizes and types, camera-height angles, a top-down angle) and APP-192 (more lenses).
// The pickers read their lists from files that import pictures, so the lists are read here as text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { checkProject, type CheckContext, type ProjectFiles } from '../scriptgen/checker/core.ts';
import { createProjectAgentExecutor, upsertShots, type ProjectAgentState } from '../services/projectAgentTools.ts';
import { CAMERA_PROMPTS, LENS_PROMPTS, LIGHTING_PROMPTS, SHOT_TYPE_PROMPTS } from './promptPhrases.ts';
import { CAMERA_MOVEMENT_PRESETS, LENS_PRESET_OPTIONS, normalizeShotPresetFields, resolvePresetId, SHOT_TYPE_PRESET_OPTIONS } from './shotPresetIds.ts';

// The libraries read their words from promptPhrases.ts (L-07); the words are put back into the text here so the checks below still compare real phrases.
const PHRASES: Record<string, Record<string, string>> = { SHOT_TYPE_PROMPTS, LIGHTING_PROMPTS, CAMERA_PROMPTS, LENS_PROMPTS };
const withPhrases = (source: string) => source.replace(/\b(SHOT_TYPE_PROMPTS|LIGHTING_PROMPTS|CAMERA_PROMPTS|LENS_PROMPTS)\["([^"]+)"\]/g, (_all, map: string, id: string) => `'${(PHRASES[map][id] ?? '').replace(/'/g, "\\'")}'`);
const read = (path: string) => withPhrases(readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n'));
const text = (single: string | undefined, double: string | undefined) => (single ?? double ?? '').replace(/\\'/g, "'");
const QUOTED = `(?:'((?:\\\\'|[^'])*)'|"([^"]*)")`;

const NEW_SHOT_TYPES = [
  'medium_closeup', 'big_closeup', 'medium_long', 'two_shot', 'group', 'profile', 'insert', 'reaction', 'environmental_portrait',
  'frame_within_frame', 'dirty_single', 'knee_level', 'waist_level',
];
const OLD_SHOT_TYPES = [
  'closeup', 'extreme_closeup', 'medium', 'full_body', 'ots', 'wide', 'extreme_wide', 'low_angle', 'overhead', 'b_roll', 'cowboy', 'pov', 'dutch',
  'high_angle', 'rack_focus', 'dolly_zoom', 'tracking', 'panning', 'tilt', 'establishing',
];
const NEW_LENSES = [
  { id: '20mm', label: '20mm Wide' }, { id: '28mm', label: '28mm Wide' }, { id: '40mm', label: '40mm' }, { id: '65mm', label: '65mm' },
  { id: '70mm', label: '70mm' }, { id: 'macro-100', label: '100mm Macro' }, { id: '200mm', label: '200mm Telephoto' },
  { id: 'fisheye-8', label: '8mm Fisheye' },
];
const OLD_LENSES = ['auto', '14mm', '24mm', '35mm', '50mm', '85mm', '135mm', 'anamorphic-40', 'tilt-shift-45', 'probe-24', 'vintage-58'];

const shotTypeEntries = () => [...read('./shotTypeData.ts').matchAll(new RegExp(`id:\\s*'([^']+)',\\s*label:\\s*${QUOTED},\\s*prompt:\\s*${QUOTED},`, 'g'))]
  .map(([, id, labelS, labelD, promptS, promptD]) => ({ id, label: text(labelS, labelD), prompt: text(promptS, promptD) }));

const lensEntries = (source: string, from: string) => {
  const start = source.indexOf(from);
  assert.ok(start >= 0, from);
  return [...source.slice(start, source.indexOf('\n];', start)).matchAll(new RegExp(`id:\\s*'([^']+)',\\s*label:\\s*'([^']+)',\\s*prompt:\\s*'([^']*)'`, 'g'))]
    .map(([, id, label, prompt]) => ({ id, label, prompt }));
};

const hubWithPhases = () => {
  const dir = new URL('../workspaces/project-hub/', import.meta.url);
  const files = [new URL('../workspaces/ProjectHubWorkspace.tsx', import.meta.url), ...readdirSync(dir).filter((name) => /Phase\.tsx$/.test(name)).map((name) => new URL(name, dir))];
  return files.map((url) => readFileSync(url, 'utf8').replace(/\r\n/g, '\n')).join('\n');
};
test('the shot-type picker has every old id, every new id once, a label and a prompt each, and matches the shared list', () => {
  const entries = shotTypeEntries();
  const ids = entries.map((entry) => entry.id);
  assert.equal(entries.length, 34, '21 old types plus 13 new');
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  assert.equal(new Set(entries.map((entry) => entry.label)).size, entries.length, 'labels are unique');
  for (const id of [...OLD_SHOT_TYPES, 'worms_eye', ...NEW_SHOT_TYPES]) assert.ok(ids.includes(id), id);
  for (const entry of entries) {
    assert.match(entry.id, /^[a-z]+(_[a-z]+)*$/, entry.id);
    assert.ok(entry.label.length > 2, entry.id);
    assert.ok(entry.prompt.length > 30 && entry.prompt.length < 200, `${entry.id} prompt length`);
  }
  assert.deepEqual(SHOT_TYPE_PRESET_OPTIONS, entries.map(({ id, label }) => ({ id, label })), 'same ids, labels and order as the shared list');
  // The old prompts did not change.
  assert.equal(entries.find((entry) => entry.id === 'cowboy')?.prompt, 'cowboy shot, mid-thigh up framing, american western composition, confident stance');
  // A new type is told apart from its neighbours by its own words.
  for (const [id, words] of Object.entries({
    medium_closeup: /chest-up/, big_closeup: /forehead to chin/, medium_long: /knee-up/, two_shot: /two characters/, group: /several characters/,
    profile: /side view/, insert: /cut-in/, reaction: /off-screen/, environmental_portrait: /surroundings/, frame_within_frame: /doorway/,
    dirty_single: /foreground obstruction/, knee_level: /knee-height/, waist_level: /waist-height/,
  })) assert.match(entries.find((entry) => entry.id === id)?.prompt ?? '', words, id);
});

test('the new shot types each have a picture file (APP-199) and both pickers still cope with a preset that has none', () => {
  const source = read('./shotTypeData.ts');
  for (const id of NEW_SHOT_TYPES) {
    const file = `shot-${id.replace(/_/g, '-')}.jpg`;
    assert.match(source, new RegExp(`id: '${id}',[^{}]*?image: shot[A-Za-z]+,`, 's'), `${id} has a picture`);
    assert.ok(source.includes(`'../assets/visuals/${file}'`), `${id} imports ${file}`);
    assert.ok(existsSync(new URL(`../assets/visuals/${file}`, import.meta.url)), `${file} exists`);
    assert.ok(statSync(new URL(`../assets/visuals/${file}`, import.meta.url)).size < 400 * 1024, `${file} is small`);
  }
  // The picker grid shows a "No Image" tile for a preset without a picture, and the selected-type card does not render an empty img.
  assert.match(read('../components/SelectionModal.tsx'), /preset\.image \?/);
  assert.match(read('../components/ShotTypeSelection.tsx'), /selectedPreset\.image \?/);
});

test('the lens lists agree: shared list, image-generation picker and Project Hub, new ids once each, old ids still there', () => {
  const shared = LENS_PRESET_OPTIONS.map((option) => option.id);
  assert.equal(new Set(shared).size, shared.length);
  for (const id of OLD_LENSES) assert.ok(shared.includes(id), id);
  for (const { id, label } of NEW_LENSES) assert.deepEqual(LENS_PRESET_OPTIONS.find((option) => option.id === id), { id, label });
  const camera = lensEntries(read('./cameraData.ts'), 'export const LENS_PRESETS: LensPreset[] = [');
  const hub = lensEntries(read('../workspaces/project-hub/cameraPresets.ts'), 'const LENS_PRESETS_BUILT_IN: LensPreset[] = [');
  assert.deepEqual(camera.map((entry) => entry.id), shared, 'cameraData.ts has the same ids in the same order');
  assert.deepEqual(hub.map((entry) => entry.id), shared, 'the hub has the same ids in the same order');
  for (const list of [camera, hub]) {
    for (const entry of list.filter((item) => item.id !== 'auto')) {
      assert.ok(entry.label && entry.prompt.length > 20, entry.id);
      const mm = entry.id === 'macro-100' ? '100mm' : /^\d+mm$/.test(entry.id) ? entry.id : null;
      if (mm) assert.ok(entry.prompt.startsWith(mm), `${entry.id} prompt names its focal length`);
    }
    assert.equal(list.find((entry) => entry.id === '135mm')?.prompt, '135mm telephoto lens, compressed perspective', 'old prompts did not change');
  }
  assert.deepEqual(camera.map((entry) => entry.prompt), hub.map((entry) => entry.prompt), 'both pickers send the same text');
  assert.deepEqual(LENS_PRESET_OPTIONS.map((option) => option.label).filter((label, index, all) => all.indexOf(label) !== index), [], 'labels are unique');
});

test('every new lens has its own picture in the image-generation picker and the hub chips (APP-199), and the hub chip still tolerates none', () => {
  const camera = read('./cameraData.ts');
  const hubSource = read('../workspaces/project-hub/cameraPresets.ts');
  for (const { id } of NEW_LENSES) {
    assert.match(camera, new RegExp(`id: '${id}',[^\\n]*image: lens[A-Za-z0-9]+,`), id);
    assert.doesNotMatch(camera, new RegExp(`id: '${id}',[^\\n]*image: defaultLens,`), `${id} no longer uses the generic picture`);
    assert.match(hubSource, new RegExp(`\\{ id: '${id}', label: '[^']*', prompt: '[^']*', image: lens[A-Za-z0-9]+ \\},`), `${id} chip has a picture`);
    assert.ok(existsSync(new URL(`../assets/lenses/${id}.jpg`, import.meta.url)), `${id}.jpg exists`);
  }
  assert.match(hubSource, /type LensPreset = \{[^}]*image\?: string/);
  const hub = hubWithPhases();
  assert.match(hub, /\{preset\.image && \(/);
});

test('old ids and names still resolve, and the new ones resolve by id, by name and loosely', () => {
  for (const id of OLD_LENSES) assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, id), id);
  assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, '24mm Wide'), '24mm');
  assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, '135mm Telephoto'), '135mm');
  assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, '40mm Anamorphic 2x'), 'anamorphic-40');
  assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, '40mm'), '40mm', 'the plain 40mm is not the anamorphic one');
  assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, '100mm Macro'), 'macro-100');
  assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, '100mm macro'), 'macro-100');
  assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, '200mm telephoto'), '200mm');
  assert.equal(resolvePresetId(LENS_PRESET_OPTIONS, '300mm'), undefined, 'no lens beyond 200mm');
  for (const id of OLD_SHOT_TYPES) assert.equal(resolvePresetId(SHOT_TYPE_PRESET_OPTIONS, id), id);
  assert.equal(resolvePresetId(SHOT_TYPE_PRESET_OPTIONS, 'Medium Close-Up'), 'medium_closeup');
  assert.equal(resolvePresetId(SHOT_TYPE_PRESET_OPTIONS, 'two shot'), 'two_shot');
  assert.equal(resolvePresetId(SHOT_TYPE_PRESET_OPTIONS, "Worm's Eye View"), 'worms_eye');
  assert.equal(resolvePresetId(SHOT_TYPE_PRESET_OPTIONS, 'Close Up'), 'closeup', 'Medium Close-Up did not take over Close Up');
  assert.equal(normalizeShotPresetFields({ lensPresetId: '70mm' }).patch.lensPresetId, '70mm');
});

test('the Project Hub reads the new shot types from loose names and the angle chips have the new entries', () => {
  assert.match(read('../workspaces/project-hub/shotPresetAliases.ts'), /from '\.\.\/\.\.\/data\/shotPresetNames'/, 'the Hub reads the shared alias maps');
  const aliases = read('./shotPresetNames.ts');
  for (const alias of ['medium_close_up', 'mcu', 'big_close_up', 'bcu', 'medium_long_shot', 'group_shot', 'profile_shot', 'insert_shot', 'reaction_shot', 'dirty_single_shot']) {
    assert.match(aliases, new RegExp(`\\n    ${alias}: '`), alias);
  }
  const angles = read('../workspaces/project-hub/anglePresets.ts');
  const block = angles.slice(angles.indexOf('const STORYBOARD_ANGLE_PRESETS'), angles.indexOf('const CHARACTER_ANGLE_PRESETS'));
  const presets = [...block.matchAll(/id: '([^']+)', label: '([^']+)', yaw: (-?\d+), pitch: (-?\d+)/g)].map(([, id, , yaw, pitch]) => ({ id, yaw: Number(yaw), pitch: Number(pitch) }));
  assert.deepEqual(presets.map((preset) => preset.id), ['front', 'side', 'back', 'top', 'above-eye', 'below-eye', 'top-down']);
  assert.deepEqual(presets.find((preset) => preset.id === 'top'), { id: 'top', yaw: 0, pitch: 45 }, 'the old Top is unchanged');
  assert.deepEqual(presets.find((preset) => preset.id === 'top-down'), { id: 'top-down', yaw: 0, pitch: 90 });
  assert.deepEqual(presets.find((preset) => preset.id === 'above-eye'), { id: 'above-eye', yaw: 0, pitch: 10 });
  assert.deepEqual(presets.find((preset) => preset.id === 'below-eye'), { id: 'below-eye', yaw: 0, pitch: -10 });
});

test('the agent tools list every new id and store a lens written by its name', async () => {
  const state: ProjectAgentState = {
    storyBible: { logline: '', characters: [], plotBeats: '', script: '', productionGuidelines: '' },
    references: [], shotPrompts: [], sceneWall: null, projectPath: null, projectName: 'Test', activePhase: 'script', activeWorkspace: 'PROJECT',
  };
  const executor = createProjectAgentExecutor({
    getState: () => state,
    setStoryBible: () => undefined,
    setReferences: (update) => { state.references = update(state.references); },
    setShotPrompts: (update) => { state.shotPrompts = update(state.shotPrompts); },
    setSceneWall: () => undefined,
    openPhase: async () => undefined,
    automation: async () => ({} as any),
    settle: async () => undefined,
    saveProject: async () => ({ folderPath: '/tmp/x', savedAt: 'now', name: 'Test' }),
    saveProjectAs: async () => ({ folderPath: '/tmp/y', savedAt: 'now', name: 'Test' }),
    newProject: async () => undefined,
    openProject: async () => undefined,
    loadImage: async () => ({ base64: '', mimeType: 'image/jpeg' }),
  });
  const presets = await executor.project_list_presets({}) as any;
  const shotTypes = presets.shotTypePresetId.map((row: { id: string }) => row.id);
  for (const id of [...OLD_SHOT_TYPES, ...NEW_SHOT_TYPES]) assert.ok(shotTypes.includes(id), id);
  const lenses = presets.lensPresetId.map((row: { id: string }) => row.id);
  for (const id of [...OLD_LENSES, ...NEW_LENSES.map((lens) => lens.id)]) assert.ok(lenses.includes(id), id);
  const result = upsertShots([], [{ shot: 1, prompt: 'Macro of a dewdrop', lensPresetId: '100mm Macro', shotTypePresetId: 'insert' }, { shot: 2, prompt: 'Two friends', lensPresetId: '28mm Wide', shotTypePresetId: 'two_shot' }], false);
  assert.equal(result.shots[0].lensPresetId, 'macro-100');
  assert.equal(result.shots[0].shotTypePresetId, 'insert');
  assert.equal(result.shots[1].lensPresetId, '28mm');
  assert.deepEqual(result.warnings, []);
  const moves = presets.cameraMovementPreset.map((row: { id: string }) => row.id);
  for (const id of ['orbit-clockwise', 'orbit-counter-clockwise', 'fpv-dive', 'drone-top-down', 'pov-walking', 'pov-dashcam']) assert.ok(moves.includes(id), id);
  assert.equal(moves.length, CAMERA_MOVEMENT_PRESETS.length);
  assert.equal(upsertShots([], [{ shot: 1, prompt: 'A dive', cameraMovementPreset: 'FPV Dive', lensPresetId: '8mm Fisheye' }], false).shots[0].cameraMovementPreset, 'fpv-dive');
});

test('the script generator checker accepts every new shot type and lens id, and still rejects an unknown one', () => {
  const library = JSON.parse(read('../scriptgen/checker/fixtures/library.json')) as { nicheIds: string[]; structures: CheckContext['structures']; frameMinSeconds: number };
  const ctx: CheckContext = { nicheIds: library.nicheIds, structures: library.structures, frameMinSeconds: library.frameMinSeconds };
  const load = (): Record<string, string> => {
    const files: Record<string, string> = {};
    for (const [key, name] of Object.entries({ brief: '1_Brief.md', research: '2_Research.md', bible: '3_Production_Bible.md', script: '4_Script.txt', shots: '5_Shots.md', youtube: '6_YouTube.md' })) {
      try { files[key] = read(`../scriptgen/checker/fixtures/makar/${name}`); } catch { /* a project may lack a file */ }
    }
    return files;
  };
  const with_ = (shotType: string, lens: string) => {
    const files = load();
    files.shots = files.shots.replace('shotTypePresetId:\n', `shotTypePresetId: ${shotType}\n`).replace('lensPresetId: 24mm\n', `lensPresetId: ${lens}\n`);
    return checkProject(files as ProjectFiles, ctx);
  };
  const presetProblems = (result: { errors: string[]; warnings: string[] }) => [...result.errors, ...result.warnings].filter((line) => /shotTypePresetId|lensPresetId/.test(line));
  assert.deepEqual(presetProblems(with_('', '24mm')), [], 'the unchanged project is clean for these fields');
  for (const id of NEW_SHOT_TYPES) assert.deepEqual(presetProblems(with_(id, '24mm')), [], id);
  for (const { id } of NEW_LENSES) assert.deepEqual(presetProblems(with_('closeup', id)), [], id);
  // Every movement in the shared list, the round 3 ones included, passes the movement check; an invented one does not.
  const moveProblems = (id: string) => { const files = load(); files.shots = files.shots.replace('cameraMovementPreset: tilt-up\n', `cameraMovementPreset: ${id}\n`); const result = checkProject(files as ProjectFiles, ctx); return [...result.errors, ...result.warnings].filter((line) => /cameraMovementPreset/.test(line)); };
  for (const preset of CAMERA_MOVEMENT_PRESETS) assert.deepEqual(moveProblems(preset.id), [], preset.id);
  assert.equal(moveProblems('orbit-clockwise-360').length, 1);
  assert.match(presetProblems(with_('', '300mm')).join('\n'), /lensPresetId '300mm' is not in PRESET_IDS.md/);
  assert.match(presetProblems(with_('', '100mm Macro')).join('\n'), /is the label; write the id 'macro-100'/);
  assert.match(presetProblems(with_('Two-Shot', '24mm')).join('\n'), /is the label; write the id 'two_shot'/);
});
