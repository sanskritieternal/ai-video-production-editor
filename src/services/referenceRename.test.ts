import test from 'node:test';
import assert from 'node:assert/strict';
import { findNameCollision, renameReferenceInShots } from './referenceRename.ts';
import type { ShotPrompt } from '../types.ts';

const shot = (n: number, over: Partial<ShotPrompt> = {}): ShotPrompt => ({
  shot: n, prompt: `Elias walks in shot ${n}`, description: 'Elias', characters: [], environment: null, ...over,
}) as ShotPrompt;

test('renaming a character rewrites every shot that lists it, case-insensitively, and leaves others alone', () => {
  const shots = [shot(1, { characters: ['Elias', 'Mara'] }), shot(2, { characters: ['elias'] }), shot(3, { characters: ['Mara'] })];
  const result = renameReferenceInShots(shots, { type: 'character', oldName: 'Elias', newName: 'Eli' });
  assert.deepEqual(result.changedShots, [1, 2]);
  assert.deepEqual(result.shots[0].characters, ['Eli', 'Mara']);
  assert.deepEqual(result.shots[1].characters, ['Eli']);
  assert.equal(result.shots[2], shots[2], 'untouched shots keep their identity');
});

test('free text the author wrote is never rewritten', () => {
  const shots = [shot(1, { characters: ['Elias'] })];
  const { shots: out } = renameReferenceInShots(shots, { type: 'character', oldName: 'Elias', newName: 'Eli' });
  assert.equal(out[0].prompt, 'Elias walks in shot 1');
  assert.equal(out[0].description, 'Elias');
});

test('a location rename touches environment, not characters of the same name', () => {
  const shots = [shot(1, { characters: ['Harbor'], environment: 'Harbor' })];
  const { shots: out, changedShots } = renameReferenceInShots(shots, { type: 'environment', oldName: 'Harbor', newName: 'Old Harbor' });
  assert.equal(out[0].environment, 'Old Harbor');
  assert.deepEqual(out[0].characters, ['Harbor']);
  assert.deepEqual(changedShots, [1]);
});

test('props and products both live in shot.products', () => {
  const shots = [shot(1, { products: ['Lantern', 'Map'] })];
  assert.deepEqual(renameReferenceInShots(shots, { type: 'prop', oldName: 'lantern', newName: 'Brass Lantern' }).shots[0].products, ['Brass Lantern', 'Map']);
  assert.deepEqual(renameReferenceInShots(shots, { type: 'product', oldName: 'Map', newName: 'Chart' }).shots[0].products, ['Lantern', 'Chart']);
});

test('saved context references and burst-frame reference names follow the rename', () => {
  const shots = [shot(1, {
    contextReferences: [{ id: 'ctx-1-a-other', name: 'Elias', purpose: 'p' }, { id: 'ctx-1-b-other', name: 'Mara', purpose: 'p' }],
    burstFrame: { prompt: 'x', references: [{ id: 'a', name: 'Elias', imageUrl: 'u', source: 'concept' }] },
  } as Partial<ShotPrompt>)];
  const { shots: out } = renameReferenceInShots(shots, { type: 'character', oldName: 'Elias', newName: 'Eli' });
  assert.deepEqual(out[0].contextReferences?.map((c) => c.name), ['Eli', 'Mara']);
  assert.equal(out[0].burstFrame?.references?.[0].name, 'Eli');
});

test('a blank, unchanged or case-only new name changes nothing', () => {
  const shots = [shot(1, { characters: ['Elias'] })];
  for (const newName of ['', '   ', 'Elias', 'ELIAS ']) {
    const result = renameReferenceInShots(shots, { type: 'character', oldName: 'Elias', newName });
    assert.equal(result.shots, shots);
    assert.deepEqual(result.changedShots, []);
  }
});

test('renaming onto another reference of the same kind is reported as a collision; other kinds do not collide', () => {
  const refs = [
    { id: 'a', type: 'character' as const, name: 'Elias' },
    { id: 'b', type: 'character' as const, name: 'Mara' },
    { id: 'c', type: 'environment' as const, name: 'Mara' },
    { id: 'd', type: 'prop' as const, name: 'Lantern' },
  ];
  assert.equal(findNameCollision(refs, 'a', 'character', ' mara ')?.id, 'b');
  assert.equal(findNameCollision(refs, 'a', 'character', 'Mira'), undefined);
  assert.equal(findNameCollision(refs, 'c', 'environment', 'Mara'), undefined, 'itself is not a collision');
  assert.equal(findNameCollision(refs, 'x', 'product', 'lantern')?.id, 'd', 'props and products share a namespace');
  assert.equal(findNameCollision(refs, 'a', 'character', ''), undefined);
});
