// consistencyLocks written with commas and no semicolon become ONE lock in the app (it makes one lock for each semicolon), so a lock state cannot name a single
// detail of it. Both checkers warn about such a line (GEN-039); a comma inside one lock that also has a semicolon is fine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { checkProject, type CheckContext, type ProjectFiles } from './core.ts';

const here = (path: string) => new URL(path, import.meta.url);
const library = JSON.parse(readFileSync(here('./fixtures/library.json'), 'utf8')) as { nicheIds: string[]; structures: CheckContext['structures']; frameMinSeconds: number };
const ctx: CheckContext = { nicheIds: library.nicheIds, structures: library.structures, frameMinSeconds: library.frameMinSeconds };
const FILES: Record<string, string> = { brief: '1_Brief.md', research: '2_Research.md', bible: '3_Production_Bible.md', script: '4_Script.txt', shots: '5_Shots.md', youtube: '6_YouTube.md' };
const ONE_LOCK = /consistencyLocks has commas and no semicolon/;

const load = (base: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [key, rel] of Object.entries(FILES)) {
    const url = here(`./fixtures/${base}/${rel}`);
    if (existsSync(url)) out[key] = readFileSync(url, 'utf8').replace(/\r\n?/g, '\n');
  }
  return out;
};
const meeraWith = (locks: string) => {
  const files = load('makar');
  const was = 'consistencyLocks: two short plaits with red ribbons; mustard kurta; red dupatta at the waist; barefoot';
  assert.ok(files.bible.includes(was));
  files.bible = files.bible.replace(was, `consistencyLocks: ${locks}`);
  return checkProject(files as ProjectFiles, ctx);
};

test('a project that writes its locks with semicolons gets no such warning', () => {
  const got = checkProject(load('makar') as ProjectFiles, ctx);
  assert.equal(got.warnings.filter((warning) => ONE_LOCK.test(warning)).length, 0);
});

test('the juno fixture writes three characters\' locks with commas: one warning each, naming the character', () => {
  const got = checkProject(load('juno') as ProjectFiles, ctx);
  const warned = got.warnings.filter((warning) => ONE_LOCK.test(warning));
  assert.deepEqual(warned.map((warning) => warning.match(/§7: (\S+) /)![1]).sort(), ['CH-BOLT', 'CH-JUNO', 'CH-SPARROW']);
  assert.equal(warned[0], `3_Production_Bible.md §7: ${warned[0].match(/§7: (\S+) /)![1]} consistencyLocks has commas and no semicolon, so the app reads it as ONE lock; separate the locks with semicolons (a; b; c)`);
  assert.deepEqual(got.errors, checkProject(load('juno') as ProjectFiles, ctx).errors, 'it is a warning, never an error');
});

test('a comma list with no semicolon is warned about; adding a semicolon, or a single lock without commas, is not', () => {
  const commas = meeraWith('two short plaits with red ribbons, mustard kurta, red dupatta at the waist, barefoot');
  assert.deepEqual(commas.warnings.filter((warning) => ONE_LOCK.test(warning)).map((warning) => warning.match(/§7: (\S+) /)![1]), ['CH-MEERA']);
  assert.equal(meeraWith('two short plaits with red ribbons; mustard kurta, cotton; barefoot').warnings.filter((warning) => ONE_LOCK.test(warning)).length, 0, 'a comma inside one of several locks is fine');
  assert.equal(meeraWith('two short plaits with red ribbons').warnings.filter((warning) => ONE_LOCK.test(warning)).length, 0, 'one lock with no comma is fine');
});
