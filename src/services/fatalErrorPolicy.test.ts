import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decideFatalErrorAction,
  describeError,
  isAppMounted,
  isIgnorableWindowError,
  markAppMounted,
  resetAppMountedForTests,
} from './fatalErrorPolicy.ts';

test('before the app mounts an unhandled error shows the full-page overlay', () => {
  resetAppMountedForTests();
  assert.equal(isAppMounted(), false);
  assert.equal(decideFatalErrorAction(), 'overlay');
});

test('after the app mounts an unhandled error becomes a notice, never an overlay', () => {
  resetAppMountedForTests();
  markAppMounted();
  assert.equal(isAppMounted(), true);
  assert.equal(decideFatalErrorAction(), 'notify');
  resetAppMountedForTests();
});

test('the decision can be forced for a given state', () => {
  assert.equal(decideFatalErrorAction(true), 'notify');
  assert.equal(decideFatalErrorAction(false), 'overlay');
});

test('describeError reads errors, strings and odd values without throwing', () => {
  assert.equal(describeError(new Error('boom')), 'boom');
  assert.equal(describeError('plain'), 'plain');
  assert.equal(describeError({ code: 7 }), '{"code":7}');
  const cyclic: Record<string, unknown> = {};
  cyclic.self = cyclic;
  assert.equal(typeof describeError(cyclic), 'string');
  assert.equal(describeError(undefined), 'undefined');
});

test('ResizeObserver noise is ignorable, real errors are not', () => {
  assert.equal(isIgnorableWindowError('ResizeObserver loop limit exceeded'), true);
  assert.equal(isIgnorableWindowError('ResizeObserver loop completed with undelivered notifications.'), true);
  assert.equal(isIgnorableWindowError('Cannot read properties of undefined'), false);
});
