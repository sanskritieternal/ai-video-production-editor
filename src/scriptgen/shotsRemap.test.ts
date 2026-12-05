import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyDraft, remapForChapterReplace, remapForInsert, remapForRemove, remapForSwap, remapSceneDrafts } from './shots.ts';
import type { Shots } from './types.ts';

const draft = (action: string) => ({ ...emptyDraft(), action });
const shots = (): Shots => ({
  drafts: {
    '0.1': draft('scene A shot 1'), '0.2': draft('scene A shot 2'), '0.card.end': draft('end card of A'),
    '1.1': draft('scene B shot 1'),
    '2.1': draft('scene C shot 1'), '2.2': draft('scene C shot 2'),
  },
  cardDrawn: 'video', thumbnailShot: 0,
});
const actionsAt = (s: Shots, prefix: string) => Object.entries(s.drafts).filter(([k]) => k.startsWith(`${prefix}.`)).map(([k, d]) => `${k}=${d.action}`).sort();

test('moving a scene up keeps each scene\'s written shots attached to it (C-001)', () => {
  // Scene C (index 2) moves above scene B (index 1): they swap.
  const next = remapSceneDrafts(shots(), remapForSwap(1, 2));
  assert.deepEqual(actionsAt(next, '1'), ['1.1=scene C shot 1', '1.2=scene C shot 2']);
  assert.deepEqual(actionsAt(next, '2'), ['2.1=scene B shot 1']);
  assert.deepEqual(actionsAt(next, '0'), ['0.1=scene A shot 1', '0.2=scene A shot 2', '0.card.end=end card of A']);
});

test('inserting a scene does not shift later shots onto it', () => {
  const next = remapSceneDrafts(shots(), remapForInsert(1)); // a new scene at index 1
  assert.deepEqual(actionsAt(next, '1'), [], 'the new scene has no written shots');
  assert.deepEqual(actionsAt(next, '2'), ['2.1=scene B shot 1']);
  assert.deepEqual(actionsAt(next, '3'), ['3.1=scene C shot 1', '3.2=scene C shot 2']);
  assert.equal(next.drafts['0.card.end'].action, 'end card of A');
});

test('removing a scene drops its shots and moves the later ones up', () => {
  const next = remapSceneDrafts(shots(), remapForRemove(1));
  assert.deepEqual(actionsAt(next, '1'), ['1.1=scene C shot 1', '1.2=scene C shot 2']);
  assert.equal(Object.keys(next.drafts).some((k) => k.startsWith('2.')), false);
  assert.equal(Object.values(next.drafts).some((d) => d.action.includes('scene B')), false);
});

test('redrafting one chapter replaces its scenes\' shots and keeps the other chapters\' shots in place, even when counts change', () => {
  const oldScenes = [{ chapter: 0 }, { chapter: 1 }, { chapter: 2 }]; // A, B, C
  const newScenes = [{ chapter: 0 }, { chapter: 1 }, { chapter: 1 }, { chapter: 1 }, { chapter: 2 }]; // chapter 1 now has three scenes
  const next = remapSceneDrafts(shots(), remapForChapterReplace(oldScenes, newScenes, 1));
  assert.deepEqual(actionsAt(next, '0'), ['0.1=scene A shot 1', '0.2=scene A shot 2', '0.card.end=end card of A']);
  assert.deepEqual(actionsAt(next, '1'), [], 'the redrafted scenes start without shots');
  assert.deepEqual(actionsAt(next, '4'), ['4.1=scene C shot 1', '4.2=scene C shot 2']);
});

test('nothing to move returns the same object; keys that are not scene keys are left alone', () => {
  const original = shots();
  assert.equal(remapSceneDrafts(original, (i) => i), original);
  const odd: Shots = { ...original, drafts: { ...original.drafts, custom: draft('x') } };
  assert.equal(remapSceneDrafts(odd, remapForSwap(0, 1)).drafts.custom.action, 'x');
});

test('a swap done twice gives the original back', () => {
  const twice = remapSceneDrafts(remapSceneDrafts(shots(), remapForSwap(0, 2)), remapForSwap(0, 2));
  assert.deepEqual(twice.drafts, shots().drafts);
});
