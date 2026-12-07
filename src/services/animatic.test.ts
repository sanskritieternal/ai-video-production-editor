import test from 'node:test';
import assert from 'node:assert/strict';
import { formatAnimaticTime, frameAt, planAnimatic, shotSeconds } from './animatic.ts';

test('shotSeconds: narration sets the time, no narration uses the default, limits apply (audit C-038)', () => {
  assert.equal(shotSeconds({ shot: 1 }, { defaultSeconds: 5 }), 5);
  assert.equal(shotSeconds({ shot: 1, voiceoverText: 'one two three four five' }), 2.5);
  assert.equal(shotSeconds({ shot: 1, voiceoverText: 'hi' }), 1.5, 'never shorter than the minimum');
  assert.equal(shotSeconds({ shot: 1, voiceoverText: 'word '.repeat(200) }), 20, 'never longer than the maximum');
});

test('planAnimatic lays the pictures end to end in shot order and lists the shots with no picture', () => {
  const plan = planAnimatic([
    { shot: 3, imageUrl: 'c.png' },
    { shot: 1, imageUrl: 'a.png', voiceoverText: 'Long ago, in a quiet valley.' },
    { shot: 2 },
  ], { defaultSeconds: 4 });
  assert.deepEqual(plan.frames.map((f) => f.shot), [1, 3]);
  assert.deepEqual(plan.skipped, [2]);
  assert.equal(plan.frames[0].start, 0);
  assert.equal(plan.frames[1].start, plan.frames[0].end, 'no gap between pictures');
  assert.equal(plan.duration, plan.frames[1].end);
  assert.equal(plan.frames[0].caption, 'Long ago, in a quiet valley.');
});

test('frameAt finds the picture at a time, holds the last one, and copes with nothing to show', () => {
  const plan = planAnimatic([{ shot: 1, imageUrl: 'a.png' }, { shot: 2, imageUrl: 'b.png' }], { defaultSeconds: 3 });
  assert.equal(frameAt(plan, 0)?.shot, 1);
  assert.equal(frameAt(plan, 2.9)?.shot, 1);
  assert.equal(frameAt(plan, 3)?.shot, 2);
  assert.equal(frameAt(plan, 999)?.shot, 2);
  assert.equal(frameAt(plan, -5)?.shot, 1);
  assert.equal(frameAt(planAnimatic([]), 1), null);
});

test('formatAnimaticTime', () => {
  assert.equal(formatAnimaticTime(0), '0:00');
  assert.equal(formatAnimaticTime(75.4), '1:15');
  assert.equal(formatAnimaticTime(-3), '0:00');
});
