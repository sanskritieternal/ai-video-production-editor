// Many small breakages of two real projects, checked by the TypeScript checker and compared with what check_project.py said about each
// (frozen in frozen/mutations.json, as the lines that appear or disappear compared with the unbroken project). The fixtures and the
// frozen answers are in the repository, so this test does not need the generator folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { checkProject, type CheckContext, type ProjectFiles } from './core.ts';

type Block = { shot: string } | { charId: string };
type Edit =
  | { op: 'replace' | 'replaceAll'; file: string; find: string; replace: string }
  | { op: 'clear'; file: string }
  | { op: 'setField'; file: string; block: Block; key: string; value: string | null };
type Mutation = { id: string; base: string; edits: Edit[]; crash?: string; addE?: string[]; delE?: string[]; addW?: string[]; delW?: string[]; shots?: number; scenes?: number };
type Frozen = { bases: Record<string, { errors: string[]; warnings: string[]; shots: number; scenes: number }>; mutations: Mutation[] };

const here = (path: string) => new URL(path, import.meta.url);
const frozen = JSON.parse(readFileSync(here('./frozen/mutations.json'), 'utf8')) as Frozen;
const library = JSON.parse(readFileSync(here('./fixtures/library.json'), 'utf8')) as { nicheIds: string[]; structures: CheckContext['structures']; frameMinSeconds: number };
const ctx: CheckContext = { nicheIds: library.nicheIds, structures: library.structures, frameMinSeconds: library.frameMinSeconds };

const FILES: Record<string, string> = { brief: '1_Brief.md', research: '2_Research.md', bible: '3_Production_Bible.md', script: '4_Script.txt', shots: '5_Shots.md', youtube: 'Extras/YouTube_Metadata.md' };
const load = (base: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [key, rel] of Object.entries(FILES)) {
    const url = here(`./fixtures/${base}/${rel}`);
    if (existsSync(url)) out[key] = readFileSync(url, 'utf8').replace(/\r\n?/g, '\n');
  }
  return out;
};

const range = (lines: string[], block: Block): [number, number] => {
  if ('shot' in block) {
    const start = lines.findIndex((l) => l.startsWith(`### Shot ${block.shot} `));
    let end = lines.findIndex((l, i) => i > start && l.startsWith('### Shot '));
    if (end < 0) end = lines.length;
    return [start, end];
  }
  const start = lines.findIndex((l) => l === `id: ${block.charId}`);
  let end = lines.findIndex((l, i) => i > start && l.startsWith('```'));
  if (end < 0) end = lines.length;
  return [start, end];
};

/** The same edits the generator made (replace, replace all, clear a file, set or remove one "key: value" line in a block). */
const applyEdit = (files: Record<string, string>, e: Edit): void => {
  const text = files[e.file];
  if (e.op === 'clear') { files[e.file] = ''; return; }
  if (e.op === 'replaceAll') { assert.ok(text.includes(e.find), `not found: ${e.find.slice(0, 40)}`); files[e.file] = text.split(e.find).join(e.replace); return; }
  if (e.op === 'replace') { assert.ok(text.includes(e.find), `not found: ${e.find.slice(0, 40)}`); files[e.file] = text.replace(e.find, () => e.replace); return; }
  const lines = text.split('\n');
  const [start, end] = range(lines, e.block);
  assert.ok(start >= 0, 'block not found');
  const { key, value } = e;
  let idx = -1;
  for (let i = start; i < end; i += 1) if (lines[i].startsWith(`${key}:`)) { idx = i; break; }
  const line = value === null ? null : value !== '' ? `${key}: ${value}` : `${key}:`;
  if (idx >= 0) {
    let j = idx + 1;
    while (j < end && (lines[j][0] === ' ' || lines[j][0] === '\t')) j += 1;
    lines.splice(idx, j - idx, ...(line === null ? [] : [line]));
  } else if (line !== null) {
    let k = end;
    while (k > start + 1 && lines[k - 1].trim() === '') k -= 1;
    lines.splice(k, 0, line);
  }
  files[e.file] = lines.join('\n');
};

