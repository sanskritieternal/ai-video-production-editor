import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CUSTOM_MOVEMENTS_STORAGE_KEY, addCustomMovement, isCustomMovementId, loadCustomMovements, makeCustomMovementId, mergedMovementPresets,
  removeCustomMovement, resolveMovementPreset, saveCustomMovements, validateCustomMovement, type StorageLike,
} from './customMovements.ts';
import { applyCameraMovementToPrompt, cameraMovementLine } from './cameraMovementPrompt.ts';
import { CAMERA_MOVEMENT_PRESETS, normalizeShotPresetFields } from '../data/shotPresetIds.ts';

const memory = (): StorageLike => {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};
const broken: StorageLike = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); } };

test('add, load and remove round trip', () => {
  const s = memory();
  const a = addCustomMovement('  Slow  creep ', ' camera creeps forward   slowly ', s);
  assert.ok(a.ok);
  if (!a.ok) return;
  assert.equal(a.movement.label, 'Slow creep');
  assert.equal(a.movement.prompt, 'camera creeps forward slowly');
  assert.deepEqual(loadCustomMovements(s), [a.movement]);
  assert.deepEqual(removeCustomMovement(a.movement.id, s), []);
  assert.deepEqual(loadCustomMovements(s), []);
});

test('ids are well formed, unique and never a built-in id', () => {
  const s = memory();
  const ids = ['Dolly In', 'Dolly In!', 'dolly in?', '???'].map((label, i) => {
    const r = addCustomMovement(`${label}${i}`, 'x', s);
    assert.ok(r.ok);
    return r.ok ? r.movement.id : '';
  });
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.match(id, /^custom-movement-[a-z0-9-]+-\d+$/);
    assert.ok(!CAMERA_MOVEMENT_PRESETS.some((p) => p.id === id));
    assert.ok(isCustomMovementId(id));
  }
  const first = loadCustomMovements(s)[0];
  assert.ok(makeCustomMovementId(first.label, [first]).endsWith('-2'));
});

test('an id stays the same after another movement is removed', () => {
  const s = memory();
  const a = addCustomMovement('One', 'p1', s);
  const b = addCustomMovement('Two', 'p2', s);
  assert.ok(a.ok && b.ok);
  if (!a.ok || !b.ok) return;
  removeCustomMovement(a.movement.id, s);
  assert.equal(loadCustomMovements(s)[0].id, b.movement.id);
  const c = addCustomMovement('Three', 'p3', s);
  assert.ok(c.ok);
  if (c.ok) assert.notEqual(c.movement.id, b.movement.id);
});

test('validation: empty, too long, duplicate ignoring case', () => {
  const existing = [{ id: 'custom-movement-a-1', label: 'Creep', prompt: 'p' }];
  assert.equal(validateCustomMovement('', 'p', existing).ok, false);
  assert.equal(validateCustomMovement('  ', 'p', existing).ok, false);
  assert.equal(validateCustomMovement('Name', '   ', existing).ok, false);
  assert.equal(validateCustomMovement('x'.repeat(41), 'p', existing).ok, false);
  assert.equal(validateCustomMovement('x'.repeat(40), 'p', existing).ok, true);
  assert.equal(validateCustomMovement('Name', 'y'.repeat(161), existing).ok, false);
  assert.equal(validateCustomMovement('Name', 'y'.repeat(160), existing).ok, true);
  assert.equal(validateCustomMovement('CREEP', 'p', existing).ok, false);
  assert.equal(validateCustomMovement('Other', 'p', existing).ok, true);
});

test('failing storage never throws', () => {
  assert.deepEqual(loadCustomMovements(broken), []);
  assert.deepEqual(loadCustomMovements(null), []);
  assert.equal(saveCustomMovements([], broken), false);
  assert.equal(addCustomMovement('A', 'b', broken).ok, false);
  assert.deepEqual(removeCustomMovement('custom-movement-a-1', broken), []);
});

test('malformed stored data is dropped', () => {
  const s = memory();
  s.setItem(CUSTOM_MOVEMENTS_STORAGE_KEY, 'not json');
  assert.deepEqual(loadCustomMovements(s), []);
  s.setItem(CUSTOM_MOVEMENTS_STORAGE_KEY, JSON.stringify({ a: 1 }));
  assert.deepEqual(loadCustomMovements(s), []);
  s.setItem(CUSTOM_MOVEMENTS_STORAGE_KEY, JSON.stringify([
    { id: 'dolly-in', label: 'Fake', prompt: 'p' }, { id: 'custom-movement-ok-1', label: 'Ok', prompt: 'p' },
    { id: 'custom-movement-ok-1', label: 'Dup', prompt: 'p' }, { id: 'custom-movement-e-1', label: '', prompt: 'p' }, null, 5,
  ]));
  assert.deepEqual(loadCustomMovements(s), [{ id: 'custom-movement-ok-1', label: 'Ok', prompt: 'p' }]);
});

test('merged list: built-ins first, then My movements; ids resolve', () => {
  const custom = [{ id: 'custom-movement-creep-1', label: 'Creep', prompt: 'creeps' }];
  const merged = mergedMovementPresets(CAMERA_MOVEMENT_PRESETS, custom);
  assert.equal(merged.length, CAMERA_MOVEMENT_PRESETS.length + 1);
  assert.deepEqual(merged.slice(0, CAMERA_MOVEMENT_PRESETS.length), CAMERA_MOVEMENT_PRESETS);
  assert.equal(merged[merged.length - 1].group, 'My movements');
  assert.equal(resolveMovementPreset('custom-movement-creep-1', merged)?.prompt, 'creeps');
  assert.equal(resolveMovementPreset('dolly-in', merged)?.label, 'Dolly In');
  assert.equal(resolveMovementPreset('custom-movement-gone-1', merged), undefined);
  assert.equal(resolveMovementPreset(undefined, merged), undefined);
});

test('choosing a custom movement replaces the old line, and an old custom line is stripped too', () => {
  const custom = [{ id: 'custom-movement-creep-1', label: 'Creep', prompt: 'camera creeps forward' }];
  const merged = mergedMovementPresets(CAMERA_MOVEMENT_PRESETS, custom);
  const dolly = CAMERA_MOVEMENT_PRESETS.find((p) => p.id === 'dolly-in')!.prompt;
  const withCustom = applyCameraMovementToPrompt('A woman walks.', 'camera creeps forward', merged);
  assert.equal(withCustom, `A woman walks.\n${cameraMovementLine('camera creeps forward')}`);
  assert.equal(applyCameraMovementToPrompt(withCustom, dolly, merged), `A woman walks.\n${cameraMovementLine(dolly)}`);
  assert.equal(applyCameraMovementToPrompt(withCustom, '', merged), 'A woman walks.');
});

test('a custom id is kept by the preset normaliser (package importer and agent tools), not turned into none', () => {
  const r = normalizeShotPresetFields({ cameraMovementPreset: 'custom-movement-creep-1' });
  assert.equal(r.patch.cameraMovementPreset, 'custom-movement-creep-1');
  assert.deepEqual(r.unknown, []);
  assert.equal(normalizeShotPresetFields({ cameraMovementPreset: 'custom-movement-' }).unknown.length, 1);
  assert.equal(normalizeShotPresetFields({ lensPresetId: 'custom-movement-creep-1' }).unknown.length, 1);
  assert.equal(normalizeShotPresetFields({ cameraMovementPreset: 'no-such-move' }).unknown.length, 1);
});
