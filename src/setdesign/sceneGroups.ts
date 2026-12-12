/**
 * Groups for the set design scene (APP-718). A group is a named list of object ids. Moving,
 * turning or scaling a group changes every member about one pivot; the members stay ordinary
 * objects (no parent tree), so every viewport, render and export that already exists draws them
 * the same way. An object is in at most one group. All functions are pure.
 */
import * as THREE from 'three';
import type { SetDesignAsset, SetDesignCameraObject, SetDesignGroup, SetDesignLight, SetDesignState, SetDesignTransform } from '../types';
import { findSceneObject } from './sceneModel.ts';

const DEG = Math.PI / 180;
const clean = (value: number) => { const r = Math.round(value * 10000) / 10000; return Object.is(r, -0) ? 0 : r; };

export const getGroups = (scene: SetDesignState): SetDesignGroup[] =>
  (Array.isArray(scene.groups) ? scene.groups : []).filter((g) => g && typeof g.id === 'string' && Array.isArray(g.memberIds));

export const findGroup = (scene: SetDesignState, key: string): SetDesignGroup | null => {
  const wanted = key.trim().toLowerCase();
  const groups = getGroups(scene);
  return groups.find((g) => g.id === key.trim()) || groups.find((g) => g.name.trim().toLowerCase() === wanted) || null;
};

export const groupOf = (scene: SetDesignState, objectId: string): SetDesignGroup | null =>
  getGroups(scene).find((g) => g.memberIds.includes(objectId)) || null;

