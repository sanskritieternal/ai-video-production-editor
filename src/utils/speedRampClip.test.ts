import test from 'node:test';
import assert from 'node:assert/strict';
import { planSpeedRamp } from './speedRampClip.ts';
import type { TimelineClip } from '../types.ts';

const clip = (extra: Partial<TimelineClip> = {}) => ({ id: 'a', mediaId: 'm', trackId: 'v1', start: 0, end: 4, duration: 4, sourceIn: 0, sourceOut: 4, speed: 1, ...extra }) as TimelineClip;

test('a slow-down ramp makes the clip longer when there is room', () => {
  const result = planSpeedRamp(clip(), [clip()], { from: 1, to: 0.5 });
  assert.deepEqual(result.ramp, { from: 1, to: 0.5, ease: 'linear' });
  assert.ok(result.playsInSeconds > 4);
  assert.equal(result.clip.end, result.playsInSeconds);
  assert.equal(result.note, undefined);
});

test('the length stays when the next clip is in the way, and says so', () => {
  const next = clip({ id: 'b', start: 4, end: 8 });
  const result = planSpeedRamp(clip(), [clip(), next], { from: 1, to: 0.5 });
  assert.equal(result.clip.end, 4);
  assert.match(result.note || '', /not changed/);
  assert.ok(result.ramp);
});

test('fit false keeps the length; remove takes the ramp away', () => {
  assert.equal(planSpeedRamp(clip(), [], { from: 2, to: 2, fit: false }).clip.end, 4);
  const ramped = clip({ speedRamp: { from: 1, to: 0.5, ease: 'linear' }, end: 6 });
  const removed = planSpeedRamp(ramped, [ramped], { remove: true });
  assert.equal(removed.clip.speedRamp, undefined);
  assert.equal(removed.clip.end, 4);
});

test('bad input is refused', () => {
  assert.throws(() => planSpeedRamp(clip(), [], {}), /from and to/);
  assert.throws(() => planSpeedRamp(clip(), [], { from: 20 }), /between/);
  assert.throws(() => planSpeedRamp(clip(), [], { to: 1, ease: 'bouncy' }), /ease must be/);
  assert.throws(() => planSpeedRamp(clip(), [], { remove: true }), /no speed ramp/);
});

test('cut_speed_ramp changes only the asked clip, and refuses a still picture or a locked track', async () => {
  await import('../mcp/modules/cutTools.ts');
  const { listStudioToolModules } = await import('../mcp/toolModules.ts');
  const tool = listStudioToolModules().flatMap((m) => m.tools).find((t) => t.name === 'cut_speed_ramp')!;
  let saved: TimelineClip[] = [];
  const state = { selectedClipId: 'a', timelineClips: [clip(), clip({ id: 'b', trackId: 'v2' })], mediaItems: [{ id: 'm', type: 'video' }], timelineTracks: [{ id: 'v1' }, { id: 'v2' }] };
  const ctx = { getState: () => state, actions: { setTimelineClips: (next: TimelineClip[]) => { saved = next; } } } as never;
  const reply = await tool.handler({ from: 2, to: 1 }, ctx) as { ramp: unknown; end: number };
  assert.deepEqual(reply.ramp, { from: 2, to: 1, ease: 'linear' });
  assert.ok(reply.end < 4);
  assert.equal(saved[1].speedRamp, undefined);
  state.timelineTracks = [{ id: 'v1', isLocked: true } as never];
  assert.throws(() => tool.handler({ from: 2 }, ctx), /locked/);
  state.mediaItems = [{ id: 'm', type: 'image' }];
  assert.throws(() => tool.handler({ from: 2 }, ctx), /video clip/);
});
