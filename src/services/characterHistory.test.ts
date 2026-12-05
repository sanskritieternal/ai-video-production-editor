import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendChanges, CHANGE_SCOPES, describeChange, lockChangeEntries, makeChange, MAX_CHANGES, parseChangeNote, pictureVersionEntry,
  resolveChangeScope, type CharacterChange,
} from './characterHistory.ts';

let counter = 0;
const makeId = () => `chg-${++counter}`;
const at = () => Date.parse('2026-11-28T10:00:00Z');
const make = (input: { what: string; from?: string; to?: string; auto?: boolean }) => makeChange(input, at, makeId);

test('there are five scopes, and a word is matched to one loosely', () => {
  assert.deepEqual(CHANGE_SCOPES.map((scope) => scope.id), ['permanent', 'arc', 'episode', 'scene', 'temporary']);
  assert.equal(resolveChangeScope('Story arc'), 'arc');
  assert.equal(resolveChangeScope('story-arc'), 'arc');
  assert.equal(resolveChangeScope(' EPISODE '), 'episode');
  assert.equal(resolveChangeScope('temp'), 'temporary');
  assert.equal(resolveChangeScope('Permanent'), 'permanent');
  assert.equal(resolveChangeScope('someday'), undefined);
  assert.equal(resolveChangeScope(''), undefined);
});

test('an entry is tidied, dated, and defaults to a permanent change; empty parts are left out', () => {
  const change = makeChange({ what: '  Cut   her hair ', from: 'long braids', to: 'short bob', reason: ' after   the fire ', scene: ' Scene 4 ' }, at, makeId);
  assert.deepEqual({ ...change, id: 'x' }, { id: 'x', at: '2026-11-28T10:00:00.000Z', what: 'Cut her hair', from: 'long braids', to: 'short bob', reason: 'after the fire', scope: 'permanent', scene: 'Scene 4' });
  const plain = makeChange({ what: 'Red scarf added', scope: 'scene', auto: true }, at, makeId);
  assert.equal(plain.scope, 'scene');
  assert.equal(plain.auto, true);
  assert.equal('from' in plain || 'reason' in plain || 'scene' in plain, false);
  assert.equal(makeChange({ what: 'x', scope: 'nonsense' as never }, at, makeId).scope, 'permanent');
  assert.equal(makeChange({ what: 'a'.repeat(500) }, at, makeId).what.length, 160);
});

test('entries are kept oldest first, an empty "what" is not added, and the log is capped', () => {
  const first = make({ what: 'One' });
  let history = appendChanges(undefined, [first, make({ what: '' })]);
  assert.deepEqual(history.map((entry) => entry.what), ['One']);
  history = appendChanges(history, [make({ what: 'Two' }), make({ what: 'Three' })]);
  assert.deepEqual(history.map((entry) => entry.what), ['One', 'Two', 'Three']);
  const many: CharacterChange[] = Array.from({ length: MAX_CHANGES + 15 }, (_, i) => make({ what: `Entry ${i}` }));
  const capped = appendChanges(history, many);
  assert.equal(capped.length, MAX_CHANGES);
  assert.equal(capped[capped.length - 1].what, `Entry ${MAX_CHANGES + 14}`);
  assert.equal(capped[0].what, 'Entry 15');
});

test('an entry is described in one line with its move, reason, scope and scene', () => {
  assert.equal(describeChange(makeChange({ what: 'Lock state: red scarf', from: 'Locked', to: 'Scene-dependent', reason: 'the scarf changes per scene', scope: 'scene', scene: 'Scene 4' }, at, makeId)),
    'Lock state: red scarf (Locked → Scene-dependent) — the scarf changes per scene [Scene, Scene 4]');
  assert.equal(describeChange(makeChange({ what: 'Cut her hair' }, at, makeId)), 'Cut her hair [Permanent]');
  assert.equal(describeChange(makeChange({ what: 'Lock added: face', to: 'Locked', auto: true }, at, makeId)), 'Lock added: face (— → Locked) [Permanent]');
});

test('adding, removing and changing the state of a lock each write one automatic entry, and nothing changed writes none', () => {
  const entries = lockChangeEntries(
    { locks: ['red scarf', 'face', 'gold crown'], states: { 'red scarf': 'scene' } },
    { locks: ['Red Scarf', 'face', 'tattoo'], states: { 'Red Scarf': 'flexible', tattoo: 'na' } },
    make,
  );
  assert.deepEqual(entries.map((entry) => [entry.what, entry.from, entry.to, entry.auto]), [
    ['Lock added: tattoo', undefined, 'Not applicable', true],
    ['Lock removed: gold crown', 'Locked', undefined, true],
    ['Lock state: Red Scarf', 'Scene-dependent', 'Flexible', true],
  ]);
  assert.deepEqual(lockChangeEntries({ locks: ['face'], states: undefined }, { locks: ['FACE'], states: undefined }, make), []);
  assert.deepEqual(lockChangeEntries({}, {}, make), []);
});

test('choosing another picture version writes one entry; choosing the same one writes none', () => {
  assert.deepEqual(pictureVersionEntry(0, 2, make) && [pictureVersionEntry(0, 2, make)!.what, pictureVersionEntry(0, 2, make)!.from, pictureVersionEntry(0, 2, make)!.to], ['Primary picture changed', 'Version 1', 'Version 3']);
  assert.equal(pictureVersionEntry(1, 1, make), undefined);
  const first = pictureVersionEntry(undefined, 0, make)!;
  assert.equal(first.from, undefined);
  assert.equal(first.to, 'Version 1');
});

test('a note as text: what | why | scope | scene, with only the first part needed, and an unknown scope is an error', () => {
  assert.deepEqual(parseChangeNote('Cut her hair | after the fire | story arc | Scene 4'), { what: 'Cut her hair', reason: 'after the fire', scope: 'arc', scene: 'Scene 4' });
  assert.deepEqual(parseChangeNote('Cut her hair'), { what: 'Cut her hair' });
  assert.deepEqual(parseChangeNote('Cut her hair | | scene'), { what: 'Cut her hair', scope: 'scene' });
  assert.match((parseChangeNote('Cut her hair | why | someday') as { error: string }).error, /"someday" is not a scope/);
  assert.match((parseChangeNote('  | why') as { error: string }).error, /needs at least what changed/);
});

test('the editor writes lock and picture changes to the history and shows a History section on the Versions tab', async () => {
  const { readFileSync } = await import('node:fs');
  const hub = readFileSync(new URL('../workspaces/project-hub/CharacterSheetModal.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(hub, /changeHistory: appendChanges\(history, lockChangeEntries\(\{ locks: character\.consistencyLocks, states: character\.consistencyLockStates \}, \{ locks: nextLocks, states: nextStates \}, newChange\)\),/);
  assert.match(hub, /lockChangeEntries\(\{ locks: character\.consistencyLocks, states: character\.consistencyLockStates \}, \{ locks: character\.consistencyLocks, states: nextStates \}, newChange\)/);
  assert.match(hub, /pictureVersionEntry\(character\.selectedVersionIndex \?\? \(imageVersions\.length - 1\), index, newChange\)/);
  assert.match(hub, /aria-label="Change history"/);
  const types = readFileSync(new URL('../types.ts', import.meta.url), 'utf8');
  assert.match(types, /changeHistory\?: import\('\.\/services\/characterHistory'\)\.CharacterChange\[\];/);
});
