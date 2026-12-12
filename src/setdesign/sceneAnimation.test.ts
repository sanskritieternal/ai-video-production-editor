import test from 'node:test';
import assert from 'node:assert/strict';

import type { SetDesignState } from '../types';
import {
  allKeyTimes,
  applyAnimationAt,
  frameTimes,
  moveKeyframe,
  normalizeAnimation,
  removeKeyframes,
  removeTracks,
  samplePose,
  upsertKeyframe,
} from './sceneAnimation.ts';
import { createDefaultSetDesignState, removeSceneObjects } from './sceneModel.ts';

let n = 0;
const makeId = (prefix: string) => `${prefix}-${++n}`;
const base = () => normalizeAnimation(undefined);
const v = (x: number, y: number, z: number) => ({ x, y, z });

test('a fresh animation is empty with a 5 second, 24 fps default', () => {
  const a = base();
  assert.equal(a.durationS, 5);
  assert.equal(a.fps, 24);
  assert.deepEqual(a.tracks, {});
});

test('linear keys interpolate and hold before the first and after the last key', () => {
  let a = base();
  a = upsertKeyframe(a, 'o', { time: 1, position: v(0, 0, 0), easing: 'linear' }, makeId).animation;
  a = upsertKeyframe(a, 'o', { time: 3, position: v(10, 4, 0) }, makeId).animation;
  const keys = a.tracks.o;
  assert.deepEqual(samplePose(keys, 0).position, v(0, 0, 0));
  assert.deepEqual(samplePose(keys, 2).position, v(5, 2, 0));
  assert.deepEqual(samplePose(keys, 9).position, v(10, 4, 0));
});

test('smooth easing is slower at the ends than linear and step holds the value', () => {
  let a = base();
  a = upsertKeyframe(a, 'o', { time: 0, position: v(0, 0, 0), easing: 'smooth' }, makeId).animation;
  a = upsertKeyframe(a, 'o', { time: 4, position: v(8, 0, 0) }, makeId).animation;
  assert.equal(samplePose(a.tracks.o, 2).position!.x, 4);
  assert.ok(samplePose(a.tracks.o, 1).position!.x < 2);
  let s = base();
  s = upsertKeyframe(s, 'o', { time: 0, position: v(0, 0, 0), easing: 'step' }, makeId).animation;
  s = upsertKeyframe(s, 'o', { time: 4, position: v(8, 0, 0) }, makeId).animation;
  assert.equal(samplePose(s.tracks.o, 3.9).position!.x, 0);
  assert.equal(samplePose(s.tracks.o, 4).position!.x, 8);
});

test('channels are independent: a key without rotation does not stop rotation between two keys that have it', () => {
  let a = base();
  a = upsertKeyframe(a, 'o', { time: 0, rotation: v(0, 0, 0), easing: 'linear' }, makeId).animation;
  a = upsertKeyframe(a, 'o', { time: 1, position: v(1, 0, 0) }, makeId).animation;
  a = upsertKeyframe(a, 'o', { time: 2, rotation: v(0, 360, 0) }, makeId).animation;
  const pose = samplePose(a.tracks.o, 1);
  assert.equal(pose.rotation!.y, 180);
  assert.equal(pose.position!.x, 1);
  assert.equal(samplePose(a.tracks.o, 0).position!.x, 1, 'position holds its only key before it');
});

test('a key within half a frame of an existing one merges instead of stacking', () => {
  let a = base();
  a = upsertKeyframe(a, 'o', { time: 1, position: v(1, 0, 0) }, makeId).animation;
  const second = upsertKeyframe(a, 'o', { time: 1.01, rotation: v(0, 90, 0) }, makeId);
  assert.equal(second.replaced, true);
  assert.equal(second.animation.tracks.o.length, 1);
  assert.deepEqual(second.animation.tracks.o[0].position, v(1, 0, 0));
  assert.deepEqual(second.animation.tracks.o[0].rotation, v(0, 90, 0));
});

