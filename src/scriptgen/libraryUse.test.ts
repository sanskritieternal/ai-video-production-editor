import test from 'node:test';
import assert from 'node:assert/strict';
import { runsUsing, variationOptions } from './libraryUse.ts';
import type { Run, StyleVariation } from './types.ts';

const run = (id: string, name: string, brief: Record<string, string>, styleId: string, snap: { niche?: string; structure?: string; style?: string }, updatedAt: string): Run =>
  ({ id, name, updatedAt, brief, styleId, snapshots: { niche: snap.niche ? { id: snap.niche } : null, structure: snap.structure ? { id: snap.structure } : null, style: snap.style ? { id: snap.style } : null } } as unknown as Run);

const runs = [
  run('a', 'Kites', { niche: 'Sanatan', structure: 'Story_Arc' }, 'VS-01', {}, '2026-01-01'),
  run('b', 'Ekadashi', { niche: 'sanatan' }, '', { niche: 'Sanatan', structure: 'Explainer', style: 'VS-02' }, '2026-02-01'),
  run('c', 'Other', { niche: 'General' }, 'VS-03', {}, '2026-03-01'),
];

test("runs using a niche, structure or style are found by the brief or the run's own copy, newest first", () => {
  assert.deepEqual(runsUsing(runs, 'niche', 'Sanatan').map((r) => r.id), ['b', 'a']);
  assert.deepEqual(runsUsing(runs, 'structure', 'explainer').map((r) => r.id), ['b']);
  assert.deepEqual(runsUsing(runs, 'style', 'VS-02').map((r) => r.id), ['b']);
  assert.deepEqual(runsUsing(runs, 'style', 'VS-01').map((r) => r.name), ['Kites']);
  assert.deepEqual(runsUsing(runs, 'niche', 'Nothing'), []);
});

const variations: StyleVariation[] = [
  { id: 'dawn', name: 'Dawn', changes: 'Light', words: 'pale dawn palette' },
  { id: 'dusk', name: 'Dusk', changes: 'Light', words: 'amber sunset' },
  { id: 'night', name: 'Night', changes: 'Light', words: 'moonlight' },
];

test('a style offers its variations with the written look line, or the base line plus the words', () => {
  const options = variationOptions({ line: 'ink look, flat colours.', variationIds: ['dawn', 'dusk'], variationLines: { dawn: 'ink look, pale dawn' } }, variations);
  assert.deepEqual(options.map((o) => [o.id, o.line, o.written]), [['dawn', 'ink look, pale dawn', true], ['dusk', 'ink look, flat colours, amber sunset', false]]);
});
