import test from 'node:test';
import assert from 'node:assert/strict';

import type { SetDesignState } from '../types';
import { channelRows, channelsForType, editKeyChannels, fractionToTime, formatTime, keyChannels, keyHasChannel, nextKeyTime, previousKeyTime, rulerMarks, timeToFrame, timeToPercent, timelineRows } from './timelineMath.ts';
import { createDefaultSetDesignState } from './sceneModel.ts';

const v = (x: number, y: number, z: number) => ({ x, y, z });
const animation = { durationS: 5, fps: 24, tracks: { box: [{ id: 'k1', time: 0, position: v(0, 0, 0) }, { id: 'k2', time: 2, position: v(1, 0, 0) }], 'camera-main': [{ id: 'k3', time: 3.5, lensMm: 50 }] } };

test('time and ruler position convert both ways, snapped to frames', () => {
  assert.equal(timeToPercent(2.5, 5), 50);
  assert.equal(timeToPercent(9, 5), 100);
  assert.equal(timeToPercent(1, 0), 0);
  assert.equal(fractionToTime(0.5, { durationS: 5, fps: 24 }), 2.5);
  assert.equal(fractionToTime(0.333, { durationS: 5, fps: 24 }), 1.667);
  assert.equal(fractionToTime(2, { durationS: 5, fps: 24 }), 5);
  assert.equal(fractionToTime(-1, { durationS: 5, fps: 24 }), 0);
  assert.equal(fractionToTime(Number.NaN, { durationS: 5, fps: 24 }), 0);
  assert.equal(timeToFrame(1.25, 24), 30);
  assert.equal(formatTime(1.25, 24), '1.25 s (frame 30)');
});

test('next and previous key step over all tracks', () => {
  assert.equal(nextKeyTime(animation, 0), 2);
  assert.equal(nextKeyTime(animation, 2), 3.5);
  assert.equal(nextKeyTime(animation, 3.5), null);
  assert.equal(previousKeyTime(animation, 3.5), 2);
  assert.equal(previousKeyTime(animation, 2), 0);
  assert.equal(previousKeyTime(animation, 0), null);
  assert.equal(nextKeyTime({ durationS: 5, fps: 24, tracks: {} }, 0), null);
});

test('rows: animated objects, plus selected ones without keys; gone objects are skipped', () => {
  const base = createDefaultSetDesignState();
  const scene: SetDesignState = {
    ...base,
    assets: [
      { id: 'box', name: 'Crate', kind: 'primitive', primitive: 'box', position: v(0, 0, 0), rotation: v(0, 0, 0), scale: v(1, 1, 1) },
      { id: 'ball', name: 'Ball', kind: 'primitive', primitive: 'sphere', position: v(0, 0, 0), rotation: v(0, 0, 0), scale: v(1, 1, 1) },
    ],
    animation: { ...animation, tracks: { ...animation.tracks, ghost: [{ id: 'k9', time: 1, power: 3 }] } },
  };
  const rows = timelineRows(scene, []);
  assert.deepEqual(rows.map((r) => r.id), ['box', 'camera-main']);
  assert.equal(rows[1].type, 'camera');
  const withSelection = timelineRows(scene, ['ball']);
  assert.deepEqual(withSelection.map((r) => [r.id, r.empty]), [['box', false], ['ball', true], ['camera-main', false]]);
});

test('ruler marks fit the width', () => {
  assert.deepEqual(rulerMarks(5, 350), [0, 1, 2, 3, 4, 5]);
  assert.ok(rulerMarks(600, 700).length <= 12);
  assert.deepEqual(rulerMarks(0, 500), [0]);
});

test('channels of a key: which it sets, which a row type can carry, dope sheet lines', () => {
  const keys = [
    { id: 'a', time: 0, position: v(0, 0, 0), rotation: v(0, 0, 0) },
    { id: 'b', time: 1, position: v(1, 0, 0) },
    { id: 'c', time: 2, scale: v(2, 2, 2) },
  ];
  assert.deepEqual(keyChannels(keys[0]), ['location', 'rotation']);
  assert.equal(keyHasChannel(keys[1], 'rotation'), false);
  assert.deepEqual(channelsForType('camera'), ['location', 'rotation', 'lens']);
  assert.deepEqual(channelsForType('sun'), ['location', 'rotation', 'power']);
  assert.deepEqual(channelsForType('box'), ['location', 'rotation', 'scale']);
  const lines = channelRows(keys);
  assert.deepEqual(lines.map((l) => [l.channel, l.keys.map((k) => k.id)]), [['location', ['a', 'b']], ['rotation', ['a']], ['scale', ['c']]]);
  assert.deepEqual(channelRows([]), []);
});

test('editing a key: values, clearing channels, and the refusals', () => {
  const base = { durationS: 5, fps: 24, tracks: { box: [{ id: 'a', time: 0, position: v(0, 0, 0), rotation: v(1, 2, 3) }, { id: 'b', time: 1, lensMm: 35 }] } };
  const moved = editKeyChannels(base, 'box', 'a', { position: v(5, 6, 7) });
  assert.deepEqual(moved.tracks.box[0].position, v(5, 6, 7));
  assert.deepEqual(moved.tracks.box[0].rotation, v(1, 2, 3));
  assert.deepEqual(base.tracks.box[0].position, v(0, 0, 0), 'input is not changed');
  const cleared = editKeyChannels(base, 'box', 'a', { clear: ['rotation'] });
  assert.equal(cleared.tracks.box[0].rotation, undefined);
  assert.deepEqual(cleared.tracks.box[1], base.tracks.box[1]);
  const added = editKeyChannels(base, 'box', 'a', { power: 2 });
  assert.equal(added.tracks.box[0].power, 2);
  const eased = editKeyChannels(base, 'box', 'b', { easing: 'step' });
  assert.equal(eased.tracks.box[1].easing, 'step');
  assert.throws(() => editKeyChannels(base, 'box', 'b', { clear: ['lens'] }), /at least one channel/);
  assert.throws(() => editKeyChannels(base, 'box', 'zz', { power: 1 }), /No keyframe/);
  assert.throws(() => editKeyChannels(base, 'ghost', 'a', { power: 1 }), /No keyframe/);
  assert.throws(() => editKeyChannels(base, 'box', 'b', { lensMm: 0 }), /above 0/);
  assert.throws(() => editKeyChannels(base, 'box', 'a', { power: -1 }), /0 or more/);
  assert.throws(() => editKeyChannels(base, 'box', 'a', { position: { x: Number.NaN, y: 0, z: 0 } }), /numbers/);
  assert.throws(() => editKeyChannels(base, 'box', 'a', { clear: ['bogus' as never] }), /Unknown channel/);
});
