import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROJECT_SCHEMA_VERSION,
  applyPassthrough,
  checkSchemaVersion,
  extractPassthrough,
  forgetPassthroughForTests,
  readFileVersion,
  recalledPassthrough,
  rememberPassthrough,
  runMigrations,
} from './projectSchema.ts';

test('a missing or odd version reads as 1, a numeric one as itself', () => {
  assert.equal(readFileVersion({}), 1);
  assert.equal(readFileVersion(null), 1);
  assert.equal(readFileVersion({ version: 'x' }), 1);
  assert.equal(readFileVersion({ version: -3 }), 1);
  assert.equal(readFileVersion({ version: 2 }), 2);
  assert.equal(readFileVersion({ version: 3.9 }), 3);
});

test('a file newer than this build is flagged, equal and older are fine', () => {
  assert.deepEqual(checkSchemaVersion(PROJECT_SCHEMA_VERSION + 1), { state: 'newer', fileVersion: PROJECT_SCHEMA_VERSION + 1, supported: PROJECT_SCHEMA_VERSION });
  assert.equal(checkSchemaVersion(PROJECT_SCHEMA_VERSION).state, 'ok');
  assert.equal(checkSchemaVersion(1).state, 'ok');
});

test('unknown top-level keys are carried through, known ones are not', () => {
  const file = { version: 2, name: 'x', storyBible: {}, laterFeature: { scenes: [1, 2] }, futureThing: 'kept', recovery: null };
  assert.deepEqual(extractPassthrough(file), { laterFeature: { scenes: [1, 2] }, futureThing: 'kept' });
  assert.deepEqual(extractPassthrough(null), {});
});

test('load then save keeps an unknown key byte-equal', () => {
  const file = { version: 2, name: 'x', laterFeature: { scenes: [{ id: 'a', camera: [1, 2, 3] }] } };
  const bag = extractPassthrough(file);
  const saved = applyPassthrough({ version: 2, name: 'x' }, bag);
  assert.equal(JSON.stringify(saved.laterFeature), JSON.stringify(file.laterFeature));
});

test('a key the saver knows always beats a passthrough key of the same name', () => {
  const saved = applyPassthrough({ name: 'new' }, { name: 'stale', other: 1 });
  assert.equal(saved.name, 'new');
  assert.equal((saved as Record<string, unknown>).other, 1);
  assert.deepEqual(applyPassthrough({ a: 1 }, undefined), { a: 1 });
});

test('migrations run in order and each must raise the version by one', () => {
  const steps = [
    { from: 2, to: 3, migrate: (p: Record<string, unknown>) => ({ ...p, addedInV3: true }) },
    { from: 3, to: 4, migrate: (p: Record<string, unknown>) => ({ ...p, addedInV4: true }) },
  ];
  const result = runMigrations({ version: 2, name: 'p' }, steps, 4);
  assert.equal(result.migrated, true);
  assert.equal(result.to, 4);
  assert.equal(result.project.version, 4);
  assert.equal(result.project.addedInV3, true);
  assert.equal(result.project.addedInV4, true);
  assert.throws(() => runMigrations({ version: 2 }, [{ from: 2, to: 4, migrate: (p) => p }], 4));
});

test('with no migration step the file is left alone', () => {
  const input = { version: 2, name: 'p' };
  const result = runMigrations(input, [], 3);
  assert.equal(result.migrated, false);
  assert.equal(result.project, input);
});

test('the shipped migration list is a no-op for a version 2 file', () => {
  const input = { version: 2, name: 'p' };
  assert.equal(runMigrations(input).migrated, false);
});

test('passthrough is remembered per folder and cleared when empty', () => {
  forgetPassthroughForTests();
  rememberPassthrough('/p/one', { laterFeature: 1 });
  assert.deepEqual(recalledPassthrough('/p/one'), { laterFeature: 1 });
  assert.equal(recalledPassthrough('/p/two'), undefined);
  rememberPassthrough('/p/one', {});
  assert.equal(recalledPassthrough('/p/one'), undefined);
});
