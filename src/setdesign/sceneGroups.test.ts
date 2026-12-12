import test from 'node:test';
import assert from 'node:assert/strict';

import type { SetDesignState } from '../types';
import { createGroup, dissolveGroup, findGroup, groupCentre, groupOf, removeGroupMembers, transformGroup, uniqueGroupName } from './sceneGroups.ts';
import { createDefaultSetDesignState } from './sceneModel.ts';

let n = 0;
const makeId = (prefix: string) => `${prefix}-${++n}`;
const v = (x: number, y: number, z: number) => ({ x, y, z });
const close = (actual: number, expected: number, eps = 1e-3) => assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);

const scene = (): SetDesignState => ({
  ...createDefaultSetDesignState(),
  assets: [
    { id: 'a', name: 'A', kind: 'primitive', primitive: 'box', position: v(1, 0.5, 0), rotation: v(0, 0, 0), scale: v(1, 1, 1) },
    { id: 'b', name: 'B', kind: 'primitive', primitive: 'box', position: v(-1, 0.5, 0), rotation: v(0, 0, 0), scale: v(1, 1, 1) },
    { id: 'c', name: 'C', kind: 'primitive', primitive: 'box', position: v(0, 0.5, 4), rotation: v(0, 0, 0), scale: v(1, 1, 1) },
  ],
});

test('create a group by ids or names, one group per object', () => {
  const first = createGroup(scene(), 'Pair', ['a', 'B'], makeId);
  assert.deepEqual(first.group.memberIds, ['a', 'b']);
  const second = createGroup(first.scene, 'Other', ['b', 'c'], makeId);
  assert.equal(groupOf(second.scene, 'b')!.name, 'Other');
  assert.deepEqual(findGroup(second.scene, 'pair')!.memberIds, ['a'], 'b left the first group');
  assert.throws(() => createGroup(scene(), 'X', ['nope'], makeId), /No object "nope"/);
  assert.throws(() => createGroup(scene(), 'X', [], makeId), /at least one/);
});

test('group names are made unique', () => {
  const s = createGroup(scene(), 'Set', ['a'], makeId).scene;
  assert.equal(uniqueGroupName(s, 'Set'), 'Set.001');
  assert.equal(createGroup(s, 'Set', ['b'], makeId).group.name, 'Set.001');
});

test('moving a group moves every member by the same amount', () => {
  const g = createGroup(scene(), 'Pair', ['a', 'b'], makeId).scene;
  const moved = transformGroup(g, 'Pair', { translate: v(0, 0, 3) });
  assert.deepEqual(moved.assets[0].position, v(1, 0.5, 3));
  assert.deepEqual(moved.assets[1].position, v(-1, 0.5, 3));
  assert.deepEqual(moved.assets[2].position, v(0, 0.5, 4), 'a non-member stays');
});

test('turning a group 90 degrees about its centre swaps the members and turns each one', () => {
  const g = createGroup(scene(), 'Pair', ['a', 'b'], makeId).scene;
  close(groupCentre(g, findGroup(g, 'Pair')!).x, 0);
  const turned = transformGroup(g, 'Pair', { rotate: v(0, 90, 0) });
  // three.js: +90 about Y sends +X to -Z.
  close(turned.assets[0].position.x, 0); close(turned.assets[0].position.z, -1);
  close(turned.assets[1].position.x, 0); close(turned.assets[1].position.z, 1);
  close(turned.assets[0].rotation.y, 90);
});

test('scaling a group about its centre moves members apart and grows them', () => {
  const g = createGroup(scene(), 'Pair', ['a', 'b'], makeId).scene;
  const big = transformGroup(g, 'Pair', { scale: 2 });
  close(big.assets[0].position.x, 2);
  close(big.assets[1].position.x, -2);
  close(big.assets[0].scale.x, 2);
  assert.throws(() => transformGroup(g, 'Pair', { scale: 0 }), /above 0/);
});

test('a locked member stops the group move', () => {
  const s = scene();
  s.assets[0] = { ...s.assets[0], locked: true };
  const g = createGroup(s, 'Pair', ['a', 'b'], makeId).scene;
  assert.throws(() => transformGroup(g, 'Pair', { translate: v(1, 0, 0) }), /locked/);
});

test('cameras and lights in a group move and turn too', () => {
  const s = scene();
  const g = createGroup(s, 'Rig', ['a', 'camera-main', 'light-key'], makeId).scene;
  const moved = transformGroup(g, 'Rig', { translate: v(10, 0, 0) });
  assert.equal(moved.cameras![0].position.x, s.cameras![0].position.x + 10);
  assert.equal(moved.lights[0].position!.x, s.lights[0].position!.x + 10);
});

test('ungroup and delete cleanup', () => {
  const g = createGroup(scene(), 'Pair', ['a', 'b'], makeId).scene;
  assert.deepEqual(dissolveGroup(g, 'Pair').scene.groups, []);
  assert.throws(() => dissolveGroup(g, 'Nope'), /No group/);
  const left = removeGroupMembers(g, ['a']);
  assert.deepEqual(left.groups![0].memberIds, ['b']);
  assert.deepEqual(removeGroupMembers(left, ['b']).groups, []);
  assert.equal(removeGroupMembers(scene(), ['a']).groups, undefined);
});
