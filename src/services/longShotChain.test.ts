import test from 'node:test';
import assert from 'node:assert/strict';
import { describePlan, planLongShot, wantedSeconds, MAX_CHAINED_CLIPS } from './longShotChain.ts';

const veo = { supported: true, options: [4, 6, 8], fallback: 8 };

test('a length that fits one clip, a model with one fixed length, or no length list is not chained', () => {
  assert.equal(planLongShot(veo, 8), null);
  assert.equal(planLongShot(veo, 5), null);
  assert.equal(planLongShot({ supported: false, options: [], fallback: 5 }, 30), null);
  assert.equal(planLongShot({ supported: true, options: [], fallback: 5 }, 30), null);
});

test('the fewest clips with the least left over: 10 s is 6 + 4, 20 s is 8 + 8 + 4', () => {
  assert.deepEqual(planLongShot(veo, 10)?.segments, [6, 4]);
  assert.deepEqual(planLongShot(veo, 20)?.segments, [8, 8, 4]);
  assert.deepEqual(planLongShot(veo, 16)?.segments, [8, 8]);
  assert.deepEqual(planLongShot(veo, 9)?.segments, [6, 4], '9 s cannot be made exactly with 4, 6 and 8: 6 + 4 is the least over, cut to 9');
});

test('the plan always covers the wanted length and keeps it as the length to cut to', () => {
  for (let wanted = 9; wanted <= 60; wanted += 1) {
    const plan = planLongShot(veo, wanted);
    assert.ok(plan, `a plan for ${wanted} s`);
    assert.ok(plan.segments.reduce((a, b) => a + b, 0) >= wanted);
    assert.ok(plan.segments.every((segment) => veo.options.includes(segment)));
    assert.equal(plan.total, wanted);
  }
});

test('a model that offers one length (6 s) chains whole multiples; more than the limit is refused', () => {
  const six = { supported: true, options: [6], fallback: 6 };
  assert.deepEqual(planLongShot(six, 18)?.segments, [6, 6, 6]);
  assert.deepEqual(planLongShot(six, 13)?.segments, [6, 6, 6], '13 s needs three clips, cut to 13');
  assert.equal(planLongShot(six, 6 * MAX_CHAINED_CLIPS + 1), null);
});

test('the wanted length is the shot\'s own Length, else the Seconds setting, and the plan says what it does', () => {
  assert.equal(wantedSeconds({ clipSeconds: 20 }, 5), 20);
  assert.equal(wantedSeconds({}, 12), 12);
  assert.equal(wantedSeconds(null, 0), 5);
  assert.equal(describePlan({ segments: [8, 8, 4], total: 20 }), '3 chained clips (8 + 8 + 4 s) joined into 20 s');
  assert.equal(describePlan({ segments: [8, 4], total: 9 }), '2 chained clips (8 + 4 s) joined and cut to 9 s');
});

test('a shot with no Length of its own is wanted at the seconds its script header plans (APP-945)', async () => {
  const { plannedHeaderSeconds, wantedSeconds } = await import('./longShotChain.ts');
  assert.equal(plannedHeaderSeconds('001 / S01-01 | 8s | WS\nACTION: a boat'), 8);
  assert.equal(plannedHeaderSeconds('012 / S02-03 | 6.5 s | CU'), 6.5);
  assert.equal(plannedHeaderSeconds('no header here'), undefined);
  assert.equal(wantedSeconds({ description: '001 / S01-01 | 8s | WS' }, 4), 8);
  assert.equal(wantedSeconds({ clipSeconds: 10, description: '001 / S01-01 | 8s | WS' }, 4), 10, 'the shot Length still wins');
  assert.equal(wantedSeconds({ description: 'plain' }, 4), 4);
});
