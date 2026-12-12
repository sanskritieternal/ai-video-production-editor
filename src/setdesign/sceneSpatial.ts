/**
 * Spatial questions about a set (APP-718): how big is an object, do two objects touch or cut
 * into each other, how far apart are they, and what does a camera see. Pure functions in
 * three.js space (metres, Y up). Primitives use their known size; a model uses `modelBounds`
 * when the caller can supply real bounds, else a 1 m box and the answer says it is approximate.
 */
import * as THREE from 'three';
import type { SetDesignAsset, SetDesignCameraObject, SetDesignState, SetDesignTransform } from '../types';
import { verticalFovDeg } from './cameraMath.ts';
import { findSceneObject, PRIMITIVES, type SceneObjectRef } from './sceneModel.ts';

const DEG = Math.PI / 180;
const r3 = (value: number) => Math.round(value * 1000) / 1000;

export type Box = { min: SetDesignTransform; max: SetDesignTransform };
export type ObjectBox = Box & { id: string; name: string; approximate: boolean };
/** Real size of a model: its unscaled `size`, or its finished `world` box (turn and scale already in). */
export type ModelBounds = (asset: SetDesignAsset) => { size: SetDesignTransform } | { world: Box } | null;

const pointBox = (p: SetDesignTransform, half = 0.05): Box => ({
  min: { x: p.x - half, y: p.y - half, z: p.z - half },
  max: { x: p.x + half, y: p.y + half, z: p.z + half },
});

/** World-space box around an object (turned boxes are boxed again around their corners). */
export const objectBox = (ref: SceneObjectRef, modelBounds?: ModelBounds): ObjectBox => {
  const id = ref.object.id;
  const name = ref.object.name || id;
  if (ref.kind !== 'asset') return { id, name, approximate: false, ...pointBox(ref.object.position || { x: 0, y: 0, z: 0 }, ref.kind === 'camera' ? 0.2 : 0.1) };
  const asset = ref.object;
  let size: SetDesignTransform;
  let approximate = false;
  if (asset.kind === 'primitive') {
    const def = PRIMITIVES.find((entry) => entry.id === (asset.primitive || 'box'));
    size = def ? { ...def.size } : { x: 1, y: 1, z: 1 };
  } else {
    const real = modelBounds?.(asset);
    if (real && 'world' in real) return { id, name, approximate: false, min: { ...real.world.min }, max: { ...real.world.max } };
    size = real && 'size' in real ? real.size : { x: 1, y: 1, z: 1 };
    approximate = !real;
  }
  const half = new THREE.Vector3(size.x * asset.scale.x, size.y * asset.scale.y, size.z * asset.scale.z).multiplyScalar(0.5);
  const euler = new THREE.Euler(asset.rotation.x * DEG, asset.rotation.y * DEG, asset.rotation.z * DEG, 'XYZ');
  const m = new THREE.Matrix4().makeRotationFromEuler(euler);
  const box = new THREE.Box3();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    box.expandByPoint(new THREE.Vector3(half.x * sx, half.y * sy, half.z * sz).applyMatrix4(m));
  }
  const p = asset.position;
  return {
    id, name, approximate,
    min: { x: p.x + box.min.x, y: p.y + box.min.y, z: p.z + box.min.z },
    max: { x: p.x + box.max.x, y: p.y + box.max.y, z: p.z + box.max.z },
  };
};

const mustFind = (scene: SetDesignState, key: string) => {
  const ref = findSceneObject(scene, key);
  if (!ref) throw new Error(`No object "${key}" in the set.`);
  return ref;
};

export type Relation = {
  a: string;
  b: string;
  /** The boxes share volume by more than the tolerance. */
  overlaps: boolean;
  /** The boxes meet (gap and overlap both within the tolerance). */
  touching: boolean;
  /** Empty space between the boxes in metres (0 when they touch or overlap). */
  gap: number;
  /** How deep the boxes cut into each other along their smallest overlap axis, metres (0 when apart). */
  penetration: number;
  /** Distance between the box centres. */
  centreDistance: number;
  /** a rests on top of b (a's lowest point at b's top, over it). */
  aOnTopOfB: boolean;
  approximate: boolean;
};

