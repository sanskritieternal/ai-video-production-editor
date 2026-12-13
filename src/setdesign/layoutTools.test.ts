/**
 * Layout tools (APP-714): rest on floor or object, align, distribute, rename group; and the pure
 * maths behind them. Run through the same bus and executor the MCP server uses.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import type { SetDesignState } from '../types';
import { createSetDesignBus } from './bus.ts';
import { SET_DESIGN_TOOL_DECLARATIONS, createSetDesignAgentExecutor } from './agentTools.ts';
import { createDefaultSetDesignState } from './sceneModel.ts';
import { alignMoves, axisMove, distributeMoves, restMove } from './sceneLayout.ts';

const setup = () => {
  let stored: SetDesignState | null = createDefaultSetDesignState();
  let n = 0;
  const bus = createSetDesignBus({ makeId: (prefix) => `${prefix}-${++n}` });
  bus.attachHost({ getScene: () => stored, setScene: (next) => { stored = next; } });
  const tools = createSetDesignAgentExecutor({ bus });
  const call = (name: string, args: Record<string, unknown> = {}) => {
    const tool = tools[name];
    assert.ok(tool, `tool ${name} exists`);
    return tool(args) as Promise<any>;
  };
  return { bus, call, scene: () => stored! };
};

const close = (actual: number, expected: number, eps = 1e-3) => assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);
const byName = (scene: SetDesignState, name: string) => scene.assets.find((a) => a.name === name)!;

test('the layout tools are declared', () => {
  const names = SET_DESIGN_TOOL_DECLARATIONS.map((tool) => tool.name);
  for (const name of ['setdesign_place_on', 'setdesign_align_objects', 'setdesign_distribute_objects', 'setdesign_rename_group']) assert.ok(names.includes(name), name);
});

test('axis moves use the Blender axes (y is -z in three.js, z is y)', () => {
  assert.deepEqual(axisMove('x', 2), { x: 2, y: 0, z: 0 });
  assert.deepEqual(axisMove('z', 2), { x: 0, y: 2, z: 0 });
  assert.deepEqual(axisMove('y', 2), { x: 0, y: 0, z: -2 });
});

test('pure align and distribute', () => {
  const box = (lo: number, hi: number) => ({ min: { x: lo, y: 0, z: 0 }, max: { x: hi, y: 1, z: 1 } });
  const moves = alignMoves([{ id: 'a', box: box(0, 1) }, { id: 'b', box: box(3, 5) }], 'x', 'min');
  assert.deepEqual(moves.map((m) => m.delta.x), [0, -3]);
  const centred = alignMoves([{ id: 'a', box: box(0, 2) }, { id: 'b', box: box(4, 6) }], 'x', 'center');
  assert.deepEqual(centred.map((m) => m.delta.x), [2, -2]);
  const spread = distributeMoves([{ id: 'a', box: box(0, 1) }, { id: 'b', box: box(1, 2) }, { id: 'c', box: box(9, 10) }], 'x');
  assert.deepEqual(spread.map((m) => [m.id, m.delta.x]), [['a', 0], ['b', 3.5], ['c', 0]]);
  assert.throws(() => distributeMoves([{ id: 'a', box: box(0, 1) }, { id: 'b', box: box(1, 2) }], 'x'), /three/);
  assert.deepEqual(restMove({ min: { x: 0, y: 2, z: 0 }, max: { x: 1, y: 3, z: 1 } }, 0), { x: 0, y: -2, z: 0 });
});

test('rest on the floor and on top of another object', async () => {
  const { call, scene } = setup();
  await call('setdesign_add_primitive', { primitive: 'box', name: 'Crate', location: [0, 0, 3] });
  await call('setdesign_add_primitive', { primitive: 'box', name: 'Cube', location: [4, 5, 7] });
  const floor = await call('setdesign_place_on', { object: 'Crate' });
  assert.equal(floor.on, 'floor');
  close(byName(scene(), 'Crate').position.y, 0.5);
  const top = await call('setdesign_place_on', { object: 'Cube', on: 'Crate' });
  assert.equal(top.on, 'Crate');
  close(byName(scene(), 'Cube').position.y, 1.5);
  close(byName(scene(), 'Cube').position.x, 0);
  const rel = await call('setdesign_check_relation', { a: 'Cube', b: 'Crate' });
  assert.equal(rel.aOnTopOfB, true);
  const kept = await call('setdesign_place_on', { object: 'Cube', on: 'Crate', center: false });
  assert.ok(kept.moved);
  await assert.rejects(call('setdesign_place_on', { object: 'Cube', on: 'Cube' }), /itself/);
  await assert.rejects(call('setdesign_place_on', { object: 'Cube', on: 'Nope' }), /No object/);
  await assert.rejects(call('setdesign_place_on', { object: 'camera-main' }), /Only meshes/);
});

test('align on a Blender axis, to a value and to a reference; one undo step', async () => {
  const { call, scene, bus } = setup();
  await call('setdesign_add_primitive', { primitive: 'box', name: 'A', location: [0, 0, 0.5] });
  await call('setdesign_add_primitive', { primitive: 'box', name: 'B', location: [3, 2, 0.5] });
  const steps = bus.history().undo.length;
  const out = await call('setdesign_align_objects', { objects: ['A', 'B'], axis: 'y', mode: 'center' });
  assert.equal(out.aligned, 2);
  assert.equal(bus.history().undo.length, steps + 1);
  close(byName(scene(), 'A').position.z, byName(scene(), 'B').position.z);
  close(byName(scene(), 'B').position.x, 3);
  await call('setdesign_align_objects', { objects: ['A', 'B'], axis: 'x', mode: 'min', value: -1 });
  close(byName(scene(), 'A').position.x, -0.5);
  close(byName(scene(), 'B').position.x, -0.5);
  await call('setdesign_transform_object', { object: 'B', location: [5, 0, 2] });
  await call('setdesign_align_objects', { objects: ['B'], axis: 'z', mode: 'min', to: 'A' });
  close(byName(scene(), 'B').position.y, 0.5);
  await call('setdesign_history', { action: 'undo' });
  close(byName(scene(), 'B').position.y, 2);
  await assert.rejects(call('setdesign_align_objects', { objects: ['A'], axis: 'w' }), /axis must be/);
  await assert.rejects(call('setdesign_align_objects', { objects: ['A'], axis: 'x', to: 'B', value: 1 }), /not both/);
  await assert.rejects(call('setdesign_align_objects', { objects: ['camera-main'], axis: 'x' }), /Only meshes/);
});

test('distribute keeps the outer two and evens the gaps; refuses fewer than three', async () => {
  const { call, scene } = setup();
  for (const [name, x] of [['P', 0], ['Q', 1.5], ['R', 10]] as const) await call('setdesign_add_primitive', { primitive: 'box', name, location: [x, 0, 0.5] });
  const out = await call('setdesign_distribute_objects', { objects: ['R', 'P', 'Q'], axis: 'x' });
  assert.equal(out.distributed, 3);
  close(byName(scene(), 'P').position.x, 0);
  close(byName(scene(), 'R').position.x, 10);
  close(byName(scene(), 'Q').position.x, 5);
  await assert.rejects(call('setdesign_distribute_objects', { objects: ['P', 'Q'], axis: 'x' }), /three/);
});

test('a locked object is not moved', async () => {
  const { call } = setup();
  await call('setdesign_add_primitive', { primitive: 'box', name: 'Fixed', location: [0, 0, 3] });
  await call('setdesign_update_object', { object: 'Fixed', locked: true });
  await assert.rejects(call('setdesign_place_on', { object: 'Fixed' }), /locked/);
  await assert.rejects(call('setdesign_align_objects', { objects: ['Fixed'], axis: 'x' }), /locked/);
});

test('rename a group; the new name is made unique', async () => {
  const { call, scene } = setup();
  await call('setdesign_add_primitive', { primitive: 'box', name: 'A' });
  await call('setdesign_add_primitive', { primitive: 'box', name: 'B' });
  await call('setdesign_group_objects', { objects: ['A'], name: 'One' });
  await call('setdesign_group_objects', { objects: ['B'], name: 'Two' });
  const out = await call('setdesign_rename_group', { group: 'Two', name: 'One' });
  assert.equal(out.name, 'One.001');
  assert.deepEqual(scene().groups!.map((g) => g.name), ['One', 'One.001']);
  const same = await call('setdesign_rename_group', { group: 'One', name: 'One' });
  assert.equal(same.name, 'One');
  await assert.rejects(call('setdesign_rename_group', { group: 'Nope', name: 'X' }), /No group/);
});
