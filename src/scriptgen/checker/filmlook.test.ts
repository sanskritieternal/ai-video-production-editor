// The optional film look (APP-239): the TypeScript checker gives what tools/check_project.py gave for every case (frozen/filmlook.json),
// says what the app's importer says, treats an absent block as fine, and the Python copy of the film look names is the app's library.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FILM_LOOKS } from '../../data/filmLookData.ts';
import { parseProjectPackage } from '../../services/projectPackage.ts';
import { checkProject, type CheckContext } from './core.ts';
import { applyFilmLookCase, FILM_LOOK_CASES } from './filmLookCases.ts';
import { filmLookWarnings, filmOverrideWarning } from './filmLook.ts';

const here = (path: string) => new URL(path, import.meta.url);
const NAMES = ['1_Brief.md', '2_Research.md', '3_Production_Bible.md', '4_Script.txt', '5_Shots.md'];
const read = (rel: string) => readFileSync(here(`./fixtures/juno/${rel}`), 'utf8').replace(/\r\n?/g, '\n');
const files: Record<string, string> = Object.fromEntries(NAMES.map((name) => [name, read(name)]));
const youtube = existsSync(here('./fixtures/juno/Extras/YouTube_Metadata.md')) ? read('Extras/YouTube_Metadata.md') : undefined;
const library = JSON.parse(readFileSync(here('./fixtures/library.json'), 'utf8')) as { nicheIds: string[]; structures: CheckContext['structures']; frameMinSeconds: number };
const ctx: CheckContext = { nicheIds: library.nicheIds, structures: library.structures, frameMinSeconds: library.frameMinSeconds };
const frozen = JSON.parse(readFileSync(here('./frozen/filmlook.json'), 'utf8')) as Record<string, { errors: string[]; warnings: string[] }>;
const check = (applied: Record<string, string>) => checkProject({ brief: applied['1_Brief.md'], research: applied['2_Research.md'], bible: applied['3_Production_Bible.md'], script: applied['4_Script.txt'], shots: applied['5_Shots.md'], youtube }, ctx);

const difference = (got: string[], want: string[]): string => {
  const extra = got.filter((line) => !want.includes(line)).map((line) => `  + ${line}`);
  const missing = want.filter((line) => !got.includes(line)).map((line) => `  - ${line}`);
  return [...extra, ...missing].join('\n');
};

test('the unchanged fixture still gives the frozen Python answer (the film look checks add nothing to a project without one)', () => {
  const got = check(files);
  assert.deepEqual([...got.errors].sort(), [...frozen.__base__.errors].sort());
  assert.deepEqual([...got.warnings].sort(), [...frozen.__base__.warnings].sort());
});

for (const c of FILM_LOOK_CASES) {
  test(`film look case "${c.id}": the TypeScript checker says what check_project.py says`, () => {
    const got = check(applyFilmLookCase(files, c));
    const want = frozen[c.id];
    assert.ok(want, `no frozen answer for ${c.id}; run node src/scriptgen/checker/filmLookFreeze.mts`);
    assert.deepEqual([...got.errors].sort(), [...want.errors].sort(), `errors differ\n${difference(got.errors, want.errors)}`);
    assert.deepEqual([...got.warnings].sort(), [...want.warnings].sort(), `warnings differ\n${difference(got.warnings, want.warnings)}`);
  });
}

test('every case is frozen and no frozen case is left over', () => {
  assert.deepEqual(Object.keys(frozen).filter((id) => id !== '__base__').sort(), FILM_LOOK_CASES.map((c) => c.id).sort());
});

test('an absent 9a block, a blank one and a block of placeholder words are never findings; a project may leave section 9 out of order', () => {
  for (const id of ['none-at-all', 'blank-block', 'placeholders', 'valid-full', 'valid-by-id', 'valid-names-any-case', 'shot-blank', 'shot-placeholder', 'shot-project']) {
    const added = check(applyFilmLookCase(files, FILM_LOOK_CASES.find((c) => c.id === id)!)).warnings.filter((w) => /film/i.test(w));
    assert.deepEqual(added, [], id);
  }
});

test('the checker says what the app importer says, with the file prefix in place of "Project look:"', () => {
  for (const id of ['unknown-primary', 'secondary-without-primary', 'share-too-low', 'layers-unknown-and-complete', 'intensity-too-high', 'locked-maybe', 'all-wrong', 'keys-in-first-block', 'later-block-wins']) {
    const applied = applyFilmLookCase(files, FILM_LOOK_CASES.find((c) => c.id === id)!);
    const imported = parseProjectPackage(NAMES.map((name) => ({ name, text: applied[name] }))).warnings.filter((w) => w.startsWith('Project look: ')).map((w) => `3_Production_Bible.md §9a: ${w.slice('Project look: '.length)}`);
    const checker = filmLookWarnings(applied['3_Production_Bible.md']);
    assert.deepEqual([...checker].sort(), [...imported].sort(), id);
  }
});

test('a shot override is judged as the importer judges it', () => {
  assert.equal(filmOverrideWarning('S01-01', 'off | flashback'), null);
  assert.equal(filmOverrideWarning('S01-01', 'strength 90 | night'), null);
  assert.equal(filmOverrideWarning('S01-01', ''), null);
  assert.equal(filmOverrideWarning('S01-01', 'none'), null);
  assert.equal(filmOverrideWarning('S01-01', 'maybe'), 'S01-01: filmLookOverride "maybe" was not understood. Write "off" or "strength 90", with a reason after a bar: "off | flashback".');
  const applied = applyFilmLookCase(files, { id: 'x', shot: 'maybe' });
  const imported = parseProjectPackage(NAMES.map((name) => ({ name, text: applied[name] }))).warnings.filter((w) => /filmLookOverride/.test(w));
  assert.equal(imported.length, 1);
  assert.equal(imported[0].replace(/^Shot 1: /, ''), filmOverrideWarning('S01-01', 'maybe')!.replace(/^S01-01: /, ''));
});

test('filmLookOverride is a known shot field, so it no longer draws "unknown field"', () => {
  const got = check(applyFilmLookCase(files, { id: 'x', shot: 'off | flashback' }));
  assert.ok(!got.warnings.some((w) => /unknown field 'filmLookOverride'/.test(w)));
});

const FOLDER = 'D:\\AI Video Production Editor Script Generator Main Files';
test('the Python checker holds the app\'s film look library, id, name and type, in the app\'s order', { skip: !existsSync(FOLDER) }, () => {
  const python = readFileSync(`${FOLDER}\\tools\\check_project.py`, 'utf8').replace(/\r\n?/g, '\n');
  const block = /FILM_LOOKS = \[\n([\s\S]*?)\n\]\n/.exec(python);
  assert.ok(block, 'FILM_LOOKS is in check_project.py');
  const rows = [...block![1].matchAll(/\("([^"]+)", "([^"]+)", "([^"]+)"\)/g)].map((m) => [m[1], m[2], m[3]]);
  assert.deepEqual(rows, FILM_LOOKS.map((look) => [look.id, look.label, look.type]));
});
