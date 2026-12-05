import test from 'node:test';
import assert from 'node:assert/strict';
import { isProtected, rankReferencesForShot, readApproval, readPriority } from './referenceApproval.ts';

const refs = [
  { id: 'a', name: 'Mira', imageUrl: 'x', approval: 'draft' as const, priority: 3 },
  { id: 'b', name: 'Mira Costume', imageUrl: 'y', approval: 'approved' as const, priority: 3 },
  { id: 'c', name: 'Kitchen', imageUrl: 'z', approval: 'locked' as const, priority: 5 },
  { id: 'd', name: 'Ghost', imageUrl: null },
  { id: 'e', name: 'Teapot', imageUrl: 'w' },
];
const shot = { description: 'Mira Costume pours tea in the Kitchen next to the teapot', characters: ['Mira'], environment: 'Kitchen' };

test('references are ranked by name hits, priority and approval, and each says why', () => {
  const ranked = rankReferencesForShot(refs, shot);
  assert.deepEqual(ranked.map((entry) => entry.reference.id), ['c', 'a', 'b', 'e']);
  assert.ok(ranked[0].why.includes('locked'));
  assert.ok(!ranked.some((entry) => entry.reference.id === 'd'), 'a reference without a picture is never sent');
  assert.ok(ranked.find((entry) => entry.reference.id === 'e')!.why.includes('no approval set'));
});

test('prefer approved drops the drafts when something approved matches, and keeps them when nothing does', () => {
  assert.ok(!rankReferencesForShot(refs, shot, { preferApproved: true }).some((entry) => entry.reference.id === 'a'));
  const onlyDraft = rankReferencesForShot([refs[0]], shot, { preferApproved: true });
  assert.equal(onlyDraft.length, 1);
});

test('a higher priority wins between two equal name matches, and the limit is honoured', () => {
  const two = [{ name: 'Joel', imageUrl: 'a', priority: 1 }, { name: 'Joel Younger', imageUrl: 'b', priority: 5 }];
  const ranked = rankReferencesForShot(two, { description: 'Joel Younger and Joel talk' }, { limit: 1 });
  assert.deepEqual(ranked.map((entry) => entry.reference.name), ['Joel Younger']);
});

test('readers clean saved values, and only a locked reference is protected', () => {
  assert.equal(readApproval('approved'), 'approved');
  assert.equal(readApproval('nope'), undefined);
  assert.equal(readPriority(undefined), 3);
  assert.equal(readPriority(99), 5);
  assert.equal(readPriority(0), 1);
  assert.equal(isProtected({ approval: 'locked' }), true);
  assert.equal(isProtected({ approval: 'approved' }), false);
  assert.deepEqual(rankReferencesForShot(refs, {}), []);
});
