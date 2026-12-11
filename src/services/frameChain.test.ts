import test from 'node:test';
import assert from 'node:assert/strict';
import { chainSourceOf, chainStatuses, chainedPatch, pinnedPatch, planStartFrame, takeOf, unchainedPatch } from './frameChain.ts';
import { bestFrame, candidateTimes, parseFrameChoice, scoreFrame, usableFrames } from './chainFramePick.ts';

const shot = (n: number, scene: number, extra: Record<string, unknown> = {}) => ({ shot: n, sceneNumber: scene, sceneShotNumber: n, ...extra }) as any;
const filmed = (n: number, scene: number, extra: Record<string, unknown> = {}) =>
  shot(n, scene, { videoUrl: `v${n}`, videoVersions: [`v${n}`], selectedVideoIndex: 0, ...extra });

test('manual mode never chains and puts back a frame the chain had replaced', () => {
  const shots = [filmed(1, 1), shot(2, 1, { chainedFromShotId: '#1' })];
  assert.deepEqual(planStartFrame(shots, 2, undefined), { kind: 'own', reason: 'manual', restore: true });
});

test('a later shot of a scene continues the clip before it; the first shot keeps its own frame', () => {
  const shots = [filmed(1, 1), shot(2, 1), shot(3, 2)];
  assert.equal(planStartFrame(shots, 2, 'auto-chain').kind, 'chain');
  assert.deepEqual(planStartFrame(shots, 1, 'auto-chain'), { kind: 'own', reason: 'first-of-scene', restore: false });
  assert.equal((planStartFrame(shots, 3, 'auto-chain') as any).reason, 'first-of-scene');
});

test('"across" continues from the scene before', () => {
  const shots = [filmed(1, 1), shot(2, 2, { frameChain: 'across' })];
  assert.equal(chainSourceOf(shots, 2, 'auto-chain')?.shot, 1);
});

test('off and pinned shots keep their own frame', () => {
  assert.equal((planStartFrame([filmed(1, 1), shot(2, 1, { frameChain: 'off' })], 2, 'auto-chain') as any).reason, 'off');
  assert.equal((planStartFrame([filmed(1, 1), shot(2, 1, { frameChain: 'pinned', chainedFromShotId: '#1' })], 2, 'auto-chain') as any).restore, false);
});

test('screen order decides what is before, not the shot number', () => {
  const shots = [shot(1, 1, { sceneShotNumber: 2 }), filmed(9, 1, { sceneShotNumber: 1 })];
  assert.equal(chainSourceOf(shots, 1, 'auto-chain')?.shot, 9);
});

test('with no clip before it a shot falls back to its own frame', () => {
  assert.equal((planStartFrame([shot(1, 1), shot(2, 1)], 2, 'auto-chain') as any).reason, 'no-clip');
});

test('the start frame from before the first link is kept through later links and put back', () => {
  const from = filmed(1, 1);
  const first = { ...shot(2, 1, { startFrameUrl: 'mine' }), ...chainedPatch(shot(2, 1, { startFrameUrl: 'mine' }), 'link1', from) };
  const second = { ...first, ...chainedPatch(first, 'link2', from) };
  assert.equal(second.previousStartFrameUrl, 'mine');
  assert.equal({ ...second, ...unchainedPatch(second) }.startFrameUrl, 'mine');
  assert.deepEqual(unchainedPatch(shot(2, 1)), {});
  assert.equal({ ...second, ...pinnedPatch(second.startFrameUrl) }.chainedFromShotId, undefined);
});

test('filming a shot again marks every later link out of date', () => {
  const shots = [
    filmed(1, 1, { videoUrl: 'v1b', videoVersions: ['v1', 'v1b'], selectedVideoIndex: 1 }),
    filmed(2, 1, { chainedFromShotId: '#1', chainedFromTake: 0 }),
    filmed(3, 1, { chainedFromShotId: '#2', chainedFromTake: 0 }),
  ];
  const status = chainStatuses(shots);
  assert.equal(status.get(2)?.outOfDate, true);
  assert.equal(status.get(3)?.outOfDate, true);
  assert.equal(status.get(3)?.depth, 2);
  assert.equal(status.get(1)?.chained, false);
});

test('a link stays current when the clip address changes on save', () => {
  const shots = [filmed(1, 1, { videoUrl: 'file:///v1.mp4', videoVersions: ['file:///v1.mp4'] }), filmed(2, 1, { chainedFromShotId: '#1', chainedFromTake: 0 })];
  assert.equal(chainStatuses(shots).get(2)?.outOfDate, false);
});

test('a shot moved or removed before a link makes it out of date', () => {
  const shots = [filmed(1, 1), filmed(3, 1, { chainedFromShotId: '#2', chainedFromTake: 0 })];
  assert.equal(chainStatuses(shots).get(3)?.outOfDate, true);
});

test('takeOf reads the chosen take', () => {
  assert.equal(takeOf({ videoUrl: 'b', videoVersions: ['a', 'b'] }), 1);
  assert.equal(takeOf({ videoUrl: 'a', videoVersions: ['a', 'b'], selectedVideoIndex: 0 }), 0);
});

test('frame times cover the last 1.5 seconds, also for a short or unreadable clip', () => {
  const times = candidateTimes(8);
  assert.equal(times.length, 8);
  assert.equal(times[0], 6.5);
  assert.ok(times[7] < 8);
  assert.equal(candidateTimes(0.5)[0], 0);
  assert.deepEqual(candidateTimes(NaN), []);
});

const picture = (value: (x: number, y: number) => number) => {
  const data = new Uint8Array(32 * 32);
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) data[y * 32 + x] = value(x, y);
  return scoreFrame({ width: 32, height: 32, data });
};
const sharp = picture((x, y) => ((x + y) % 2 ? 200 : 60));
const blurred = picture((x) => 100 + x);
const black = picture(() => 2);

test('blurred and black frames are not used, and a late sharp frame wins', () => {
  assert.deepEqual(usableFrames([sharp, blurred, sharp, black]), [0, 2]);
  assert.equal(bestFrame([sharp, sharp, blurred, black]), 1);
  assert.equal(bestFrame([black, black]), -1);
  assert.equal(bestFrame([]), -1);
});

test('the model reply is read as a frame number', () => {
  assert.equal(parseFrameChoice('3', 5), 2);
  assert.equal(parseFrameChoice('Frame 5.', 5), 4);
  assert.equal(parseFrameChoice('0', 5), -1);
  assert.equal(parseFrameChoice('9', 5), null);
  assert.equal(parseFrameChoice('none', 5), null);
});

test('a link survives shots being renumbered', () => {
  const shots = [filmed(7, 1, { shotId: 'a', sceneShotNumber: 1 }), filmed(8, 1, { shotId: 'b', sceneShotNumber: 2, chainedFromShotId: 'a', chainedFromTake: 0 })];
  assert.deepEqual(chainStatuses(shots).get(8), { chained: true, fromShot: 7, depth: 1, outOfDate: false });
});
