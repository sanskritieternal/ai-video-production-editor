import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  applyImportBundle, buildImportBundle, bulletsOf, parseExtraFile, parseNicheFile, parseStructureFile, parseStructuresReadme, parseStyles, readTables,
  type FolderFiles,
} from './importers.ts';
import { createMemoryBackend, createScriptGenStore } from './store.ts';

const NICHE = `# Niche notes — Sanatan

Carried over from the Sanatan rules.

## Use this file when
The topic is Sanatan Dharma: deities, scriptures,
temples and pilgrimage.

## Must
- Treat every deity with reverence.
- Check facts against authentic sources before they are
  narrated.

## Never
- No mockery of anything sacred.

## Script and shots
- Default structure: \`Story_Arc\` (\`Structures/Story_Arc.md\`). The brief's \`structure:\` line overrides it.
- Open on the question or image.

## Checklist before finishing
- [ ] Every scriptural claim names its text
- [x] No invented verse
`;

const STRUCTURE = `# Structure — Story arc

A story told in order, with a turn in the middle.

Name in the brief: \`structure: Story_Arc\`

## Beats

| # | Beat | Share of running time (%) | Chapters | Card | What it must do |
|---|---|---|---|---|---|
| 1 | Hook | 4–5 | 1 | none | The question or image. |
| 2 | Promise and context | 6–8 | 1 | title | What this video will show. |
| 3 | Rising story | 28–31 | 1+ | banner | The main account, in order. |
| 4 | Close | 5–6 | 1 | end | Summary line. |
`;

const README = `# Script structures

| File | Beats | Use it for |
|---|---|---|
| \`Story_Arc.md\` | Hook → Close | Niche default (see below) |
| \`Myth_vs_Fact.md\` | Hook → Takeaway | Health_Medicine, Ayurveda, Science_Math_Space |

## Default structure for each niche

| Niche | Default structure |
|---|---|
| Sanatan | \`Story_Arc\` |
| Ayurveda | \`Explainer\` |

## The frame

Every film of 90 seconds or more has the same frame around its structure.

| Card value | What is added | Where | Planned length |
|---|---|---|---|
| \`none\` | Nothing | | |
| \`title\` | Title card showing the film's title | First shot after the hook | One shot |
| \`banner\` | Chapter banner | First shot of each chapter | One shot |
| \`end\` | End card with no text | Last shot of the film | One shot |
`;

const MASTER = `# Master visual styles

## Quick list

**Indian traditional**

| Id | Style | In one line |
|---|---|---|
| VS-01 | Indian Miniature | Flat, jewel-like court painting |

**Animation**

| Id | Style | In one line |
|---|---|---|
| VS-02 | Pixar-like | Polished 3D |

### VS-01 — Indian Miniature

Flat, jewel-like court painting in the Rajput and Pahari manner.

\`visualStyle\` line:

\`\`\`
classical Indian miniature painting look, fine ink outlines, soft golden light
\`\`\`

| | |
|---|---|
| Colours | Saffron, vermilion |
| Suits these niches | Sanatan, History_Archaeology |
| Watch out for | Close-ups lose the style. |
`;

const INDEX = `| Id | Style | Group | line |
|---|---|---|---|
| VS-101 | Indian Miniature — Dawn Pastel | Indian traditional | x |
| VS-102 | Indian Miniature — Golden Dusk | Indian traditional | y |
| VS-110 | Pixar-like — Dawn Pastel | Animation | z |
`;

const VARIATIONS = `## The twenty variations

| Variation | What it changes | Words it adds to the \`visualStyle\` line | Used by |
|---|---|---|---|
| Dawn Pastel | Colours and light | pale dawn palette | 73 styles |
| Golden Dusk | Colours and light | amber sunset palette | 78 styles |

### VS-101 — Indian Miniature — Dawn Pastel

\`visualStyle\` line:

\`\`\`
classical Indian miniature painting look, pale dawn palette
\`\`\`

| | |
|---|---|
| Based on | VS-01 Indian Miniature (Indian traditional) |

### VS-102 — Indian Miniature — Golden Dusk

\`visualStyle\` line:

\`\`\`
classical Indian miniature painting look, amber sunset palette
\`\`\`

| | |
|---|---|
| Based on | VS-01 Indian Miniature (Indian traditional) |
`;

const EXTRA = `# Extra — YouTube metadata

Everything needed to fill YouTube's upload page.

## YouTube's limits

Checked on 18 November 2026. Check them again later.

| Item | Limit | Source |
|---|---|---|
| Title | 100 characters | YouTube Data API reference |
| Tags | 500 characters | YouTube Data API reference |

## How to write each part

**Titles.** Three options in the narration language.
Aim for 70 characters or fewer.

**Tags.** Ten to fifteen, comma-separated.

## The form

\`\`\`
## Titles
1. <title>
\`\`\`

## What the checker tests

Errors: a missing section; not exactly three titles.
`;

