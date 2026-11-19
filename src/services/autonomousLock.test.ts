import test from 'node:test';
import assert from 'node:assert/strict';
import { isAutonomousLocked, setAutonomousLock, subscribeAutonomousLock } from './autonomousLock.ts';

test('the lock tells listeners only when it changes, and stops after unsubscribing', () => {
  let calls = 0;
  const off = subscribeAutonomousLock(() => { calls += 1; });
  assert.equal(isAutonomousLocked(), false);
  setAutonomousLock(true);
  setAutonomousLock(true);
  assert.equal(isAutonomousLocked(), true);
  assert.equal(calls, 1);
  setAutonomousLock(false);
  assert.equal(calls, 2);
  off();
  setAutonomousLock(true);
  assert.equal(calls, 2);
  setAutonomousLock(false);
});
