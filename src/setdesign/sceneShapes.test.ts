import test from 'node:test';
import assert from 'node:assert/strict';

import type { SetDesignAsset, SetDesignState } from '../types';
import { arrayPlacements, buildFurniture, buildRoom, buildStairs, FURNITURE_TYPES } from './sceneShapes.ts';
import { camerasView, findCollisions, objectBox, relateObjects } from './sceneSpatial.ts';
import { createDefaultSetDesignState } from './sceneModel.ts';

const close = (actual: number, expected: number, eps = 1e-3) => assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);

const sceneOf = (parts: ReturnType<typeof buildRoom>['parts']): SetDesignState => ({
  ...createDefaultSetDesignState(),
  assets: parts.map((part, i): SetDesignAsset => ({ id: `p${i}`, name: part.name, kind: 'primitive', primitive: part.primitive, position: part.position, rotation: part.rotation, scale: part.scale, material: part.material })),
});

test('a plain room has a floor and four walls that enclose the inside size', () => {
  const room = buildRoom({ width: 4, depth: 3, height: 2.5 });
  assert.equal(room.parts.length, 5);
  const scene = sceneOf(room.parts);
  const floor = objectBox({ kind: 'asset', index: 0, object: scene.assets[0] });
  close(floor.max.x - floor.min.x, 4);
  close(floor.max.z - floor.min.z, 3);
  // Walls do not cut into the floor volume's footprint: the east wall starts at x = 2.
  const east = scene.assets.find((a) => a.name.startsWith('East'))!;
  const eastBox = objectBox({ kind: 'asset', index: 0, object: east });
  close(eastBox.min.x, 2);
  close(eastBox.max.y - eastBox.min.y, 2.5);
});

test('a door cuts the wall into a left piece, a right piece and a lintel', () => {
  const room = buildRoom({ width: 6, depth: 4, openings: [{ wall: 'north', kind: 'door', offset: 1 }] });
  const north = room.parts.filter((p) => p.name.startsWith('North'));
  assert.deepEqual(north.map((p) => p.name.replace(/ \d+$/, '')).sort(), ['North Lintel', 'North Wall', 'North Wall']);
  // The opening is 0.9 wide at x from 0.55 to 1.45: nothing solid stands inside it below 2.1 m.
  const scene = sceneOf(north);
  for (const asset of scene.assets) {
    const b = objectBox({ kind: 'asset', index: 0, object: asset });
    const overlapsDoorway = b.min.x < 1.45 - 1e-6 && b.max.x > 0.55 + 1e-6 && b.min.y < 2.1 - 1e-6;
    assert.equal(overlapsDoorway, false, `${asset.name} blocks the doorway`);
  }
});

test('a window has a sill piece, a lintel and a glass pane', () => {
  const room = buildRoom({ width: 6, depth: 4, openings: [{ wall: 'east', kind: 'window', offset: -0.5 }] });
  const names = room.parts.filter((p) => p.name.startsWith('East')).map((p) => p.name.replace(/ \d+$/, ''));
  assert.ok(names.includes('East Sill') && names.includes('East Lintel') && names.includes('East Glass'));
  const glass = room.parts.find((p) => p.name === 'East Glass')!;
  assert.equal(glass.material?.transparent, true);
});

test('bad openings are refused', () => {
  assert.throws(() => buildRoom({ width: 3, depth: 3, openings: [{ wall: 'north', kind: 'door', offset: 1.4 }] }), /does not fit/);
  assert.throws(() => buildRoom({ width: 6, depth: 3, openings: [{ wall: 'north', kind: 'door' }, { wall: 'north', kind: 'window', width: 1 }] }), /overlap/);
  assert.throws(() => buildRoom({ width: 6, depth: 3, height: 2, openings: [{ wall: 'north', kind: 'window', sill: 1.5, height: 1 }] }), /taller than the room/);
  assert.throws(() => buildRoom({ width: 0.1, depth: 3 }), /between 0.5 and 200/);
});

test('room origin moves everything; Blender y is three -z', () => {
  const room = buildRoom({ width: 2, depth: 2, origin: { x: 10, y: 5, z: 0 } });
  const floor = room.parts[0];
  close(floor.position.x, 10);
  close(floor.position.z, -5);
});

test('stairs climb one rise per step and face the yaw direction', () => {
  const stairs = buildStairs({ steps: 4, rise: 0.2, run: 0.3 });
  assert.equal(stairs.parts.length, 4);
  const top = stairs.parts[3];
  close(top.position.y + top.scale.y / 2, 0.8);
  // Climbs towards Blender +Y = three -Z.
  assert.ok(stairs.parts[3].position.z < stairs.parts[0].position.z);
  const turned = buildStairs({ steps: 2, yaw: 90 });
  // Yaw 90 (counter-clockwise from above) climbs towards Blender -X.
  assert.ok(turned.parts[1].position.x < turned.parts[0].position.x);
  assert.throws(() => buildStairs({ steps: 0 }), /between 1 and 100/);
});