/** Name that no other group has: "Group", "Group.001" ... */
export const uniqueGroupName = (scene: SetDesignState, wanted: string) => {
  const base = wanted.trim().replace(/\.\d{3}$/, '') || 'Group';
  const taken = new Set(getGroups(scene).map((g) => g.name.trim().toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 1; n < 1000; n += 1) {
    const candidate = `${base}.${String(n).padStart(3, '0')}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${base}.${Date.now()}`;
};

/** Make a group of the given objects (ids or names). Members leave any group they were in. */
export const createGroup = (scene: SetDesignState, name: string, members: string[], makeId: (prefix: string) => string): { scene: SetDesignState; group: SetDesignGroup } => {
  const memberIds: string[] = [];
  for (const key of members) {
    const ref = findSceneObject(scene, key);
    if (!ref) throw new Error(`No object "${key}" in the set.`);
    if (!memberIds.includes(ref.object.id)) memberIds.push(ref.object.id);
  }
  if (memberIds.length < 1) throw new Error('A group needs at least one object.');
  const group: SetDesignGroup = { id: makeId('group'), name: uniqueGroupName(scene, name || 'Group'), memberIds };
  const others = getGroups(scene)
    .map((g) => ({ ...g, memberIds: g.memberIds.filter((id) => !memberIds.includes(id)) }))
    .filter((g) => g.memberIds.length > 0);
  return { scene: { ...scene, groups: [...others, group] }, group };
};

export const dissolveGroup = (scene: SetDesignState, key: string): { scene: SetDesignState; group: SetDesignGroup } => {
  const group = findGroup(scene, key);
  if (!group) throw new Error(`No group "${key}". Call setdesign_get_scene for the groups.`);
  return { scene: { ...scene, groups: getGroups(scene).filter((g) => g.id !== group.id) }, group };
};

/** Forget deleted objects: members go, a group with nobody left goes too. */
export const removeGroupMembers = (scene: SetDesignState, objectIds: string[]): SetDesignState => {
  if (!scene.groups) return scene;
  const drop = new Set(objectIds);
  if (!getGroups(scene).some((g) => g.memberIds.some((id) => drop.has(id)))) return scene;
  const groups = getGroups(scene).map((g) => ({ ...g, memberIds: g.memberIds.filter((id) => !drop.has(id)) })).filter((g) => g.memberIds.length > 0);
  return { ...scene, groups };
};

/** Existing members of a group (a member that vanished is skipped). */
export const groupMembers = (scene: SetDesignState, group: SetDesignGroup) =>
  group.memberIds.map((id) => findSceneObject(scene, id)).filter((ref): ref is NonNullable<typeof ref> => !!ref);

export const groupCentre = (scene: SetDesignState, group: SetDesignGroup): SetDesignTransform => {
  const members = groupMembers(scene, group);
  if (!members.length) return { x: 0, y: 0, z: 0 };
  const sum = members.reduce((acc, ref) => {
    const p = ref.object.position || { x: 0, y: 0, z: 0 };
    return { x: acc.x + p.x, y: acc.y + p.y, z: acc.z + p.z };
  }, { x: 0, y: 0, z: 0 });
  return { x: sum.x / members.length, y: sum.y / members.length, z: sum.z / members.length };
};

export type GroupTransform = {
  /** World-space move, three.js axes. */
  translate?: SetDesignTransform;
  /** World-space turn in degrees, three.js XYZ Euler, about the pivot. */
  rotate?: SetDesignTransform;
  /** Uniform scale about the pivot (the members' own scale grows with it). */
  scale?: number;
  /** Pivot point; default the centre of the members' positions. */
  pivot?: SetDesignTransform;
};

const eulerDeg = (q: THREE.Quaternion): SetDesignTransform => {
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return { x: clean(e.x / DEG), y: clean(e.y / DEG), z: clean(e.z / DEG) };
};

/** Move, turn and scale all members of a group about one pivot. Locked members stop the whole move. */
export const transformGroup = (scene: SetDesignState, key: string, change: GroupTransform): SetDesignState => {
  const group = findGroup(scene, key);
  if (!group) throw new Error(`No group "${key}". Call setdesign_get_scene for the groups.`);
  const members = groupMembers(scene, group);
  const locked = members.find((ref) => 'locked' in ref.object && ref.object.locked);
  if (locked) throw new Error(`${locked.object.name || locked.object.id} is locked, so the group cannot move.`);
  const factor = change.scale === undefined ? 1 : change.scale;
  if (!Number.isFinite(factor) || factor <= 0) throw new Error('scale must be a number above 0.');
  const pivot = change.pivot || groupCentre(scene, group);
  const turn = change.rotate ? new THREE.Quaternion().setFromEuler(new THREE.Euler(change.rotate.x * DEG, change.rotate.y * DEG, change.rotate.z * DEG, 'XYZ')) : null;
  const move = change.translate || { x: 0, y: 0, z: 0 };
  const place = (p: SetDesignTransform): SetDesignTransform => {
    const v = new THREE.Vector3(p.x - pivot.x, p.y - pivot.y, p.z - pivot.z).multiplyScalar(factor);
    if (turn) v.applyQuaternion(turn);
    return { x: clean(pivot.x + v.x + move.x), y: clean(pivot.y + v.y + move.y), z: clean(pivot.z + v.z + move.z) };
  };
  const turned = (r: SetDesignTransform | undefined): SetDesignTransform | undefined => {
    if (!turn || !r) return r;
    const own = new THREE.Quaternion().setFromEuler(new THREE.Euler(r.x * DEG, r.y * DEG, r.z * DEG, 'XYZ'));
    return eulerDeg(turn.clone().multiply(own));
  };
  const ids = new Set(members.map((ref) => ref.object.id));
  return {
    ...scene,
    assets: scene.assets.map((asset): SetDesignAsset => !ids.has(asset.id) ? asset : {
      ...asset,
      position: place(asset.position),
      rotation: turned(asset.rotation) || asset.rotation,
      scale: factor === 1 ? asset.scale : { x: clean(asset.scale.x * factor), y: clean(asset.scale.y * factor), z: clean(asset.scale.z * factor) },
    }),
    cameras: scene.cameras ? scene.cameras.map((camera): SetDesignCameraObject => !ids.has(camera.id) ? camera : { ...camera, position: place(camera.position), rotation: turned(camera.rotation) || camera.rotation }) : scene.cameras,
    lights: scene.lights.map((light): SetDesignLight => !ids.has(light.id) ? light : {
      ...light,
      ...(light.position ? { position: place(light.position) } : {}),
      ...(light.rotation ? { rotation: turned(light.rotation) } : {}),
    }),
  };
};
