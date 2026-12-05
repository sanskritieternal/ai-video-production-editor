/** Sync rule (plan 50): the version in package.json and the newest release in CHANGELOG.md are the same. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseChangelog } from '../services/guideDocs.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the newest release in the changelog is the version in package.json', () => {
  const { version } = JSON.parse(read('../../package.json')) as { version: string };
  assert.equal(parseChangelog(read('../../CHANGELOG.md'))[0]?.version, version);
});

test('no component writes an app version by hand', () => {
  const folder = new URL('../components/', import.meta.url);
  const typed = readdirSync(folder)
    .filter((name) => name.endsWith('.tsx'))
    .filter((name) => />\s*v\d+\.\d+\.\d+\b/.test(readFileSync(new URL(name, folder), 'utf8')));
  assert.deepEqual(typed, [], 'use APP_VERSION from config/appVersion.ts');
});