test('every furniture type builds parts that stand on the floor and do not float', () => {
  for (const type of FURNITURE_TYPES) {
    const item = buildFurniture({ type });
    assert.ok(item.parts.length >= 2, `${type} has parts`);
    const scene = sceneOf(item.parts);
    const boxes = scene.assets.map((asset) => objectBox({ kind: 'asset', index: 0, object: asset }));
    close(Math.min(...boxes.map((b) => b.min.y)), 0, 0.011);
    assert.ok(Math.max(...boxes.map((b) => b.max.y)) > 0.4, `${type} has height`);
  }
  assert.throws(() => buildFurniture({ type: 'throne' as never }), /type must be/);
  assert.throws(() => buildFurniture({ type: 'table', width: 0.01 }), /between 0.1 and 20/);
});

test('furniture yaw turns the whole item about its origin', () => {
  const a = buildFurniture({ type: 'table', origin: { x: 2, y: 0, z: 0 } });
  const b = buildFurniture({ type: 'table', origin: { x: 2, y: 0, z: 0 }, yaw: 90 });
  const wideA = Math.max(...a.parts.map((p) => p.position.x)) - Math.min(...a.parts.map((p) => p.position.x));
  const wideB = Math.max(...b.parts.map((p) => p.position.x)) - Math.min(...b.parts.map((p) => p.position.x));
  assert.ok(wideA > wideB, 'a table turned 90 degrees is narrower along X');
  assert.equal(b.parts[0].rotation.y, 90);
});

test('straight and circular arrays', () => {
  const src = { position: { x: 0, y: 0.5, z: 0 }, rotation: { x: 0, y: 0, z: 0 } };
  const line = arrayPlacements(src, { count: 4, offset: { x: 2, y: 0, z: 0 } });
  assert.deepEqual(line.map((p) => p.position.x), [2, 4, 6]);
  const ring = arrayPlacements({ position: { x: 3, y: 0.5, z: 0 }, rotation: { x: 0, y: 0, z: 0 } }, { count: 4, around: { x: 0, y: 0, z: 0 } });
  assert.equal(ring.length, 3);
  close(ring[0].position.x, 0); close(ring[0].position.z, -3);
  close(ring[1].position.x, -3);
  close(ring[0].rotation.y, 90);
  assert.throws(() => arrayPlacements(src, { count: 1, offset: { x: 1, y: 0, z: 0 } }), /between 2 and 500/);
  assert.throws(() => arrayPlacements(src, { count: 3 }), /offset.*around/);
  assert.throws(() => arrayPlacements(src, { count: 3, offset: { x: 0, y: 0, z: 0 } }), /not be zero/);
});

test('spatial: touching, on top, apart and cutting in', () => {
  const s = sceneOf([
    { name: 'Floor box', primitive: 'box', position: { x: 0, y: 0.5, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 2, y: 1, z: 2 } },
    { name: 'Crate', primitive: 'box', position: { x: 0, y: 1.5, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } },
    { name: 'Far', primitive: 'box', position: { x: 5, y: 0.5, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } },
    { name: 'Inside', primitive: 'box', position: { x: 0.5, y: 0.5, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } },
  ]);
  const onTop = relateObjects(s, 'Crate', 'Floor box');
  assert.equal(onTop.touching, true);
  assert.equal(onTop.aOnTopOfB, true);
  assert.equal(onTop.overlaps, false);
  const far = relateObjects(s, 'Far', 'Floor box');
  assert.equal(far.touching, false);
  close(far.gap, 3.5);
  const cut = relateObjects(s, 'Inside', 'Floor box');
  assert.equal(cut.overlaps, true);
  assert.ok(cut.penetration > 0.4);
  const collisions = findCollisions(s);
  assert.deepEqual(collisions.map((c) => [c.a, c.b]), [['Floor box', 'Inside']]);
  assert.throws(() => relateObjects(s, 'Nope', 'Far'), /No object "Nope"/);
});

test('spatial: a model without known size is marked approximate', () => {
  const s: SetDesignState = { ...createDefaultSetDesignState(), assets: [
    { id: 'm', name: 'Model', kind: 'model', url: 'x.glb', position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } },
    { id: 'b', name: 'Box', kind: 'primitive', primitive: 'box', position: { x: 3, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } },
  ] };
  assert.equal(relateObjects(s, 'Model', 'Box').approximate, true);
  assert.equal(relateObjects(s, 'Model', 'Box', () => ({ size: { x: 2, y: 2, z: 2 } })).approximate, false);
});

test('camera view: in frame, partly, outside and behind', () => {
  // Default camera looks along three -Z at the origin from z = 5.5.
  const s = createDefaultSetDesignState();
  const cam = { ...s.cameras![0], position: { x: 0, y: 1, z: 10 }, rotation: { x: 0, y: 0, z: 0 }, lensMm: 35, sensorWidthMm: 36 };
  const mk = (id: string, x: number, z: number, size = 1): SetDesignAsset => ({ id, name: id, kind: 'primitive', primitive: 'box', position: { x, y: 1, z }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: size, y: size, z: size } });
  const scene: SetDesignState = { ...s, cameras: [cam], assets: [mk('centre', 0, 0), mk('edge', 4.4, 0), mk('side', 30, 0), mk('behind', 0, 20)] };
  const seen = Object.fromEntries(camerasView(scene, cam, 16 / 9).map((o) => [o.id, o]));
  assert.equal(seen.centre.visibility, 'in-frame');
  close(seen.centre.frameX, 0);
  assert.equal(seen.edge.visibility, 'partly');
  assert.equal(seen.side.visibility, 'outside');
  assert.equal(seen.behind.visibility, 'behind');
  close(seen.centre.distance, 10);
});
