import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { buildGuideDocs, entriesSince, parseChangelog, parseGuideMarker, searchGuide, splitMarkdownBlocks } from './guideDocs.ts';
import { guidePresetTables, presetTableMarkdown } from './guidePresets.ts';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('a document joins the guide only when it carries the marker', () => {
  const doc = '<!-- guide: writers | title: My doc | order: 2 | summary: Short. -->\n\n# Heading\n\nText.';
  const parsed = parseGuideMarker(doc, 'MY_DOC.md');
  assert.deepEqual(parsed?.meta, { section: 'writers', title: 'My doc', order: 2, summary: 'Short.' });
  assert.ok(!parsed?.body.includes('guide:'));
  assert.equal(parseGuideMarker('# Internal notes\n\nText.', 'INTERNAL.md'), null);
  assert.equal(parseGuideMarker('<!-- guide: nobody -->\n# X', 'X.md'), null);
  assert.equal(parseGuideMarker('<!-- guide: users -->\n# From heading\n', 'F.md')?.meta.title, 'From heading');
});

test('buildGuideDocs sorts by order and skips unmarked files', () => {
  const docs = buildGuideDocs({
    '../../docs/B.md': '<!-- guide: writers | order: 2 -->\n# B',
    '../../docs/A.md': '<!-- guide: writers | order: 1 -->\n# A',
    '../../docs/C.md': '# C, no marker',
  });
  assert.deepEqual(docs.map((d) => d.id), ['a', 'b']);
});

test('tables are split out of the markdown, with escaped bars kept', () => {
  const blocks = splitMarkdownBlocks('Intro\n\n| A | B |\n|---|---|\n| x \\| y | `z` |\n| 1 | 2 |\n\nAfter\n\n```\n| not | a table |\n|---|---|\n```\n');
  assert.equal(blocks.length, 3);
  assert.deepEqual(blocks[1], { kind: 'table', header: ['A', 'B'], rows: [['x | y', '`z`'], ['1', '2']] });
  assert.equal(blocks[2].kind, 'markdown');
  assert.ok(blocks[2].kind === 'markdown' && blocks[2].text.includes('| not | a table |'));
});

test('a diagram line becomes its own block and tutorials are a section', () => {
  const blocks = splitMarkdownBlocks('Intro\n\n<!-- diagram: import-flow -->\n\nAfter');
  assert.deepEqual(blocks.map((b) => b.kind), ['markdown', 'diagram', 'markdown']);
  assert.deepEqual(blocks[1], { kind: 'diagram', name: 'import-flow' });
  assert.equal(parseGuideMarker('<!-- guide: tutorials | order: 1 -->\n# T', 'T.md')?.meta.section, 'tutorials');
});

test('the changelog is read newest first and the placeholder is dropped', () => {
  const entries = parseChangelog('# Changelog\n\n## [Unreleased]\n\n### Fixed\n\n- Nothing recorded yet.\n\n## [3.2.5] - 2026-01-02\n\n### Added\n\n- **One.** First line\n  continued.\n\n### Fixed\n\n- Two\n\n## [3.2.4] - 2026-01-01\n\n### Fixed\n\n- Old\n');
  assert.deepEqual(entries.map((e) => e.version), ['3.2.5', '3.2.4']);
  assert.equal(entries[0].groups[0].items[0], '**One.** First line continued.');
  assert.deepEqual(entriesSince(entries, '3.2.4').map((e) => e.version), ['3.2.5']);
  assert.deepEqual(entriesSince(entries, null), []);
  assert.deepEqual(entriesSince(entries, '3.2.10'), []);
});

test('search needs every word in one section and ranks heading matches first', () => {
  const docs = buildGuideDocs({
    'a.md': '<!-- guide: writers | title: Format -->\n# Format\n\n## Props\n\nThe leaveOut field lists things a prop picture must not show.\n\n## Shots\n\nA shot has a prompt.',
  });
  const hits = searchGuide(docs, 'leaveout prop');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].heading, 'Props');
  assert.deepEqual(searchGuide(docs, 'leaveout nothingelse'), []);
  assert.deepEqual(searchGuide(docs, ''), []);
});

test('the preset tables come from the app lists and copy as markdown', () => {
  const tables = guidePresetTables();
  assert.deepEqual(tables.map((t) => t.field), ['cameraPresetId', 'lensPresetId', 'cameraMovementPreset', 'shotTypePresetId', 'lightingPresetId']);
  assert.ok(tables.every((t) => t.rows.length > 3));
  const md = presetTableMarkdown(tables[0]);
  assert.match(md, /^\| Label in the app \| Write this in `cameraPresetId` \|\n\|---\|---\|\n\| Auto/);
});

// The drift test: every column the importer reads from a table row must be named in a Guide document
// for writers. When the importer learns a new field and the documents do not mention it, this fails.
test('every table column the importer reads is named in a writers document', () => {
  const source = read('./projectPackage.ts');
  const columns = new Set<string>();
  for (const m of source.matchAll(/\brow\.([a-z][a-z0-9]*)\b/g)) columns.add(m[1]);
  const docsDir = new URL('../../docs/', import.meta.url);
  const writers = readdirSync(docsDir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ f, raw: readFileSync(new URL(f, docsDir), 'utf8') }))
    .filter(({ f, raw }) => parseGuideMarker(raw, f)?.meta.section === 'writers');
  assert.ok(writers.length >= 4, 'the four format documents carry the guide marker');
  const text = writers.map((w) => w.raw).join('\n').toLowerCase();
  assert.ok(columns.size > 15, `found ${columns.size} columns`);
  const missing = [...columns].filter((c) => !text.includes(c));
  assert.deepEqual(missing, [], `the importer reads these columns, but no writers document names them: ${missing.join(', ')}`);
});
