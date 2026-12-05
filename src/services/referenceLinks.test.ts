import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcileReferenceLinks, referenceNameMap } from './referenceLinks.ts';
import type { ReferenceItem, ShotPrompt } from '../types';

const ref = (id: string, name: string, type: ReferenceItem['type'] = 'character'): ReferenceItem => ({ id, name, type, description: '', prompt: '', imageUrl: null, isGenerating: false }) as ReferenceItem;
const shot = (n: number, extra: Partial<ShotPrompt> = {}): ShotPrompt => ({ shot: n, prompt: '', description: '', characters: [], environment: null, ...extra });

test('names in the shots are linked to the references by id, only when the name means exactly one reference', () => {
  const refs = [ref('c1', 'Mira'), ref('c2', 'Joel'), ref('e1', 'Kitchen', 'environment'), ref('p1', 'Teapot', 'prop'), ref('c3', 'Twin'), ref('c4', 'twin')];
  const out = reconcileReferenceLinks([shot(1, { characters: ['mira', 'Twin', 'Nobody'], environment: 'Kitchen', products: ['Teapot'] })], refs, referenceNameMap(refs));
  assert.deepEqual(out[0].characterIds, ['c1', '', '']);
  assert.equal(out[0].environmentId, 'e1');
  assert.deepEqual(out[0].productIds, ['p1']);
  // nothing changes the second time
  const again = reconcileReferenceLinks(out, refs, referenceNameMap(refs));
  assert.equal(again, out);
});

test('renaming a reference rewrites the names in exactly the slots that hold its id, even when another reference shares the old name', () => {
  const before = [ref('c1', 'Alex'), ref('c2', 'Alex'), ref('e1', 'Kitchen', 'environment')];
  const linked = reconcileReferenceLinks([shot(1, { characters: ['Alex'], characterIds: ['c1'], environment: 'Kitchen' }), shot(2, { characters: ['Alex'], characterIds: ['c2'] })], before, new Map());
  assert.deepEqual(linked.map((s) => s.characterIds), [['c1'], ['c2']], 'held ids stay when the name is shared');
  const after = [ref('c1', 'Alexandra'), ref('c2', 'Alex'), ref('e1', 'Great Hall', 'environment')];
  const renamed = reconcileReferenceLinks(linked, after, referenceNameMap(before));
  assert.deepEqual(renamed.map((s) => s.characters), [['Alexandra'], ['Alex']]);
  assert.equal(renamed[0].environment, 'Great Hall');
  assert.equal(renamed[0].environmentId, 'e1');
});

test('a name typed into a shot that no longer matches the held id is linked afresh, and a reference that was removed leaves an empty id', () => {
  const refs = [ref('c1', 'Mira'), ref('c2', 'Joel')];
  const out = reconcileReferenceLinks([shot(1, { characters: ['Joel'], characterIds: ['c1'] })], refs, referenceNameMap(refs));
  assert.deepEqual(out[0].characterIds, ['c2']);
  const gone = reconcileReferenceLinks(out, [ref('c1', 'Mira')], referenceNameMap(refs));
  assert.deepEqual(gone[0].characterIds, ['']);
  assert.deepEqual(gone[0].characters, ['Joel'], 'the name stays as the author wrote it');
});

test('a shot with no references stays exactly as it was', () => {
  const plain = [shot(1)];
  assert.equal(reconcileReferenceLinks(plain, [ref('c1', 'Mira')], new Map()), plain);
});
