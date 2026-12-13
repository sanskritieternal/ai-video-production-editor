/**
 * Groups for the set design scene (APP-718). A group is a named list of object ids. Moving,
 * turning or scaling a group changes every member about one pivot; the members stay ordinary
 * objects, so every viewport, render and export that already exists draws them
 * the same way. An object is in at most one group. A group can sit inside another group (parentId),
 * which gives the outliner a tree; moving the outer group moves everything below it (members are
 * not stored relative to the parent, so nothing else has to know about it). All functions are pure.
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

/** Groups that sit directly inside a group. */
export const childGroups = (scene: SetDesignState, groupId: string) => getGroups(scene).filter((g) => g.parentId === groupId);

/** The group and every group below it, outermost first. Stops at a loop in broken data. */
export const groupAndDescendants = (scene: SetDesignState, group: SetDesignGroup): SetDesignGroup[] => {
  const out: SetDesignGroup[] = [];
  const seen = new Set<string>();
  const visit = (g: SetDesignGroup) => {
    if (seen.has(g.id)) return;
    seen.add(g.id);
    out.push(g);
    childGroups(scene, g.id).forEach(visit);
  };
  visit(group);
  return out;
};

/** Ids of every object in the group and in the groups below it. */
export const allMemberIds = (scene: SetDesignState, group: SetDesignGroup): string[] => {
  const ids: string[] = [];
  for (const g of groupAndDescendants(scene, group)) for (const id of g.memberIds) if (!ids.includes(id)) ids.push(id);
  return ids;
};

export type GroupNode = { group: SetDesignGroup; depth: number; children: GroupNode[] };

/** The groups as a tree for the outliner: top-level groups first, children under their parent. */
export const groupTree = (scene: SetDesignState): GroupNode[] => {
  const groups = getGroups(scene);
  const ids = new Set(groups.map((g) => g.id));
  const seen = new Set<string>();
  const build = (group: SetDesignGroup, depth: number): GroupNode => {
    seen.add(group.id);
    return { group, depth, children: groups.filter((g) => g.parentId === group.id && !seen.has(g.id)).map((g) => build(g, depth + 1)) };
  };
  const roots = groups.filter((g) => !g.parentId || !ids.has(g.parentId) || g.parentId === g.id);
  const tree = roots.map((g) => build(g, 0));
  // A loop in stored data would hide its groups; show what is left at the top.
  for (const g of groups) if (!seen.has(g.id)) tree.push(build(g, 0));
  return tree;
};

/** Put a group inside another group (parent = null takes it out). A group cannot go inside itself or below itself. */
export const setGroupParent = (scene: SetDesignState, key: string, parentKey: string | null): { scene: SetDesignState; group: SetDesignGroup } => {
  const group = findGroup(scene, key);
  if (!group) throw new Error(`No group "${key}". Call setdesign_get_scene for the groups.`);
  let parentId: string | undefined;
  if (parentKey) {
    const parent = findGroup(scene, parentKey);
    if (!parent) throw new Error(`No group "${parentKey}". Call setdesign_get_scene for the groups.`);
    if (groupAndDescendants(scene, group).some((g) => g.id === parent.id)) throw new Error('A group cannot go inside itself or inside a group below it.');
    parentId = parent.id;
  }
  const next: SetDesignGroup = { ...group };
  if (parentId) next.parentId = parentId; else delete next.parentId;
  return { scene: { ...scene, groups: getGroups(scene).map((g) => (g.id === group.id ? next : g)) }, group: next };
};

/** Drop groups with no objects and no groups inside; groups inside a dropped group move up one level. */
const pruneGroups = (groups: SetDesignGroup[]): SetDesignGroup[] => {
  let list = groups;
  for (;;) {
    const parents = new Set(list.map((g) => g.parentId).filter(Boolean));
    const empty = list.filter((g) => g.memberIds.length === 0 && !parents.has(g.id));
    if (!empty.length) break;
    const gone = new Set(empty.map((g) => g.id));
    list = list.filter((g) => !gone.has(g.id));
  }
  return list;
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
  const others = pruneGroups(getGroups(scene).map((g) => ({ ...g, memberIds: g.memberIds.filter((id) => !memberIds.includes(id)) })));
  return { scene: { ...scene, groups: [...others, group] }, group };
};

export const dissolveGroup = (scene: SetDesignState, key: string): { scene: SetDesignState; group: SetDesignGroup } => {
  const group = findGroup(scene, key);
  if (!group) throw new Error(`No group "${key}". Call setdesign_get_scene for the groups.`);
  // Groups inside the dissolved one move up to its parent.
  const groups = getGroups(scene).filter((g) => g.id !== group.id).map((g): SetDesignGroup => {
    if (g.parentId !== group.id) return g;
    const up = { ...g };
    if (group.parentId) up.parentId = group.parentId; else delete up.parentId;
    return up;
  });
  return { scene: { ...scene, groups }, group };
};

/** Forget deleted objects: members go, a group with nobody left goes too. */
export const removeGroupMembers = (scene: SetDesignState, objectIds: string[]): SetDesignState => {
  if (!scene.groups) return scene;
  const drop = new Set(objectIds);
  if (!getGroups(scene).some((g) => g.memberIds.some((id) => drop.has(id)))) return scene;
  const groups = pruneGroups(getGroups(scene).map((g) => ({ ...g, memberIds: g.memberIds.filter((id) => !drop.has(id)) })));
  return { ...scene, groups };
};

/** Existing members of a group (a member that vanished is skipped). */
export const groupMembers = (scene: SetDesignState, group: SetDesignGroup) =>
  group.memberIds.map((id) => findSceneObject(scene, id)).filter((ref): ref is NonNullable<typeof ref> => !!ref);

const centreOf = (members: ReturnType<typeof groupMembers>): SetDesignTransform => {
  if (!members.length) return { x: 0, y: 0, z: 0 };
  const sum = members.reduce((acc, ref) => {
    const p = ref.object.position || { x: 0, y: 0, z: 0 };
    return { x: acc.x + p.x, y: acc.y + p.y, z: acc.z + p.z };
  }, { x: 0, y: 0, z: 0 });
  return { x: sum.x / members.length, y: sum.y / members.length, z: sum.z / members.length };
};

/** Centre of a group's objects, including the groups inside it. */
export const groupCentre = (scene: SetDesignState, group: SetDesignGroup): SetDesignTransform =>
  centreOf(allMemberIds(scene, group).map((id) => findSceneObject(scene, id)).filter((ref): ref is NonNullable<typeof ref> => !!ref));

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
  const members = allMemberIds(scene, group).map((id) => findSceneObject(scene, id)).filter((ref): ref is NonNullable<typeof ref> => !!ref);
  const locked = members.find((ref) => 'locked' in ref.object && ref.object.locked);
  if (locked) throw new Error(`${locked.object.name || locked.object.id} is locked, so the group cannot move.`);
  const factor = change.scale === undefined ? 1 : change.scale;
  if (!Number.isFinite(factor) || factor <= 0) throw new Error('scale must be a number above 0.');
  const pivot = change.pivot || centreOf(members);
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
