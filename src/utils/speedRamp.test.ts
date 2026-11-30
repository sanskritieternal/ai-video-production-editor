import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { normalizeSpeedRamp, speedRampAt, speedRampAverage, speedRampDuration, speedRampTable } from './speedRamp.ts';

const require = createRequire(import.meta.url);
const cjs = require('../../electron/speed-ramp.js');

const analytic = (s0: number, s1: number, L: number) => (s0 === s1 ? L / s0 : (L * Math.log(s1 / s0)) / (s1 - s0));

test('a linear ramp plays its source in L * ln(s1/s0) / (s1 - s0) seconds', () => {
  for (const [s0, s1, L] of [[1, 0.25, 4], [0.25, 1, 4], [1, 4, 6], [2, 0.5, 3.3], [1, 1, 5], [1, 1.001, 5]] as const) {
    const got = speedRampDuration({ from: s0, to: s1, ease: 'linear' }, L);
    assert.ok(Math.abs(got - analytic(s0, s1, L)) < 1e-5, `${s0}->${s1} over ${L}: ${got} vs ${analytic(s0, s1, L)}`);
  }
});

test('100 percent to 25 percent over 4 seconds of source takes 7.39 seconds', () => {
  assert.ok(Math.abs(speedRampDuration({ from: 1, to: 0.25, ease: 'linear' }, 4) - 7.3938) < 0.001);
});

test('the eased shapes are slower or faster than the even one in the way their names say', () => {
  // Slowing from 1 to 0.25: "ease-in" keeps the speed up longer (changes late), "ease-out" slows early.
  const even = speedRampDuration({ from: 1, to: 0.25, ease: 'linear' }, 4);
  const late = speedRampDuration({ from: 1, to: 0.25, ease: 'ease-in' }, 4);
  const early = speedRampDuration({ from: 1, to: 0.25, ease: 'ease-out' }, 4);
  assert.ok(late < even && even < early, `${late} < ${even} < ${early}`);
});

test('time to source and back: the position starts at 0, ends at the source length and never goes backwards', () => {
  const ramp = { from: 1, to: 0.25, ease: 'ease-in' as const };
  const total = speedRampDuration(ramp, 4);
  assert.equal(speedRampAt(ramp, 4, 0).sourceOffset, 0);
  assert.ok(Math.abs(speedRampAt(ramp, 4, total).sourceOffset - 4) < 1e-9);
  assert.equal(speedRampAt(ramp, 4, total + 10).sourceOffset, 4);
  let last = -1;
  for (let i = 0; i <= 40; i += 1) {
    const x = speedRampAt(ramp, 4, (total * i) / 40).sourceOffset;
    assert.ok(x >= last);
    last = x;
  }
  // The pace at the start is the start speed, near the end the end speed.
  assert.ok(Math.abs(speedRampAt({ from: 1, to: 0.25, ease: 'linear' }, 4, 0).speed - 1) < 0.05);
  assert.ok(Math.abs(speedRampAt({ from: 1, to: 0.25, ease: 'linear' }, 4, 7.39).speed - 0.25) < 0.05);
  assert.ok(Math.abs(speedRampAverage({ from: 1, to: 0.25, ease: 'linear' }, 4) - 4 / 7.3938) < 0.001);
});

test('bad input is made safe', () => {
  assert.equal(normalizeSpeedRamp(undefined), null);
  assert.equal(normalizeSpeedRamp('x'), null);
  assert.deepEqual(normalizeSpeedRamp({ from: -3, to: 99, ease: 'bounce' }), { from: 1, to: 8, ease: 'linear' });
  assert.deepEqual(normalizeSpeedRamp({ from: 0.01, to: 'a' }), { from: 0.1, to: 1, ease: 'linear' });
});

test('the preview maths (TypeScript) and the export maths (electron/speed-ramp.js) agree', () => {
  for (const ease of ['linear', 'ease-in', 'ease-out'] as const) {
    const ramp = { from: 1.5, to: 0.2, ease };
    const a = speedRampTable(ramp, 3.7);
    const b = cjs.speedRampTable(ramp, 3.7);
    assert.equal(a.length, b.length);
    a.forEach((row, i) => { assert.ok(Math.abs(row.t - b[i].t) < 1e-12 && Math.abs(row.x - b[i].x) < 1e-12); });
    assert.ok(Math.abs(speedRampAt(ramp, 3.7, 2.2).sourceOffset - cjs.speedRampSourceOffset(ramp, 3.7, 2.2)) < 1e-12);
  }
  assert.deepEqual(cjs.normalizeSpeedRamp({ from: 2, to: 0.5, ease: 'ease-out' }), normalizeSpeedRamp({ from: 2, to: 0.5, ease: 'ease-out' }));
});

test('the setpts expression is one piecewise-linear map through the table', () => {
  const expr: string = cjs.buildSpeedRampSetpts({ from: 1, to: 0.25, ease: 'linear' }, 4);
  assert.match(expr, /^st\(0,\(PTS-STARTPTS\)\*TB\);\(/);
  assert.match(expr, /\)\/TB$/);
  assert.equal((expr.match(/if\(lt\(ld\(0\)/g) || []).length, 23);
});
