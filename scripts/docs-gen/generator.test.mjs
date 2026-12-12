// Tests for the guide-sync generator: the source parser, the snapshot and its diff, and the in-place refresh of a guide document.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diffSnapshots, extractArrays, extractTypes, generate, matchClose, parseObject, refreshDocText, splitTop, stripComments, withEol } from './generator.mjs';
import { makeFixtureRepo } from './fixture.mjs';

test('splitTop splits on top-level commas only', () => {
  assert.deepEqual(splitTop("a, [b, c], {d: 1, e: 2}, 'x, y'", ','), ['a', '[b, c]', '{d: 1, e: 2}', "'x, y'"].map((s) => s));
});

test('matchClose skips brackets inside strings and comments', () => {
  const text = "[ 'a ] b', /* ] */ 2 ] tail";
  assert.equal(matchClose(text, 0), text.indexOf('] tail'));
});

test('parseObject reads keys, strings, arrays and booleans', () => {
  const o = parseObject("{ key: 'title', required: true, options: ['a', 'b'], n: 3 }");
  assert.equal(o.key, 'title');
  assert.equal(o.required, true);
  assert.deepEqual(o.options, ['a', 'b']);
  assert.equal(o.n, 3);
});

test('stripComments removes line and block comments but keeps strings', () => {
  const out = stripComments("const a = 'x // not a comment'; // gone\n/* gone */ const b = 1;");
  assert.ok(out.includes("'x // not a comment'"));
  assert.ok(!out.includes('gone'));
});

test('extractArrays finds exported arrays, with or without a type annotation', () => {
  const arrays = extractArrays("export const A = ['x', 'y'];\nexport const B: Item[] = [{ id: 'one' }, { id: 'two' }];\nconst hidden = [1];");
  assert.deepEqual(arrays.A, ['x', 'y']);
  assert.equal(arrays.B.length, 2);
  assert.equal(arrays.B[1].id, 'two');
  assert.equal('hidden' in arrays, false);
});

test('extractTypes reads interface fields, optional marks and string unions', () => {
  const types = extractTypes("/** One shot. */\nexport interface Shot {\n  /** The id. */\n  id: string;\n  title?: string;\n}\nexport type Mood = 'calm' | 'tense';");
  assert.equal(types.Shot.kind, 'object');
  assert.deepEqual(types.Shot.fields.map((f) => f.name), ['id', 'title']);
  assert.equal(types.Shot.fields[1].optional, true);
  assert.equal(types.Mood.kind, 'enum');
  assert.deepEqual(types.Mood.values, ['calm', 'tense']);
});

test('diffSnapshots: no baseline is null; otherwise new, removed and changed are listed', () => {
  assert.equal(diffSnapshots(null, { a: '1' }), null);
  const diff = diffSnapshots({ a: '1', b: '2', c: '3' }, { a: '1', b: 'x', d: '4' });
  assert.deepEqual(diff, { new: ['d'], removed: ['c'], changed: ['b'] });
  assert.deepEqual(diffSnapshots({ a: '1' }, { a: '1' }), { new: [], removed: [], changed: [] });
});

test('adding one bible field adds exactly one snapshot item', () => {
  const before = generate(makeFixtureRepo(['title', 'logline']));
  const repo = makeFixtureRepo(['title', 'logline', 'tagline']);
  const after = generate(repo, before.snapshot);
  // The field itself, plus its catalog entry (bibleFields.ts is also read as a catalog file).
  assert.deepEqual(after.diff.new, ['bible:BASICS_FIELDS:tagline', 'catalog:src/scriptgen/bibleFields.ts:BASICS_FIELDS:tagline']);
  assert.deepEqual(after.diff.removed, []);
  assert.deepEqual(after.diff.changed, []);
});

test('two runs on the same source give identical files', () => {
  const repo = makeFixtureRepo();
  const first = generate(repo);
  const second = generate(repo);
  assert.deepEqual([...second.files.entries()], [...first.files.entries()]);
});

test('every Reference page opens with a guide marker and no date or commit', () => {
  const { files } = generate(makeFixtureRepo());
  const pages = [...files.entries()].filter(([rel]) => rel.startsWith('docs/reference/') && rel.endsWith('.md') && !rel.endsWith('SYNC_REPORT.md'));
  assert.ok(pages.length >= 39);
  for (const [rel, text] of pages) {
    assert.match(text, /^<!-- guide: reference \| title: [^|>]+ \| order: -?\d+ \| summary: [^|>]+ -->/, rel);
    assert.ok(!/Built \d{4}-\d\d-\d\d/.test(text) && !/at commit/.test(text), rel);
  }
});

test('refreshDocText rewrites only the generated blocks and leaves hand-written text', () => {
  const data = { catalogs: {}, bible: { BASICS_FIELDS: [{ key: 'title', label: 'Title', kind: 'text', help: 'h' }] }, bible_lists: {}, types: {}, enums: {}, dna: {}, tools: [], sections: ['Intro'], package_files: [], warnings: [] };
  const overlay = { ui_fields: [], custom_modes: [], not_yet_verified: [] };
  const first = refreshDocText('# My doc\n\nHand-written line.\n', ['sections'], data, overlay);
  assert.ok(first.includes('Hand-written line.'));
  assert.ok(first.includes('<!-- BEGIN GENERATED: sections -->') && first.includes('<!-- END GENERATED: sections -->'));
  const edited = first.replace('Hand-written line.', 'Changed by hand.');
  const again = refreshDocText(edited, ['sections'], data, overlay);
  assert.ok(again.includes('Changed by hand.'));
  assert.equal(refreshDocText(again, ['sections'], data, overlay), again);
});

test('withEol keeps the line endings the file already had', () => {
  assert.equal(withEol('a\nb\n', 'x\r\ny\r\n'), 'a\r\nb\r\n');
  assert.equal(withEol('a\nb\n', 'x\ny\n'), 'a\nb\n');
});
