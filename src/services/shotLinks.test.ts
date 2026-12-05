import test from 'node:test';
import assert from 'node:assert/strict';
import { remapLinkedShotNumbers, remapReviewShotLinks, shotNumberChanges } from './shotLinks.ts';
import type { ReviewData, ShotPrompt } from '../types';

const shot = (n: number, id?: string): ShotPrompt => ({ shot: n, shotId: id, prompt: '', description: '', characters: [], environment: null });

test('numbers that changed are found by id, also when shots swap places', () => {
  const before = [shot(1, 'a'), shot(2, 'b'), shot(3, 'c'), shot(4)];
  const after = [shot(1, 'b'), shot(2, 'a'), shot(3, 'c'), shot(5), shot(6, 'new')];
  assert.deepEqual([...shotNumberChanges(before, after)], [[1, 2], [2, 1]]);
  assert.equal(shotNumberChanges(before, before).size, 0);
  const inserted = [shot(1, 'a'), shot(2, 'new'), shot(3, 'b'), shot(4, 'c')];
  assert.deepEqual([...shotNumberChanges(before.slice(0, 3), inserted)], [[2, 3], [3, 4]]);
});

test('review tasks and annotations follow their shot', () => {
  const review = {
    reviewSets: [], variants: [], comments: [], decisions: [], tasks: [],
    shotTasks: [{ id: 't1', requestId: 'r', shotNumber: 2, status: 'open', createdAt: 'x' }, { id: 't2', requestId: 'r', shotNumber: 9, status: 'done', createdAt: 'x' }],
    shotAnnotations: [{ id: 'a1', shotNumber: 1, assetType: 'image', assetLabel: 'frame' }],
  } as unknown as ReviewData;
  const next = remapReviewShotLinks(review, new Map([[1, 2], [2, 1]]));
  assert.deepEqual(next.shotTasks!.map((t) => t.shotNumber), [1, 9]);
  assert.deepEqual(next.shotAnnotations!.map((a) => a.shotNumber), [2]);
  assert.equal(remapReviewShotLinks(review, new Map()), review, 'nothing changed: the same object');
  assert.equal(remapReviewShotLinks(review, new Map([[7, 8]])), review);
});

test('linkedShotNumbers lists anywhere in a structure are rewritten, and an unchanged structure is returned as it was', () => {
  const scene = { elements: [{ id: 'e', linkedShotNumbers: [1, 2, 5] }, { id: 'f' }], other: { deep: [{ linkedShotNumbers: [2] }] } };
  const next = remapLinkedShotNumbers(scene, new Map([[1, 2], [2, 1]]));
  assert.deepEqual(next.elements[0].linkedShotNumbers, [2, 1, 5]);
  assert.deepEqual(next.other.deep[0].linkedShotNumbers, [1]);
  assert.equal(next.elements[1], scene.elements[1], 'untouched parts are shared');
  assert.equal(remapLinkedShotNumbers(scene, new Map([[9, 10]])), scene);
  assert.equal(remapLinkedShotNumbers(null, new Map([[1, 2]])), null);
  assert.equal(scene.elements[0].linkedShotNumbers[0], 1, 'the original was not changed');
});
