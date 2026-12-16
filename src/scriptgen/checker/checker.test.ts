import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildImportBundle } from '../importers.ts';
import { checkProject, type CheckContext, type ProjectFiles } from './core.ts';
import { fmtFixed0, fmtG, pyDictRepr, pyFloat, pyRe, pyRepr, splitLines } from './py.ts';

const FOLDER = 'D:\\AI Video Production Editor Script Generator Main Files';
const frozen = JSON.parse(readFileSync(new URL('./frozen/python-output.json', import.meta.url), 'utf8')) as Record<string, { errors: string[]; warnings: string[]; shots: number; scenes: number }>;

test('Python-style regex: word boundaries ignore Devanagari neighbours the way Python does', () => {
  assert.ok(pyRe('\\bman\\b', 'i').test('a man walks'));
  assert.ok(!pyRe('\\bman\\b', 'i').test('manव'), 'a letter of another script is a word letter');
  assert.ok(pyRe('\\bman\\b', 'i').test('man.'));
  assert.equal(pyRe('(?m)^a$').test('x\na\ny'), true);
  assert.equal(pyRe('end\\Z').test('the end'), true);
  assert.equal(pyRe('end\\Z').test('the end\nmore'), false);
  assert.equal('a  b'.replace(pyRe('\\s+', 'g'), '_'), 'a_b');
});

test('Python-style number and text formatting', () => {
  assert.equal(fmtG(8), '8');
  assert.equal(fmtG(7.85), '7.85');
  assert.equal(fmtG(0.1 + 0.2), '0.3');
  assert.equal(fmtFixed0(2.5), '2');
  assert.equal(fmtFixed0(3.5), '4');
  assert.equal(fmtFixed0(37.4), '37');
  assert.equal(pyFloat(' 8 '), 8);
  assert.equal(pyFloat(''), null);
  assert.equal(pyFloat('8 (default)'), null);
  assert.equal(pyRepr('title card'), "'title card'");
  assert.equal(pyDictRepr(new Map([[2, 8], [3, 1]])), '{2: 8, 3: 1}');
  assert.deepEqual(splitLines('a\nb\n'), ['a', 'b']);
  assert.deepEqual(splitLines('a\r\nb'), ['a', 'b']);
});

test('a project with no files reports every file as missing and nothing else breaks', () => {
  const result = checkProject({}, { nicheIds: [], structures: [], frameMinSeconds: 90 });
  assert.deepEqual(result.errors.slice(0, 5), ['1_Brief.md is missing', '2_Research.md is missing', '3_Production_Bible.md is missing', '4_Script.txt is missing', '5_Shots.md is missing']);
  assert.equal(result.shots, 0);
});

const contextFromFolder = (): CheckContext => {
  const read = (dir: string) => readdirSync(join(FOLDER, dir)).filter((name) => name.endsWith('.md')).map((name) => ({ name, text: readFileSync(join(FOLDER, dir, name), 'utf8') }));
  const bundle = buildImportBundle({ niches: read('Niches'), structures: read('Structures'), structuresReadme: readFileSync(join(FOLDER, 'Structures', 'README.md'), 'utf8'), extras: [] });
  return { nicheIds: bundle.niches.map((n) => n.id), structures: bundle.structures.map((s) => ({ id: s.id, beats: s.beats })), frameMinSeconds: bundle.frameRules?.minSeconds ?? 90 };
};

const filesOf = (project: string): ProjectFiles => {
  const dir = join(FOLDER, 'Projects', project);
  const text = (name: string) => (existsSync(join(dir, name)) ? readFileSync(join(dir, name), 'utf8') : undefined);
  return { brief: text('1_Brief.md'), research: text('2_Research.md'), bible: text('3_Production_Bible.md'), script: text('4_Script.txt'), shots: text('5_Shots.md'), youtube: text(join('Extras', 'YouTube_Metadata.md')) };
};

/** The lines that are in one list and not in the other, as a short report. */
const difference = (got: string[], want: string[]): string => {
  const count = (list: string[]) => list.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map<string, number>());
  const g = count(got);
  const w = count(want);
  const extra = [...g].filter(([k, n]) => n > (w.get(k) || 0)).map(([k]) => `  + ${k}`);
  const missing = [...w].filter(([k, n]) => n > (g.get(k) || 0)).map(([k]) => `  - ${k}`);
  return [...extra.slice(0, 8), ...missing.slice(0, 8)].join('\n');
};

for (const project of Object.keys(frozen)) {
  // The frozen answers come from a real project folder. A computer where that folder was renamed or removed has nothing to check, so the case is skipped instead of failing with 0 shots (APP-935).
  test(`the TypeScript checker gives the frozen Python answer for ${project}`, { skip: !existsSync(FOLDER) || !existsSync(join(FOLDER, 'Projects', project)) }, () => {
    const result = checkProject(filesOf(project), contextFromFolder());
    const want = frozen[project];
    assert.equal(result.shots, want.shots, 'shots');
    assert.equal(result.scenes, want.scenes, 'scenes');
    // Some Python loops walk a set, whose order changes from run to run, so the same lines are compared, not their order.
    assert.equal(result.errors.length, want.errors.length, `errors: ${result.errors.length} against ${want.errors.length}\n${difference(result.errors, want.errors)}`);
    assert.deepEqual([...result.errors].sort(), [...want.errors].sort(), `errors differ\n${difference(result.errors, want.errors)}`);
    assert.equal(result.warnings.length, want.warnings.length, `warnings: ${result.warnings.length} against ${want.warnings.length}\n${difference(result.warnings, want.warnings)}`);
    assert.deepEqual([...result.warnings].sort(), [...want.warnings].sort(), `warnings differ\n${difference(result.warnings, want.warnings)}`);
  });
}
