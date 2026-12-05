import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findContinuityDefects, getContinuityOverrides, markDefectIntended, setContinuityOverrides, subscribeContinuityOverrides, unmarkDefectIntended, withoutOverrides,
} from './continuityDefects.ts';
import type { ReferenceItem, ShotPrompt } from '../types';

const ref = (id: string, name: string, type: ReferenceItem['type'], extra: Partial<ReferenceItem> = {}): ReferenceItem =>
  ({ id, name, type, description: '', prompt: '', imageUrl: 'file:///x.png', isGenerating: false, ...extra }) as ReferenceItem;
const shot = (n: number, extra: Partial<ShotPrompt> = {}): ShotPrompt => ({ shot: n, prompt: '', description: '', characters: ['Mira'], environment: 'Kitchen', sceneNumber: 1, sceneShotNumber: n, ...extra });
const refs = [
  ref('c1', 'Mira', 'character', { outfits: [{ id: 'o1', name: 'Red coat' }, { id: 'o2', name: 'Apron' }] as never }),
  ref('e1', 'Kitchen', 'environment'), ref('e2', 'Garden', 'environment', { imageUrl: null }), ref('p1', 'Teapot', 'prop'),
];

test('a seeded outfit change is found and attributed to the shots and the reference', () => {
  const defects = findContinuityDefects([
    shot(1, { outfitSelections: { c1: 'o1' } }),
    shot(2, { outfitSelections: { c1: 'o2' } }),
  ], refs);
  assert.equal(defects.length, 1);
  assert.deepEqual([defects[0].kind, defects[0].confidence, defects[0].shots, defects[0].referenceId, defects[0].referenceName], ['outfit-change', 'medium', [1, 2], 'c1', 'Mira']);
  assert.match(defects[0].message, /Red coat in shot 1 and Apron in shot 2/);
  assert.equal(defects[0].key, 'outfit-change:1-2:c1');
});

test('missing pictures and unknown cast are high confidence, a location jump and a vanishing prop are listed with their shots', () => {
  const defects = findContinuityDefects([
    shot(1, { characters: ['Mira', 'Stranger'], environment: 'Kitchen', products: ['Teapot'] }),
    shot(2, { characters: ['Mira'], environment: 'Garden', products: [] }),
    shot(3, { characters: ['Mira'], environment: 'Garden', products: ['Teapot'] }),
  ], [...refs.slice(0, 3), refs[3]]);
  const kinds = defects.map((d) => `${d.kind}:${d.shots.join('-')}`);
  assert.ok(kinds.includes('unknown-reference:1'));
  assert.ok(kinds.includes('missing-reference-image:2'), kinds.join('|'));
  assert.ok(kinds.includes('environment-jump:1-2'));
  assert.ok(kinds.includes('prop-vanishes:1-2-3'));
  assert.equal(defects.find((d) => d.kind === 'unknown-reference')!.confidence, 'high');
  assert.equal(defects.find((d) => d.kind === 'prop-vanishes')!.confidence, 'low');
});

test('a clean list has no defects, and other scenes are not compared with each other', () => {
  assert.deepEqual(findContinuityDefects([shot(1), shot(2)], refs), []);
  assert.deepEqual(findContinuityDefects([
    shot(1, { sceneNumber: 1, environment: 'Kitchen', outfitSelections: { c1: 'o1' } }),
    shot(2, { sceneNumber: 2, sceneShotNumber: 1, environment: 'Garden', outfitSelections: { c1: 'o2' } }),
  ], [...refs.slice(0, 2), ref('e2', 'Garden', 'environment')]), []);
});

test('draft references are noted only once the project uses approvals', () => {
  const plain = findContinuityDefects([shot(1)], refs);
  assert.ok(!plain.some((d) => d.kind === 'draft-reference'));
  const used = findContinuityDefects([shot(1)], [ref('c1', 'Mira', 'character', { approval: 'draft' }), refs[1]]);
  assert.ok(used.some((d) => d.kind === 'draft-reference' && d.referenceId === 'c1'));
});

test('a defect marked as intended is left out, and the mark is kept and can be removed', () => {
  setContinuityOverrides(undefined);
  const seen: string[] = [];
  const stop = subscribeContinuityOverrides((value, source) => seen.push(`${source}:${value.join(',')}`));
  const defects = findContinuityDefects([shot(1, { outfitSelections: { c1: 'o1' } }), shot(2, { outfitSelections: { c1: 'o2' } })], refs);
  markDefectIntended(defects[0].key);
  markDefectIntended(defects[0].key);
  assert.deepEqual(withoutOverrides(defects, getContinuityOverrides()), []);
  unmarkDefectIntended(defects[0].key);
  assert.equal(withoutOverrides(defects, getContinuityOverrides()).length, 1);
  setContinuityOverrides(['a', 'a', 3, 'b']);
  stop();
  assert.deepEqual(seen, ['user:outfit-change:1-2:c1', 'user:', 'project:a,b']);
  setContinuityOverrides(undefined);
});
