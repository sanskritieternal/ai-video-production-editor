import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLockQuestion, lockFlags, locksToCheck, parseLockAnswer } from './lockCheck.ts';
import { mergeQa } from './shotChecks.ts';

test('only locked and scene-dependent locks are checked, once each', () => {
  const locks = ['red scarf', 'seven white horses', 'gold crown', 'face', 'red scarf'];
  assert.deepEqual(locksToCheck(locks, { 'seven white horses': 'flexible', 'gold crown': 'na', face: 'scene' }), ['red scarf', 'face']);
  assert.deepEqual(locksToCheck(undefined, undefined), []);
});

test('the question lists every lock and asks for JSON; with no locks there is no question', () => {
  const question = buildLockQuestion(['red scarf', 'scar over left eye']);
  assert.match(question, /1\. red scarf; 2\. scar over left eye/);
  assert.match(question, /"visible"/);
  assert.equal(buildLockQuestion([]), '');
  assert.equal(buildLockQuestion(['  ']), '');
});

test('the answer is matched to the locks; anything unreadable stays unclear, never absent', () => {
  const locks = ['red scarf', 'scar over left eye', 'gold crown'];
  const answer = 'Here you go: {"locks":[{"lock":"Red Scarf","visible":true},{"lock":"scar over left eye","visible":false}]}';
  assert.deepEqual(parseLockAnswer(answer, locks), [
    { lock: 'red scarf', sighting: 'present' },
    { lock: 'scar over left eye', sighting: 'absent' },
    { lock: 'gold crown', sighting: 'unclear' },
  ]);
  assert.deepEqual(parseLockAnswer('{"locks":[{"lock":"red scarf","visible":null}]}', ['red scarf']), [{ lock: 'red scarf', sighting: 'unclear' }]);
  for (const bad of ['', 'no json here', '{"locks": "x"}', '{broken', '{"locks":[null, 4]}']) {
    assert.ok(parseLockAnswer(bad, locks).every((result) => result.sighting === 'unclear'), bad);
  }
});

test('a missing lock becomes one flag; a present or unclear lock raises nothing', () => {
  const flags = lockFlags([
    { lock: 'red scarf', sighting: 'present' }, { lock: 'scar', sighting: 'absent' }, { lock: 'crown', sighting: 'unclear' },
  ], 'Mira');
  assert.equal(flags.length, 1);
  assert.equal(flags[0].code, 'lock-absent');
  assert.match(flags[0].message, /Mira should have "scar"/);
  assert.match(lockFlags([{ lock: 'x', sighting: 'absent' }], '')[0].message, /^The character should have/);
});

test('a lock check replaces only the lock flags of the last check and keeps the others', () => {
  const first = mergeQa(undefined, [{ code: 'text-extra', message: 'a' }, { code: 'lock-absent', message: 'b' }], ['text', 'lock'], '2026-12-14T10:00:00Z');
  const second = mergeQa(first, [], ['lock'], '2026-12-14T11:00:00Z');
  assert.deepEqual(second.flags.map((flag) => flag.code), ['text-extra']);
  assert.deepEqual([...second.checked].sort(), ['lock', 'text']);
});
