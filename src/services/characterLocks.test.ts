import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanLockStates, formatLockStates, LOCK_GROUPS, LOCK_STATES, lockPromptLines, lockStateOf, locksToRepeat, parseLockStates,
  recognitionSignatureLine, withLockState,
} from './characterLocks.ts';

const locks = ['red scarf', 'seven white horses', 'face', 'gold crown'];

test('there are four states and the framework\'s nine groups', () => {
  assert.deepEqual(LOCK_STATES.map((state) => state.id), ['locked', 'flexible', 'scene', 'na']);
  assert.deepEqual([...LOCK_GROUPS], ['Face', 'Hair', 'Eyes', 'Body', 'Skin', 'Costume', 'Signature colours', 'Accessories', 'Species features']);
});

test('a lock with no entry is Locked, as every old lock was, and matching ignores case', () => {
  assert.equal(lockStateOf(undefined, 'red scarf'), 'locked');
  assert.equal(lockStateOf({}, 'red scarf'), 'locked');
  assert.equal(lockStateOf({ 'Red Scarf': 'scene' }, 'red scarf'), 'scene');
});

test('changing a state keeps the map small: Locked is no entry and an empty map is undefined', () => {
  let states = withLockState(undefined, 'red scarf', 'scene');
  assert.deepEqual(states, { 'red scarf': 'scene' });
  states = withLockState(states, 'face', 'flexible');
  assert.deepEqual(states, { 'red scarf': 'scene', face: 'flexible' });
  states = withLockState(states, 'RED SCARF', 'na');
  assert.deepEqual(states, { face: 'flexible', 'RED SCARF': 'na' });
  states = withLockState(states, 'face', 'locked');
  states = withLockState(states, 'RED SCARF', 'locked');
  assert.equal(states, undefined);
});

test('a removed lock leaves no state behind, and unknown states are dropped', () => {
  const states = { 'red scarf': 'scene', face: 'flexible', 'gone lock': 'na', 'gold crown': 'nonsense', 'seven white horses': 'locked' } as never;
  assert.deepEqual(cleanLockStates(locks, states), { 'red scarf': 'scene', face: 'flexible' });
  assert.equal(cleanLockStates(locks, undefined), undefined);
  assert.equal(cleanLockStates(['face'], { 'red scarf': 'scene' }), undefined);
});

test('prompt lines: Locked say must keep consistent, Scene-dependent say keep within a scene, Flexible and Not applicable are left out', () => {
  assert.deepEqual(lockPromptLines(locks, undefined), ['Must keep consistent: red scarf, seven white horses, face, gold crown']);
  assert.deepEqual(lockPromptLines(locks, { 'red scarf': 'scene', 'seven white horses': 'flexible', 'gold crown': 'na' }),
    ['Must keep consistent: face', 'Keep the same within one scene: red scarf']);
  assert.deepEqual(lockPromptLines(locks, { 'red scarf': 'na', 'seven white horses': 'na', face: 'na', 'gold crown': 'flexible' }), []);
  assert.deepEqual(lockPromptLines([], undefined), []);
  assert.deepEqual(lockPromptLines([' ', 'face '], undefined), ['Must keep consistent: face']);
});

test('what a checker must find repeated is the Locked and the Scene-dependent locks', () => {
  assert.deepEqual(locksToRepeat(locks, { 'red scarf': 'scene', 'seven white horses': 'flexible', 'gold crown': 'na' }), ['red scarf', 'face']);
  assert.deepEqual(locksToRepeat(locks, undefined), locks);
});

test('the recognition signature is one line, tidied, and empty when there is none', () => {
  assert.equal(recognitionSignatureLine('  a red scarf,\n  a silver bun. '), 'Recognisable at a glance by: a red scarf, a silver bun');
  assert.equal(recognitionSignatureLine(undefined), '');
  assert.equal(recognitionSignatureLine('   '), '');
});

test('the states as text for the bible leave out Locked ones and read back to the same map', () => {
  const states = { 'red scarf': 'scene', 'seven white horses': 'flexible', 'gold crown': 'na' } as const;
  const text = formatLockStates(locks, states);
  assert.equal(text, 'red scarf = scene-dependent; seven white horses = flexible; gold crown = not applicable');
  assert.deepEqual(parseLockStates(text, locks), { states, skipped: [] });
  assert.equal(formatLockStates(locks, undefined), '');
  assert.deepEqual(parseLockStates('', locks), { states: undefined, skipped: [] });
});

test('reading the text form: other spellings work; a missing "=", an unknown state word or an unknown lock is skipped and reported', () => {
  const { states, skipped } = parseLockStates('Red Scarf = Scene dependent; face = n/a; gold crown = maybe; no equals sign; unknown lock = flexible; seven white horses = locked', locks);
  assert.deepEqual(states, { 'red scarf': 'scene', face: 'na' });
  assert.deepEqual(skipped, ['gold crown = maybe', 'no equals sign', 'unknown lock = flexible']);
});

test('the editor builds the prompt from the lock states and puts the recognition signature first among the identity details', async () => {
  const { readFileSync } = await import('node:fs');
  const prompts = readFileSync(new URL('../workspaces/project-hub/referencePrompts.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const hub = readFileSync(new URL('../workspaces/project-hub/CharacterSheetModal.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(prompts, /extras\.push\(\.\.\.lockPromptLines\(reference\.consistencyLocks, reference\.consistencyLockStates\)\);/);
  assert.match(prompts, /extras\.push\(recognitionSignatureLine\(reference\.recognitionSignature\)\);\n\s+extras\.push\(peopleRuleFor\(reference\)\);/);
  assert.ok(hub.includes('const nextStates = cleanLockStates(nextLocks, character.consistencyLockStates);'));
  assert.ok(hub.includes('consistencyLockStates: nextStates,'));
  assert.match(hub, /withLockState\(character\.consistencyLockStates, lock, e\.target\.value as LockState\)/);
  const embedding = readFileSync(new URL('./geminiEmbeddingService.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(embedding, /lockPromptLines\(ref\.consistencyLocks, ref\.consistencyLockStates\)/);
  const types = readFileSync(new URL('../types.ts', import.meta.url), 'utf8');
  assert.match(types, /consistencyLockStates\?: Record<string, 'locked' \| 'flexible' \| 'scene' \| 'na'>;/);
  assert.match(types, /recognitionSignature\?: string;/);
});