test('bullets are joined when they wrap, and checkbox marks are dropped', () => {
  assert.deepEqual(bulletsOf(['- one', '  continues here', '- [ ] two', '- [x] three']), ['one continues here', 'two', 'three']);
  assert.deepEqual(bulletsOf(['A line', 'on two rows', '', 'Another']), ['A line on two rows', 'Another']);
});

test('tables are read with their headers', () => {
  const tables = readTables(README);
  assert.equal(tables.length, 3);
  assert.deepEqual(tables[1].header, ['Niche', 'Default structure']);
});

test('a niche file becomes sections and a default structure', () => {
  const niche = parseNicheFile('Sanatan.md', NICHE);
  assert.ok(niche);
  assert.equal(niche.id, 'Sanatan');
  assert.equal(niche.name, 'Sanatan');
  assert.equal(niche.defaultStructureId, 'Story_Arc');
  assert.deepEqual(niche.sections.must, ['Treat every deity with reverence.', 'Check facts against authentic sources before they are narrated.']);
  assert.deepEqual(niche.sections.useWhen, ['The topic is Sanatan Dharma: deities, scriptures, temples and pilgrimage.']);
  assert.deepEqual(niche.sections.checklist, ['Every scriptural claim names its text', 'No invented verse']);
  assert.equal(parseNicheFile('_TEMPLATE.md', NICHE), null);
  assert.equal(parseNicheFile('HOW_TO_ADD_A_NICHE.md', NICHE), null);
  assert.equal(parseNicheFile('Notes.md', '# Nothing here'), null);
});

test('a structure file becomes beats with share ranges, chapters and cards', () => {
  const structure = parseStructureFile('Story_Arc.md', STRUCTURE);
  assert.ok(structure);
  assert.equal(structure.name, 'Story arc');
  assert.equal(structure.description, 'A story told in order, with a turn in the middle.');
  assert.equal(structure.beats.length, 4);
  assert.deepEqual(structure.beats[2], { name: 'Rising story', shareMin: 28, shareMax: 31, chapters: '1+', card: 'banner', mustDo: 'The main account, in order.' });
  assert.deepEqual(structure.beats.map((beat) => beat.card), ['none', 'title', 'banner', 'end']);
  assert.equal(parseStructureFile('README.md', README), null);
});

test('the structures list gives defaults, suggestions and the frame rules', () => {
  const readme = parseStructuresReadme(README);
  assert.deepEqual(readme.defaults, { Sanatan: 'Story_Arc', Ayurveda: 'Explainer' });
  assert.deepEqual(readme.suggested, { Myth_vs_Fact: ['Health_Medicine', 'Ayurveda', 'Science_Math_Space'] });
  assert.equal(readme.frame.minSeconds, 90);
  assert.deepEqual(readme.frame.rules.map((rule) => rule.card), ['none', 'title', 'banner', 'end']);
});

test('styles come with their group, look line, notes and the variations they offer', () => {
  const { styles, variations } = parseStyles(MASTER, INDEX, VARIATIONS);
  assert.equal(variations.length, 2);
  assert.equal(variations[0].id, 'dawn-pastel');
  assert.equal(styles.length, 1);
  const [style] = styles;
  assert.equal(style.id, 'VS-01');
  assert.equal(style.name, 'Indian Miniature');
  assert.equal(style.group, 'Indian traditional');
  assert.equal(style.line, 'classical Indian miniature painting look, fine ink outlines, soft golden light');
  assert.equal(style.details.Colours, 'Saffron, vermilion');
  assert.deepEqual(style.suitsNiches, ['Sanatan', 'History_Archaeology']);
  assert.equal(style.watchOut, 'Close-ups lose the style.');
  assert.deepEqual(style.variationIds, ['dawn-pastel', 'golden-dusk']);
  assert.deepEqual(style.variationLines, {
    'dawn-pastel': 'classical Indian miniature painting look, pale dawn palette',
    'golden-dusk': 'classical Indian miniature painting look, amber sunset palette',
  });
});