export const relateBoxes = (a: ObjectBox, b: ObjectBox, tolerance = 0.01): Relation => {
  const axes = ['x', 'y', 'z'] as const;
  let gapSq = 0;
  let penetration = Infinity;
  let separated = false;
  for (const axis of axes) {
    const overlap = Math.min(a.max[axis], b.max[axis]) - Math.max(a.min[axis], b.min[axis]);
    if (overlap < 0) { gapSq += overlap * overlap; separated = true; } else penetration = Math.min(penetration, overlap);
  }
  const gap = separated ? Math.sqrt(gapSq) : 0;
  const pen = separated ? 0 : penetration;
  const centre = (box: Box) => ({ x: (box.min.x + box.max.x) / 2, y: (box.min.y + box.max.y) / 2, z: (box.min.z + box.max.z) / 2 });
  const ca = centre(a); const cb = centre(b);
  const overXZ = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x) > tolerance && Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z) > tolerance;
  return {
    a: a.name, b: b.name,
    overlaps: pen > tolerance,
    touching: gap <= tolerance && pen <= tolerance,
    gap: r3(gap),
    penetration: r3(pen),
    centreDistance: r3(Math.hypot(ca.x - cb.x, ca.y - cb.y, ca.z - cb.z)),
    aOnTopOfB: overXZ && Math.abs(a.min.y - b.max.y) <= tolerance,
    approximate: a.approximate || b.approximate,
  };
};

/** Relation of two named objects. */
export const relateObjects = (scene: SetDesignState, aKey: string, bKey: string, modelBounds?: ModelBounds, tolerance = 0.01): Relation =>
  relateBoxes(objectBox(mustFind(scene, aKey), modelBounds), objectBox(mustFind(scene, bKey), modelBounds), tolerance);

export type Collision = Relation & { aId: string; bId: string };

/**
 * Every pair of visible meshes that cut into each other deeper than `minPenetration` (default
 * 2 cm). Objects that merely touch (a chair on the floor) are not reported.
 */
export const findCollisions = (scene: SetDesignState, modelBounds?: ModelBounds, minPenetration = 0.02): Collision[] => {
  const boxes = scene.assets.filter((asset) => !asset.hidden).map((asset) => objectBox({ kind: 'asset', index: 0, object: asset }, modelBounds));
  const found: Collision[] = [];
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const relation = relateBoxes(boxes[i], boxes[j], 0.01);
      if (relation.penetration > minPenetration) found.push({ ...relation, aId: boxes[i].id, bId: boxes[j].id });
    }
  }
  return found.sort((x, y) => y.penetration - x.penetration);
};

export type Visibility = 'in-frame' | 'partly' | 'outside' | 'behind';
export type SeenObject = { id: string; name: string; visibility: Visibility; distance: number; frameX: number; frameY: number };

/**
 * What a scene camera sees. Each mesh is tested by its box corners against the camera's view
 * pyramid: "in-frame" when all corners are inside, "partly" when some are, "behind" when the
 * whole box is behind the lens. frameX/frameY give the box centre in the frame, -1..1 (0 = middle).
 * This does not know about walls hiding things.
 */
export const camerasView = (scene: SetDesignState, camera: SetDesignCameraObject, aspect: number, modelBounds?: ModelBounds): SeenObject[] => {
  const fov = verticalFovDeg(camera, aspect) * DEG;
  const tanV = Math.tan(fov / 2);
  const tanH = tanV * aspect;
  const e = new THREE.Euler(camera.rotation.x * DEG, camera.rotation.y * DEG, camera.rotation.z * DEG, 'XYZ');
  const toLocal = new THREE.Matrix4().makeRotationFromEuler(e).invert();
  const origin = new THREE.Vector3(camera.position.x, camera.position.y, camera.position.z);
  const near = camera.clipStart && camera.clipStart > 0 ? camera.clipStart : 0.1;
  const far = camera.clipEnd && camera.clipEnd > 0 ? camera.clipEnd : 1000;
  const local = (p: THREE.Vector3) => p.clone().sub(origin).applyMatrix4(toLocal);
  const inside = (l: THREE.Vector3) => {
    const depth = -l.z;
    return depth >= near && depth <= far && Math.abs(l.x) <= depth * tanH && Math.abs(l.y) <= depth * tanV;
  };
  return scene.assets.filter((asset) => !asset.hidden).map((asset) => {
    const box = objectBox({ kind: 'asset', index: 0, object: asset }, modelBounds);
    const corners: THREE.Vector3[] = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
    const locals = corners.map(local);
    const centre = local(new THREE.Vector3((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2));
    const countIn = locals.filter(inside).length;
    const allBehind = locals.every((l) => -l.z < near);
    const depth = Math.max(1e-6, -centre.z);
    const visibility: Visibility = countIn === 8 ? 'in-frame' : countIn > 0 ? 'partly' : allBehind ? 'behind' : 'outside';
    return {
      id: asset.id,
      name: asset.name,
      visibility,
      distance: r3(centre.length()),
      frameX: centre.z < 0 ? r3(centre.x / (depth * tanH)) : 0,
      frameY: centre.z < 0 ? r3(centre.y / (depth * tanV)) : 0,
    };
  });
};

/** Width, height and depth of a box in metres (three.js axes: x, y up, z). */
export const boxSize = (box: Box): SetDesignTransform => ({ x: r3(box.max.x - box.min.x), y: r3(box.max.y - box.min.y), z: r3(box.max.z - box.min.z) });
