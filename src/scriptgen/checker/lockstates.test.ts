// A lock marked Flexible or Not applicable (the character's `lockStates` line; CH-MEERA has four locks) need not be repeated in a shot prompt, and a lock state in
// the wrong form or for a lock the character does not have is a warning. The fixtures have no such line, so the frozen Python answers
// are not affected.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { checkProject, type CheckContext, type ProjectFiles } from './core.ts';

const here = (path: string) => new URL(path, import.meta.url);
const library = JSON.parse(readFileSync(here('./fixtures/library.json'), 'utf8')) as { nicheIds: string[]; structures: CheckContext['structures']; frameMinSeconds: number };
const ctx: CheckContext = { nicheIds: library.nicheIds, structures: library.structures, frameMinSeconds: library.frameMinSeconds };
const FILES: Record<string, string> = { brief: '1_Brief.md', research: '2_Research.md', bible: '3_Production_Bible.md', script: '4_Script.txt', shots: '5_Shots.md', youtube: '6_YouTube.md' };

const load = (base: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [key, rel] of Object.entries(FILES)) {
    const url = here(`./fixtures/${base}/${rel}`);
    if (existsSync(url)) out[key] = readFileSync(url, 'utf8').replace(/\r\n?/g, '\n');
  }
  return out;
};
const MISS = /repeat none of its consistencyLocks/;
const withLine = (line: string) => {
  const files = load('makar');
  assert.ok(files.bible.includes('id: CH-MEERA\n'));
  files.bible = files.bible.replace('id: CH-MEERA\n', `id: CH-MEERA\n${line}\n`);
  return checkProject(files as ProjectFiles, ctx);
};

test('the unchanged makar project warns that CH-MEERA\'s locks are not repeated in three shots', () => {
  const base = checkProject(load('makar') as ProjectFiles, ctx);
  assert.equal(base.warnings.filter((warning) => MISS.test(warning)).length, 1);
});

test('when every lock is Flexible or Not applicable there is nothing to repeat, so that warning goes away', () => {
  const got = withLine('lockStates: two short plaits with red ribbons = flexible; mustard kurta = Flexible; red dupatta at the waist = not applicable; barefoot = n/a');
  assert.equal(got.warnings.filter((warning) => MISS.test(warning)).length, 0);
  assert.ok(!got.warnings.some((warning) => /lock state/.test(warning)));
});

test('while one lock stays Locked, or is Scene-dependent, it still has to be repeated', () => {
  assert.equal(withLine('lockStates: mustard kurta = flexible; red dupatta at the waist = n/a; barefoot = flexible').warnings.filter((warning) => MISS.test(warning)).length, 1);
  assert.equal(withLine('lockStates: two short plaits with red ribbons = scene-dependent; mustard kurta = flexible; red dupatta at the waist = flexible; barefoot = flexible').warnings.filter((warning) => MISS.test(warning)).length, 1);
});

test('a lock state in the wrong form, with an unknown state word or for an unknown lock is a warning, never an error', () => {
  const base = checkProject(load('makar') as ProjectFiles, ctx);
  const got = withLine('lockStates: mustard kurta = maybe; no equals sign; a golden crown = flexible; red dupatta at the waist = flexible; barefoot = flexible');
  const added = got.warnings.filter((warning) => !base.warnings.includes(warning) && /lock state/.test(warning)).sort();
  assert.deepEqual(added, [
    "3_Production_Bible.md §7: CH-MEERA lock state 'a golden crown = flexible' needs the form 'lock = locked | flexible | scene-dependent | not applicable' for a lock in consistencyLocks",
    "3_Production_Bible.md §7: CH-MEERA lock state 'mustard kurta = maybe' needs the form 'lock = locked | flexible | scene-dependent | not applicable' for a lock in consistencyLocks",
    "3_Production_Bible.md §7: CH-MEERA lock state 'no equals sign' needs the form 'lock = locked | flexible | scene-dependent | not applicable' for a lock in consistencyLocks",
  ].sort());
  assert.deepEqual(got.errors, base.errors);
});