test('bad keys are refused with a readable message', () => {
  const a = base();
  assert.throws(() => upsertKeyframe(a, 'o', { time: -1, position: v(0, 0, 0) }, makeId), /time of 0 seconds or more/);
  assert.throws(() => upsertKeyframe(a, 'o', { time: 1 }, makeId), /at least one value/);
  assert.throws(() => upsertKeyframe(a, 'o', { time: 1, position: v(0, 0, 0), easing: 'bounce' as never }, makeId), /easing must be/);
});

test('a key after the end grows the duration', () => {
  const a = upsertKeyframe(base(), 'o', { time: 12, position: v(0, 0, 0) }, makeId).animation;
  assert.equal(a.durationS, 12);
});

test('remove by id, time or all; an emptied track disappears', () => {
  let a = base();
  const k1 = upsertKeyframe(a, 'o', { time: 0, position: v(0, 0, 0) }, makeId); a = k1.animation;
  const k2 = upsertKeyframe(a, 'o', { time: 2, position: v(1, 0, 0) }, makeId); a = k2.animation;
  a = upsertKeyframe(a, 'o', { time: 4, position: v(2, 0, 0) }, makeId).animation;
  let r = removeKeyframes(a, 'o', { ids: [k1.key.id] });
  assert.equal(r.removed, 1);
  r = removeKeyframes(r.animation, 'o', { times: [2] });
  assert.equal(r.removed, 1);
  assert.equal(r.animation.tracks.o.length, 1);
  r = removeKeyframes(r.animation, 'o', { all: true });
  assert.equal(r.removed, 1);
  assert.equal('o' in r.animation.tracks, false);
  assert.equal(removeKeyframes(r.animation, 'o', { all: true }).removed, 0);
});

test('move a key, keep order, refuse a clash', () => {
  let a = base();
  const first = upsertKeyframe(a, 'o', { time: 0, position: v(0, 0, 0) }, makeId); a = first.animation;
  a = upsertKeyframe(a, 'o', { time: 2, position: v(1, 0, 0) }, makeId).animation;
  const moved = moveKeyframe(a, 'o', first.key.id, 3);
  assert.deepEqual(moved.tracks.o.map((k) => k.time), [2, 3]);
  assert.throws(() => moveKeyframe(a, 'o', first.key.id, 2), /already a key/);
  assert.throws(() => moveKeyframe(a, 'o', 'nope', 1), /No keyframe/);
});

test('normalize drops broken keys and sorts the rest, duration covers the last key', () => {
  const a = normalizeAnimation({
    durationS: 2,
    fps: 24,
    tracks: {
      o: [
        { id: 'b', time: 4, position: v(1, 0, 0) },
        { id: 'a', time: 1, position: v(0, 0, 0) },
        { id: 'bad', time: Number.NaN, position: v(0, 0, 0) },
        { id: 'empty', time: 2 },
      ] as never,
      none: 'oops' as never,
    },
  });
  assert.deepEqual(a.tracks.o.map((k) => k.id), ['a', 'b']);
  assert.equal(a.durationS, 4);
  assert.equal('none' in a.tracks, false);
});

