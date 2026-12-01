import test from 'node:test';
import assert from 'node:assert/strict';
import { CINEMATIC_PRESETS, GENRE_STARTERS, GENRE_STARTER_GROUPS, findCinematicPreset, matchGenreIds } from './cinematicPresets.ts';
import { CAMERA_MOVEMENT_PRESETS, LENS_PRESET_OPTIONS, SHOT_TYPE_PRESET_OPTIONS } from './shotPresetIds.ts';
import { WORLD_GENRE_GROUPS } from './worldChipLists.ts';

const all = [...CINEMATIC_PRESETS, ...GENRE_STARTERS];

test('every id resolves to a preset the editor has', () => {
  for (const preset of all) {
    assert.ok(SHOT_TYPE_PRESET_OPTIONS.some((o) => o.id === preset.shotTypePresetId), `${preset.id}: shot type ${preset.shotTypePresetId}`);
    assert.ok(CAMERA_MOVEMENT_PRESETS.some((o) => o.id === preset.cameraMovementPreset), `${preset.id}: movement ${preset.cameraMovementPreset}`);
    if (preset.lensPresetId) assert.ok(LENS_PRESET_OPTIONS.some((o) => o.id === preset.lensPresetId), `${preset.id}: lens ${preset.lensPresetId}`);
  }
});

test('ids are unique and labels, notes and groups are filled', () => {
  assert.equal(new Set(all.map((p) => p.id)).size, all.length);
  for (const preset of all) {
    assert.ok(preset.label.trim() && preset.note.trim() && preset.group.trim(), preset.id);
  }
  assert.ok(CINEMATIC_PRESETS.length >= 26 && GENRE_STARTERS.length >= 24);
});

test('no preset uses a movement the live tests found weak, unless its note says so', () => {
  for (const preset of all) {
    const movement = CAMERA_MOVEMENT_PRESETS.find((m) => m.id === preset.cameraMovementPreset);
    if (movement?.caveat || movement?.note) assert.match(preset.note, /may not work|may barely|may need a retry/i, preset.id);
  }
});

test('every genre starter group has three starters and a known chip group', () => {
  for (const group of GENRE_STARTER_GROUPS) {
    assert.equal(GENRE_STARTERS.filter((s) => s.genreId === group.genreId).length, 3, group.genreId);
    for (const name of group.chipGroups) assert.ok(WORLD_GENRE_GROUPS.some((g) => g.label === name), name);
  }
});

test('genre matching by chip name and by keyword', () => {
  assert.deepEqual(matchGenreIds('Dark fantasy'), ['fantasy']);
  assert.ok(matchGenreIds('Cyberpunk, Noir crime').includes('scifi'));
  assert.ok(matchGenreIds('Cyberpunk, Noir crime').includes('noir'));
  assert.ok(matchGenreIds('Folk horror').includes('horror'));
  assert.deepEqual(matchGenreIds(''), []);
  assert.deepEqual(matchGenreIds(undefined), []);
});

test('findCinematicPreset finds presets and starters', () => {
  assert.equal(findCinematicPreset('power-reveal')?.cameraMovementPreset, 'dolly-in');
  assert.equal(findCinematicPreset('horror-corridor')?.cameraMovementPreset, 'dolly-in');
  assert.equal(findCinematicPreset('nope'), undefined);
});

test('no starter asks for a transformation or for text to be read (plan 41 "Do not add", APP-203)', () => {
  for (const starter of GENRE_STARTERS) {
    assert.ok(!/transform/i.test(`${starter.id} ${starter.label} ${starter.note}`), starter.id);
    assert.ok(!/can be read|to read|readable/i.test(starter.note), starter.id);
  }
});