test('an extra keeps its limits, the rules for each part, the form and the checks', () => {
  const extra = parseExtraFile('YouTube_Metadata.md', EXTRA);
  assert.ok(extra);
  assert.equal(extra.id, 'youtube');
  assert.equal(extra.name, 'YouTube metadata');
  assert.equal(extra.checkedOn, '2026-11-18');
  assert.deepEqual(extra.limits.map((limit) => limit.item), ['Title', 'Tags']);
  assert.deepEqual(extra.sections.map((section) => section.name), ['Titles', 'Tags']);
  assert.equal(extra.sections[0].rules, 'Three options in the narration language.\nAim for 70 characters or fewer.');
  assert.match(extra.form, /## Titles/);
  assert.match(extra.checkNotes, /not exactly three titles/);
});

const filesFor = (): FolderFiles => ({
  niches: [{ name: 'Sanatan.md', text: NICHE }, { name: '_TEMPLATE.md', text: NICHE }, { name: 'Odd.md', text: '# nothing' }],
  structures: [{ name: 'Story_Arc.md', text: STRUCTURE }, { name: 'README.md', text: README }],
  structuresReadme: README,
  stylesMaster: MASTER, stylesIndex: INDEX, stylesVariations: VARIATIONS,
  extras: [{ name: 'YouTube_Metadata.md', text: EXTRA }],
});

test('the bundle links niches and structures and reports what it could not read', () => {
  const bundle = buildImportBundle(filesFor());
  assert.equal(bundle.niches.length, 1);
  assert.equal(bundle.structures.length, 1);
  assert.equal(bundle.styles.length, 1);
  assert.equal(bundle.extras.length, 1);
  assert.ok(bundle.warnings.some((warning) => warning.startsWith('Odd.md')));
  assert.ok(!bundle.warnings.some((warning) => warning.startsWith('_TEMPLATE') || warning.startsWith('README')));
  assert.equal(bundle.frameRules?.minSeconds, 90);
});

test('importing twice leaves an item the user edited alone, unless overwrite is on', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  const bundle = buildImportBundle(filesFor());
  const first = await applyImportBundle(store, bundle);
  assert.deepEqual(first.counts, { niches: 1, structures: 1, styles: 1, variations: 2, extras: 1 });

  const niche = (await store.niches.get('Sanatan'))!;
  niche.sections.must = ['My own rule'];
  await store.niches.saveEdit(niche);
  assert.equal((await store.niches.get('Sanatan'))!.edited, true);

  const second = await applyImportBundle(store, buildImportBundle(filesFor()));
  assert.equal(second.counts.niches, 0);
  assert.deepEqual(second.skipped, ['Sanatan']);
  assert.deepEqual((await store.niches.get('Sanatan'))!.sections.must, ['My own rule']);

  const third = await applyImportBundle(store, buildImportBundle(filesFor()), { overwrite: true });
  assert.equal(third.counts.niches, 1);
  assert.equal((await store.niches.get('Sanatan'))!.sections.must.length, 2);
});

// The real generator folder, when this computer has it: every niche, structure and style should be understood.
const FOLDER = 'D:\\AI Video Production Editor Script Generator Main Files';
test('the real generator folder is read without surprises', { skip: !existsSync(FOLDER) }, () => {
  const read = (dir: string) => readdirSync(join(FOLDER, dir)).filter((name) => name.endsWith('.md')).map((name) => ({ name, text: readFileSync(join(FOLDER, dir, name), 'utf8') }));
  const bundle = buildImportBundle({
    niches: read('Niches'),
    structures: read('Structures'),
    structuresReadme: readFileSync(join(FOLDER, 'Structures', 'README.md'), 'utf8'),
    stylesMaster: readFileSync(join(FOLDER, 'Visual_Styles', 'MASTER_VISUAL_STYLES.md'), 'utf8'),
    stylesIndex: readFileSync(join(FOLDER, 'Visual_Styles', 'STYLE_INDEX_1000.md'), 'utf8'),
    stylesVariations: readFileSync(join(FOLDER, 'Visual_Styles', 'STYLES_101_to_1000.md'), 'utf8'),
    extras: read('Extras'),
  });
  assert.equal(bundle.warnings.length, 0, bundle.warnings.join('\n'));
  assert.ok(bundle.niches.length >= 25, `niches: ${bundle.niches.length}`);
  assert.ok(bundle.structures.length >= 20, `structures: ${bundle.structures.length}`);
  assert.equal(bundle.styles.length, 100);
  assert.equal(bundle.variations.length, 20); // 20 variation types; the other 900 entries are one written-out look line per style and type
  assert.ok(bundle.extras.length >= 1);
  for (const niche of bundle.niches) assert.ok(niche.defaultStructureId, `${niche.name} has no default structure`);
  for (const style of bundle.styles) { assert.ok(style.line, `${style.id} has no look line`); assert.equal(style.variationIds.length, 9, `${style.id} offers ${style.variationIds.length} variations`); for (const id of style.variationIds) assert.ok(style.variationLines?.[id], `${style.id} has no look line for ${id}`); assert.deepEqual(Object.keys(style.variationLines || {}).sort(), [...style.variationIds].sort()); }
  assert.equal(bundle.styles.reduce((sum, style) => sum + Object.keys(style.variationLines || {}).length, 0), 900);
  for (const structure of bundle.structures) {
    assert.ok(structure.beats.length >= 3, `${structure.name} has ${structure.beats.length} beats`); // Song_Bhajan has three beats by design (opening, verses, close)
    assert.ok(structure.beats.filter((beat) => beat.chapters === '1+').length <= 1, `${structure.name} has more than one 1+ beat`);
  }
});