const run = (files: Record<string, string>) => checkProject(files as ProjectFiles, ctx);
const delta = (now: string[], before: string[]): [string[], string[]] => {
  const count = (list: string[]) => list.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map<string, number>());
  const a = count(now);
  const b = count(before);
  const add: string[] = [];
  const del: string[] = [];
  for (const [k, n] of a) for (let i = 0; i < n - (b.get(k) || 0); i += 1) add.push(k);
  for (const [k, n] of b) for (let i = 0; i < n - (a.get(k) || 0); i += 1) del.push(k);
  return [add.sort(), del.sort()];
};
const same = (x: string[], y: string[]) => JSON.stringify(x) === JSON.stringify([...y].sort());

test('the unbroken fixture projects give the frozen Python answer', () => {
  for (const [base, want] of Object.entries(frozen.bases)) {
    const got = run(load(base));
    assert.deepEqual([...got.errors].sort(), [...want.errors].sort(), `${base} errors`);
    assert.deepEqual([...got.warnings].sort(), [...want.warnings].sort(), `${base} warnings`);
    assert.equal(got.shots, want.shots);
    assert.equal(got.scenes, want.scenes);
  }
});

test(`the TypeScript checker agrees with check_project.py on ${frozen.mutations.length} deliberate breakages`, () => {
  const baseline = new Map(Object.keys(frozen.bases).map((base) => [base, run(load(base))]));
  const problems: string[] = [];
  let compared = 0;
  let crashes = 0;
  for (const mu of frozen.mutations) {
    const files = load(mu.base);
    for (const edit of mu.edits) applyEdit(files, edit);
    let got;
    try { got = run(files); } catch (error) { problems.push(`${mu.id}: the checker threw ${error instanceof Error ? error.message : String(error)}`); continue; }
    if (mu.crash) { crashes += 1; continue; } // check_project.py crashed on this input; the port must simply not throw
    const base = baseline.get(mu.base)!;
    const [addE, delE] = delta(got.errors, base.errors);
    const [addW, delW] = delta(got.warnings, base.warnings);
    compared += 1;
    const bad: string[] = [];
    if (!same(addE, mu.addE!)) bad.push(`errors added: got ${JSON.stringify(addE).slice(0, 300)} want ${JSON.stringify(mu.addE).slice(0, 300)}`);
    if (!same(delE, mu.delE!)) bad.push(`errors removed: got ${JSON.stringify(delE).slice(0, 200)} want ${JSON.stringify(mu.delE).slice(0, 200)}`);
    if (!same(addW, mu.addW!)) bad.push(`warnings added: got ${JSON.stringify(addW).slice(0, 300)} want ${JSON.stringify(mu.addW).slice(0, 300)}`);
    if (!same(delW, mu.delW!)) bad.push(`warnings removed: got ${JSON.stringify(delW).slice(0, 200)} want ${JSON.stringify(mu.delW).slice(0, 200)}`);
    if (got.shots !== mu.shots || got.scenes !== mu.scenes) bad.push(`counts: got ${got.shots}/${got.scenes} want ${mu.shots}/${mu.scenes}`);
    if (bad.length) problems.push(`${mu.id}\n    ${bad.join('\n    ')}`);
  }
  assert.ok(compared > 700, `only ${compared} breakages were compared`);
  assert.ok(crashes >= 1, 'the generator saw the Python crash');
  assert.equal(problems.length, 0, `${problems.length} of ${frozen.mutations.length} differ:\n${problems.slice(0, 12).join('\n')}`);
});

test('a structure with no beats is reported, not guessed at', () => {
  const files = load('juno');
  const result = checkProject(files as ProjectFiles, { ...ctx, structures: [{ id: 'Character_Story', beats: [] }] });
  assert.ok(result.errors.includes('Structures/Character_Story.md has no beats table the checker can read'));
});

test('a project with only some files lists the ones that are missing', () => {
  const result = checkProject({ brief: load('makar').brief }, ctx);
  assert.deepEqual(result.errors.filter((e) => e.endsWith('is missing')), ['2_Research.md is missing', '3_Production_Bible.md is missing', '4_Script.txt is missing', '5_Shots.md is missing']);
});
