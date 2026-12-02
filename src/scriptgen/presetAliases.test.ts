import assert from 'node:assert/strict';
import test from 'node:test';
import { aliasDraft, aliasDrafts, unknownPresetUses, withAlias } from './presetAliases.ts';
import { emptyDraft } from './shots.ts';

const draft = (patch: Record<string, string>) => ({ ...emptyDraft(), ...patch });

test('an alias replaces an unknown id with a real app id of the same field, and leaves real ids alone', () => {
  const aliases = { golden_hour: 'golden' };
  assert.equal(aliasDraft(draft({ lighting: 'golden_hour' }), aliases).lighting, 'golden');
  assert.equal(aliasDraft(draft({ lighting: 'studio' }), aliases).lighting, 'studio');
  const same = draft({ lighting: 'studio' });
  assert.equal(aliasDraft(same, aliases), same, 'nothing to change gives the same object');
  // the target must be an id of that field's list: "golden" is a lighting id, not a lens id
  assert.equal(aliasDraft(draft({ lens: 'golden_hour' }), aliases).lens, 'golden_hour');
  assert.equal(aliasDrafts({ '0.1': draft({ lighting: 'golden_hour' }) }, aliases)['0.1'].lighting, 'golden');
});

test('unknown ids are listed with the runs and shots that hold them, until an alias covers them', () => {
  const runs = [
    { id: 'a', name: 'Juno', shots: { drafts: { '0.1': draft({ lighting: 'golden_hour', movement: 'custom-movement-abc' }), '1.1': draft({ lighting: 'golden_hour' }) } } },
    { id: 'b', name: 'Agni', shots: { drafts: { '0.1': draft({ camera: 'red-dragon', lighting: 'studio' }) } } },
    { id: 'c', name: 'Empty', shots: null },
  ];
  const uses = unknownPresetUses(runs, {});
  assert.deepEqual(uses.map((use) => `${use.field}:${use.id}`).sort(), ['cameraPresetId:red-dragon', 'lightingPresetId:golden_hour']);
  const light = uses.find((use) => use.id === 'golden_hour')!;
  assert.deepEqual(light.runs, [{ runId: 'a', runName: 'Juno', shots: ['0.1', '1.1'] }]);
  assert.deepEqual(unknownPresetUses(runs, { golden_hour: 'golden' }).map((use) => use.id), ['red-dragon']);
});

test('withAlias adds, replaces and removes one alias, and refuses an id the app does not have', () => {
  assert.deepEqual(withAlias({}, 'golden_hour', 'golden'), { golden_hour: 'golden' });
  assert.deepEqual(withAlias({ golden_hour: 'golden', x: 'studio' }, 'golden_hour', null), { x: 'studio' });
  assert.throws(() => withAlias({}, 'golden_hour', 'nope'), /not one of the app's preset ids/);
  assert.throws(() => withAlias({}, 'golden', 'golden'), /different preset/);
});
