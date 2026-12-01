import assert from 'node:assert/strict';
import test from 'node:test';
import { addCustomLens, lensCardInfo, restoredLensId, loadCustomLenses, mergedLensPresets, removeCustomLens, validateCustomLens, CUSTOM_LENSES_STORAGE_KEY } from './customLenses.ts';
import { importProjectCustomCamera, sameCustomCamera, usedCustomCamera } from './projectCustomCamera.ts';
import { addCustomMovement, loadCustomMovements, type StorageLike } from './customMovements.ts';

const memory = (): StorageLike & { map: Map<string, string> } => {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => { map.set(k, v); } };
};

test('a lens is saved with a name and prompt, and comes back after loading (APP-195)', () => {
  const store = memory();
  const added = addCustomLens('  My soft   portrait ', 'soft 75mm look, creamy background', ['50mm'], store);
  assert.ok(added.ok);
  const list = loadCustomLenses(store);
  assert.equal(list.length, 1);
  assert.equal(list[0].label, 'My soft portrait');
  assert.match(list[0].id, /^custom-lens-my-soft-portrait-1$/);
});

test('empty fields, too long text and repeated names are refused, also a built-in name', () => {
  const store = memory();
  assert.equal(validateCustomLens('', 'x', []).ok, false);
  assert.equal(validateCustomLens('x', '', []).ok, false);
  assert.equal(validateCustomLens('a'.repeat(41), 'x', []).ok, false);
  assert.equal(validateCustomLens('x', 'a'.repeat(161), []).ok, false);
  assert.ok(addCustomLens('Mine', 'a lens', [], store).ok);
  assert.equal(addCustomLens('mine', 'another', [], store).ok, false);
  assert.equal(addCustomLens('50mm', 'my fifty', ['50mm'], store).ok, false);
});

test('malformed stored data is dropped, a failing storage gives an empty list, and removing works', () => {
  const store = memory();
  store.map.set(CUSTOM_LENSES_STORAGE_KEY, JSON.stringify([{ id: 'custom-lens-a-1', label: 'A', prompt: 'p' }, { id: 'wrong', label: 'B', prompt: 'p' }, { id: 'custom-lens-c-1', label: '', prompt: 'p' }, 7, null]));
  assert.deepEqual(loadCustomLenses(store).map((item) => item.id), ['custom-lens-a-1']);
  store.map.set(CUSTOM_LENSES_STORAGE_KEY, 'not json');
  assert.deepEqual(loadCustomLenses(store), []);
  assert.deepEqual(loadCustomLenses(null), []);
  const fresh = memory();
  const one = addCustomLens('One', 'prompt', [], fresh);
  assert.ok(one.ok && removeCustomLens(one.lens.id, fresh).length === 0);
});

test('saved lenses come after the built-in ones', () => {
  const merged = mergedLensPresets([{ id: 'auto', label: 'Auto', prompt: '' }], [{ id: 'custom-lens-a-1', label: 'A', prompt: 'p' }]);
  assert.deepEqual(merged.map((item) => item.id), ['auto', 'custom-lens-a-1']);
});

test('a project keeps only the saved movements and lenses its shots use (APP-195)', () => {
  const movements = [{ id: 'custom-movement-a-1', label: 'A', prompt: 'pa' }, { id: 'custom-movement-b-1', label: 'B', prompt: 'pb' }];
  const lenses = [{ id: 'custom-lens-x-1', label: 'X', prompt: 'px' }, { id: 'custom-lens-y-1', label: 'Y', prompt: 'py' }];
  const used = usedCustomCamera([{ cameraMovementPreset: 'custom-movement-a-1', lensPresetId: '50mm' }, { cameraMovementPreset: 'pan-left', cameraMovementPreset2: 'custom-movement-a-1', lensPresetId: 'custom-lens-y-1' }], movements, lenses);
  assert.deepEqual(used.movements.map((item) => item.id), ['custom-movement-a-1']);
  assert.deepEqual(used.lenses.map((item) => item.id), ['custom-lens-y-1']);
  assert.deepEqual(usedCustomCamera([{ cameraMovementPreset: 'pan-left' }], movements, lenses), { movements: [], lenses: [] });
});

test('opening a project on another computer adds what is missing and never overwrites what is there (APP-195)', () => {
  const store = memory();
  addCustomMovement('Mine', 'my own move', store);
  const mine = loadCustomMovements(store)[0];
  const saved = {
    movements: [{ id: mine.id, label: 'Other name', prompt: 'other text' }, { id: 'custom-movement-from-project-1', label: 'From project', prompt: 'project move' }, { id: 'bad', label: 'x', prompt: 'y' }],
    lenses: [{ id: 'custom-lens-from-project-1', label: 'From project', prompt: 'project lens' }],
  };
  assert.equal(importProjectCustomCamera(saved, store), 2);
  const after = loadCustomMovements(store);
  assert.deepEqual(after.map((item) => item.id), [mine.id, 'custom-movement-from-project-1']);
  assert.equal(after[0].prompt, 'my own move');
  assert.deepEqual(loadCustomLenses(store).map((item) => item.id), ['custom-lens-from-project-1']);
  assert.equal(importProjectCustomCamera(saved, store), 0);
  assert.equal(importProjectCustomCamera(undefined, store), 0);
});

test('two copies are the same when they hold the same entries, and a missing copy equals an empty one', () => {
  assert.ok(sameCustomCamera(undefined, { movements: [], lenses: [] }));
  assert.ok(sameCustomCamera({ movements: [{ id: 'custom-movement-a-1', label: 'A', prompt: 'p' }], lenses: [] }, { movements: [{ id: 'custom-movement-a-1', label: 'A', prompt: 'p' }] }));
  assert.equal(sameCustomCamera({ movements: [{ id: 'custom-movement-a-1', label: 'A', prompt: 'p' }], lenses: [] }, undefined), false);
});

test('a saved lens shows the generic picture, "My lens" and a dash; a built-in lens shows its own', () => {
  assert.deepEqual(lensCardInfo({}, 'generic.png'), { image: 'generic.png', type: 'My lens', focal: '-' });
  assert.deepEqual(lensCardInfo({ image: 'a.png', type: 'Anamorphic', focalLength: '40mm' }, 'generic.png'), { image: 'a.png', type: 'Anamorphic', focal: '40' });
});

test('a history entry whose saved lens was removed falls back to Auto', () => {
  const list = [{ id: 'auto' }, { id: 'custom-lens-a-1' }];
  assert.equal(restoredLensId('custom-lens-a-1', list), 'custom-lens-a-1');
  assert.equal(restoredLensId('custom-lens-gone-1', list), 'auto');
  assert.equal(restoredLensId(undefined, list), 'auto');
});