test('applyAnimationAt moves keyed objects only and returns the same scene when nothing changes', () => {
  let scene: SetDesignState = createDefaultSetDesignState();
  scene = { ...scene, assets: [
    { id: 'a', name: 'A', kind: 'primitive', primitive: 'box', position: v(0, 0.5, 0), rotation: v(0, 0, 0), scale: v(1, 1, 1) },
    { id: 'b', name: 'B', kind: 'primitive', primitive: 'box', position: v(5, 0.5, 0), rotation: v(0, 0, 0), scale: v(1, 1, 1) },
  ] };
  let anim = base();
  anim = upsertKeyframe(anim, 'a', { time: 0, position: v(0, 0.5, 0), scale: v(1, 1, 1), easing: 'linear' }, makeId).animation;
  anim = upsertKeyframe(anim, 'a', { time: 2, position: v(4, 0.5, 0), scale: v(2, 2, 2) }, makeId).animation;
  anim = upsertKeyframe(anim, 'camera-main', { time: 0, lensMm: 35, easing: 'linear' }, makeId).animation;
  anim = upsertKeyframe(anim, 'camera-main', { time: 2, lensMm: 85 }, makeId).animation;
  anim = upsertKeyframe(anim, 'light-key', { time: 0, power: 2, easing: 'linear' }, makeId).animation;
  anim = upsertKeyframe(anim, 'light-key', { time: 2, power: 6 }, makeId).animation;
  scene = { ...scene, animation: anim };
  const at1 = applyAnimationAt(scene, 1);
  assert.equal(at1.assets[0].position.x, 2);
  assert.equal(at1.assets[0].scale.x, 1.5);
  assert.equal(at1.assets[1], scene.assets[1], 'unkeyed object is the very same object');
  assert.equal(at1.cameras![0].lensMm, 60);
  assert.equal(at1.lights[0].power, 4);
  const again = applyAnimationAt(at1, 1);
  assert.equal(again, at1, 'nothing to change returns the scene itself');
  assert.equal(applyAnimationAt(at1, 99).assets[0].position.x, 4, 'clamps past the end');
  const noAnim = createDefaultSetDesignState();
  assert.equal(applyAnimationAt(noAnim, 1), noAnim);
});

test('loop wraps time around the duration', () => {
  let scene: SetDesignState = createDefaultSetDesignState();
  scene = { ...scene, assets: [{ id: 'a', name: 'A', kind: 'primitive', primitive: 'box', position: v(0, 0, 0), rotation: v(0, 0, 0), scale: v(1, 1, 1) }] };
  let anim = normalizeAnimation({ durationS: 4, fps: 24, loop: true, tracks: {} });
  anim = upsertKeyframe(anim, 'a', { time: 0, position: v(0, 0, 0), easing: 'linear' }, makeId).animation;
  anim = upsertKeyframe(anim, 'a', { time: 4, position: v(8, 0, 0) }, makeId).animation;
  scene = { ...scene, animation: anim };
  assert.equal(applyAnimationAt(scene, 5).assets[0].position.x, 2);
});

test('deleting an object drops its track and group membership', () => {
  let scene: SetDesignState = createDefaultSetDesignState();
  scene = { ...scene, assets: [{ id: 'a', name: 'A', kind: 'primitive', primitive: 'box', position: v(0, 0, 0), rotation: v(0, 0, 0), scale: v(1, 1, 1) }] };
  scene.animation = upsertKeyframe(base(), 'a', { time: 0, position: v(0, 0, 0) }, makeId).animation;
  scene.groups = [{ id: 'g', name: 'G', memberIds: ['a'] }];
  const next = removeSceneObjects(scene, ['a']);
  assert.deepEqual(next.animation!.tracks, {});
  assert.deepEqual(next.groups, []);
  assert.equal(removeTracks(undefined, ['a']), undefined);
});

test('key times and frame times', () => {
  let a = normalizeAnimation({ durationS: 1, fps: 4, tracks: {} });
  a = upsertKeyframe(a, 'x', { time: 0.5, position: v(0, 0, 0) }, makeId).animation;
  a = upsertKeyframe(a, 'y', { time: 0.5, position: v(0, 0, 0) }, makeId).animation;
  a = upsertKeyframe(a, 'y', { time: 1, position: v(0, 0, 0) }, makeId).animation;
  assert.deepEqual(allKeyTimes(a), [0.5, 1]);
  assert.deepEqual(frameTimes(a), [0, 0.25, 0.5, 0.75, 1]);
  assert.deepEqual(frameTimes(a, 2), [0, 0.5, 1]);
});
