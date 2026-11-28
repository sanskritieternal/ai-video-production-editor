import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatRelationship, formatRelationshipList, normalizeRelationshipKind, parseRelationshipList, RELATIONSHIP_KINDS,
  relationshipLinesForShot, unknownRelationshipNames, type CharacterRelationship,
} from './characterRelationships.ts';

let counter = 0;
const makeId = () => `rel-${++counter}`;

test('the framework\'s 18 relationship kinds are listed once each', () => {
  assert.equal(RELATIONSHIP_KINDS.length, 18);
  assert.equal(new Set(RELATIONSHIP_KINDS.map((kind) => kind.toLowerCase())).size, 18);
  assert.ok(RELATIONSHIP_KINDS.includes('Best friend') && RELATIONSHIP_KINDS.includes('Guru') && RELATIONSHIP_KINDS.includes('Rival'));
});

test('a relationship is written as "Name: kind (note)" and a list with semicolons', () => {
  assert.equal(formatRelationship({ withName: 'Bolt', kind: 'best friend', note: 'rides on her shoulder' }), 'Bolt: best friend (rides on her shoulder)');
  assert.equal(formatRelationship({ withName: ' Bolt ', kind: ' ally ' }), 'Bolt: ally');
  const list: CharacterRelationship[] = [
    { id: 'a', withName: 'Bolt', kind: 'best friend', note: 'rides on her shoulder' },
    { id: 'b', withName: 'Mother Sparrow', kind: 'ally' },
    { id: 'c', withName: '', kind: 'friend' },
    { id: 'd', withName: 'Nobody', kind: ' ' },
  ];
  assert.equal(formatRelationshipList(list), 'Bolt: best friend (rides on her shoulder); Mother Sparrow: ally');
  assert.equal(formatRelationshipList(undefined), '');
});

test('the text form is read back into entries, and bad entries are skipped and reported', () => {
  const { relationships, skipped } = parseRelationshipList('Bolt: best friend (rides on her shoulder); Mother Sparrow: ally; justaname; : friend; Ravi:  ; Ana: teacher (strict, fair)', makeId);
  assert.deepEqual(relationships.map(({ withName, kind, note }) => ({ withName, kind, note })), [
    { withName: 'Bolt', kind: 'best friend', note: 'rides on her shoulder' },
    { withName: 'Mother Sparrow', kind: 'ally', note: undefined },
    { withName: 'Ana', kind: 'teacher', note: 'strict, fair' },
  ]);
  assert.deepEqual(skipped, ['justaname', ': friend', 'Ravi:']);
  assert.ok(relationships.every((entry) => /^rel-\d+$/.test(entry.id)));
  assert.deepEqual(parseRelationshipList('', makeId), { relationships: [], skipped: [] });
  assert.deepEqual(parseRelationshipList(undefined, makeId), { relationships: [], skipped: [] });
  // Write, then read: the same entries come back.
  const written = formatRelationshipList(relationships);
  assert.deepEqual(parseRelationshipList(written, makeId).relationships.map(({ withName, kind, note }) => ({ withName, kind, note })),
    relationships.map(({ withName, kind, note }) => ({ withName, kind, note })));
});

test('a kind in the project\'s own words is matched loosely to the framework list', () => {
  assert.equal(normalizeRelationshipKind('best-friend'), 'Best friend');
  assert.equal(normalizeRelationshipKind(' GURU '), 'Guru');
  assert.equal(normalizeRelationshipKind('childhood neighbour'), 'childhood neighbour');
});

const cast = [
  { type: 'character', name: 'Juno', relationships: [{ id: '1', withName: 'Bolt', kind: 'best friend', note: 'rides on her shoulder' }, { id: '2', withName: 'Ana', kind: 'student' }] },
  { type: 'character', name: 'Bolt', relationships: [{ id: '3', withName: 'juno', kind: 'companion' }] },
  { type: 'character', name: 'Ana', relationships: [{ id: '4', withName: 'Juno', kind: 'teacher' }, { id: '5', withName: 'Ana', kind: 'self' }, { id: '6', withName: 'Ghost', kind: 'rival' }] },
  { type: 'environment', name: 'Square', relationships: [{ id: '7', withName: 'Juno', kind: 'home' }] },
];

test('a shot with two related characters gets one line per direction, in each author\'s words', () => {
  assert.deepEqual(relationshipLinesForShot(['Juno', 'Bolt'], cast), ['Juno to Bolt: best friend (rides on her shoulder)', 'Bolt to Juno: companion']);
  // Case and punctuation of the names do not matter, and a name listed twice counts once.
  assert.deepEqual(relationshipLinesForShot(['JUNO', 'bolt', 'Bolt'], cast), ['Juno to Bolt: best friend (rides on her shoulder)', 'Bolt to Juno: companion']);
  assert.deepEqual(relationshipLinesForShot(['Juno', 'Ana'], cast), ['Juno to Ana: student', 'Ana to Juno: teacher']);
});

test('nothing is said for one character, for unrelated characters, for a relationship to oneself, or for something that is not a character', () => {
  assert.deepEqual(relationshipLinesForShot(['Juno'], cast), []);
  assert.deepEqual(relationshipLinesForShot([], cast), []);
  assert.deepEqual(relationshipLinesForShot(['Bolt', 'Ana'], cast), []);
  // A name that is in the shot counts even if no character of that name exists; the editor warns about such names separately.
  assert.deepEqual(relationshipLinesForShot(['Ana', 'Ghost'], cast), ['Ana to Ghost: rival']);
  assert.deepEqual(relationshipLinesForShot(['Juno', 'Square'], cast), []);
});

test('names that match no character are reported once', () => {
  assert.deepEqual(unknownRelationshipNames(cast[2].relationships, cast), ['Ghost']);
  assert.deepEqual(unknownRelationshipNames(cast[0].relationships, cast), []);
  assert.deepEqual(unknownRelationshipNames(undefined, cast), []);
  assert.deepEqual(unknownRelationshipNames([{ id: 'x', withName: 'Ghost', kind: 'a' }, { id: 'y', withName: 'ghost', kind: 'b' }], cast), ['Ghost']);
});

test('the editor passes the relationship lines to the continuity review and to the motion prompt context, and saves the field with the reference', async () => {
  const { readFileSync } = await import('node:fs');
  const hub = readFileSync(new URL('../workspaces/ProjectHubWorkspace.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(hub, /relationships: relationshipLinesForShot\(aligned\.characters \|\| \[\], references\),/);
  assert.match(hub, /const relationshipLines = relationshipLinesForShot\(shot\.characters \|\| \[\], references\);/);
  assert.match(hub, /Relationships between the characters in this shot \(let their movement and distance show it\)/);
  const types = readFileSync(new URL('../types.ts', import.meta.url), 'utf8');
  assert.match(types, /relationships\?: import\('\.\/services\/characterRelationships'\)\.CharacterRelationship\[\];/);
});
