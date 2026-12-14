import test from 'node:test';
import assert from 'node:assert/strict';

import { evaluateNumberExpression as ev } from './numberExpression.ts';

test('numbers, decimal comma and dot, exponents', () => {
  assert.equal(ev('7'), 7);
  assert.equal(ev('1,5'), 1.5);
  assert.equal(ev('.5'), 0.5);
  assert.equal(ev(' 2.5 '), 2.5);
  assert.equal(ev('-0.5e1'), -5);
  assert.equal(ev('1e2'), 100);
});

test('operators, brackets and precedence', () => {
  assert.equal(ev('1,2*2'), 2.4);
  assert.equal(ev('2+3*4'), 14);
  assert.equal(ev('(2+3)*4'), 20);
  assert.equal(ev('10/4'), 2.5);
  assert.equal(ev('2^3^2'), 512);
  assert.equal(ev('-(3+4)'), -7);
  assert.equal(ev('3--2'), 5);
  assert.equal(ev('+4'), 4);
});

test('anything else is refused, never run as code', () => {
  for (const bad of ['', '  ', 'abc', '1+', '(1', '1)', '1/0', '2**3', 'alert(1)', '1;2', '1..2', '--', 'Infinity', 'process', '1e999', '0x10']) {
    assert.equal(ev(bad), null, bad);
  }
});
