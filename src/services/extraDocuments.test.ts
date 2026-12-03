// APP-263: the finished extras of the builder as documents of a project (parse, copy text, merge) and how the importer tells them from the five files.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extraDocumentAsText, extraDocumentId, extraDocumentRows, hasExtraDocuments, isExtrasFolderFile, mergeExtraDocuments, parseExtraDocument, sectionCopyText, withoutExtraDocument, type ExtraDocument,
} from './extraDocuments.ts';
import { applyProjectPackage, parseProjectPackage, summarizeProjectPackage, type ProjectPackageState } from './projectPackage.ts';

const FILE = [
  '# Instagram caption — Why Kites Fly', '',
  '## Caption', '', '```', 'Why kites fly on one day', '```', '',
  '## Hashtags', '', '```', '- #kites', '- #wind', '```', '',
  '## Hook', '', '```', '1. The day the wind turns', '2. Why do kites climb?', '3. A string and a sky', '```', '', 'picked: 2', '',
  '## Audience', '', '```', 'family', '```', '',
].join('\n');

const emptyState = (): ProjectPackageState => ({ storyBible: { title: '' } as ProjectPackageState['storyBible'], references: [], shotPrompts: [], sceneWall: null });
const doc = (id: string, name: string, madeAt = '2026-12-03T00:00:00.000Z'): ExtraDocument => ({ id, name, fileName: `Extras/${id}.md`, sections: [{ name: 'A', body: 'a' }], text: '# x\n\n## A\n\n```\na\n```\n', madeAt });

test('the file of an extra is read: the extra\'s name and the film\'s, each section\'s text, and the option picked', () => {
  const parsed = parseExtraDocument('Extras/Instagram_caption.md', FILE)!;
  assert.equal(parsed.id, 'instagram_caption');
  assert.equal(parsed.name, 'Instagram caption');
  assert.equal(parsed.film, 'Why Kites Fly');
  assert.equal(parsed.fileName, 'Extras/Instagram_caption.md');
  assert.deepEqual(parsed.sections.map((section) => section.name), ['Caption', 'Hashtags', 'Hook', 'Audience']);
  assert.equal(parsed.sections[0].body, 'Why kites fly on one day');
  assert.equal(parsed.sections[1].body, '- #kites\n- #wind');
  assert.equal(parsed.sections[2].picked, 2);
  assert.equal(parsed.sections[3].picked, undefined);
  assert.equal(parsed.text, FILE.replace(/\r\n?/g, '\n'));
});

test('a file with a Windows line ending or a byte order mark reads the same', () => {
  const crlf = parseExtraDocument('Extras/Instagram_caption.md', `﻿${FILE.replace(/\n/g, '\r\n')}`)!;
  assert.equal(crlf.name, 'Instagram caption');
  assert.deepEqual(crlf.sections.map((section) => section.body), parseExtraDocument('Extras/Instagram_caption.md', FILE)!.sections.map((section) => section.body));
});

test('the name falls back to the file\'s when the heading has none, and a heading with no dash is the whole name', () => {
  assert.equal(parseExtraDocument('Extras/Blog_post.md', '## Body\n\n```\nHello\n```\n')!.name, 'blog post');
  assert.equal(parseExtraDocument('Extras/x.md', '# Reel hooks\n\n## A\n\n```\nb\n```\n')!.name, 'Reel hooks');
  assert.equal(parseExtraDocument('Extras/x.md', '# Reel hooks\n\n## A\n\n```\nb\n```\n')!.film, undefined);
});

test('a section with no fenced block uses its plain text, and a section with nothing is left out; a file with no text at all is not an extra', () => {
  const plain = parseExtraDocument('Extras/x.md', '# X — Y\n\n## Note\n\nJust text here.\n\n## Empty\n\n## Fenced empty\n\n```\n```\n')!;
  assert.deepEqual(plain.sections.map((section) => [section.name, section.body]), [['Note', 'Just text here.']]);
  assert.equal(parseExtraDocument('Extras/x.md', '# X — Y\n\nNo sections.'), null);
  assert.equal(parseExtraDocument('Extras/x.md', ''), null);
});

test('the id is the file\'s name in lower case with underscores, whatever the folder separator', () => {
  assert.equal(extraDocumentId('Extras/Instagram_caption.md'), 'instagram_caption');
  assert.equal(extraDocumentId('Extras\\Reel Hooks (v2).MD'), 'reel_hooks_v2');
  assert.equal(extraDocumentId('Instagram_caption'), 'instagram_caption');
  assert.equal(isExtrasFolderFile('Extras/Instagram_caption.md'), true);
  assert.equal(isExtrasFolderFile('extras\\x.md'), true);
  assert.equal(isExtrasFolderFile('5_Shots.md'), false);
  assert.equal(isExtrasFolderFile('Extras.md'), false);
});

test('Copy takes what you would paste: the option that was picked, a list without its dashes, the text as it is', () => {
  const parsed = parseExtraDocument('Extras/Instagram_caption.md', FILE)!;
  assert.equal(sectionCopyText(parsed.sections[0]), 'Why kites fly on one day');
  assert.equal(sectionCopyText(parsed.sections[1]), '#kites\n#wind');
  assert.equal(sectionCopyText(parsed.sections[2]), 'Why do kites climb?');
  assert.equal(sectionCopyText({ name: 'Hook', body: '1. A\n2. B', picked: 9 }), '1. A\n2. B', 'a pick that is not there leaves the options as they are');
  assert.equal(sectionCopyText({ name: 'Mixed', body: '- one\ntwo' }), '- one\ntwo', 'only a list where every line has a dash');
});

test('Copy all puts each section under its name, after the extra\'s own', () => {
  const parsed = parseExtraDocument('Extras/Instagram_caption.md', FILE)!;
  assert.equal(extraDocumentAsText(parsed), ['Instagram caption', 'CAPTION\nWhy kites fly on one day', 'HASHTAGS\n#kites\n#wind', 'HOOK\nWhy do kites climb?', 'AUDIENCE\nfamily'].join('\n\n'));
});

test('the rows of the Publishing tab are the sections, with a note on the option picked', () => {
  const rows = extraDocumentRows(parseExtraDocument('Extras/Instagram_caption.md', FILE)!);
  assert.deepEqual(rows.map((row) => row.label), ['Caption', 'Hashtags', 'Hook', 'Audience']);
  assert.deepEqual(rows.map((row) => row.id), ['section-1', 'section-2', 'section-3', 'section-4']);
  assert.equal(rows[2].value, '1. The day the wind turns\n2. Why do kites climb?\n3. A string and a sky');
  assert.equal(rows[2].copy, 'Why do kites climb?');
  assert.match(rows[2].note ?? '', /Option 2 is the one picked/);
  assert.equal(rows[0].note, undefined);
});

test('a later import of the same file replaces the extra where it stood, others stay, a new one goes last', () => {
  const a = doc('a', 'A'); const b = doc('b', 'B');
  const newer = { ...doc('a', 'A again'), madeAt: '2026-12-04T00:00:00.000Z' };
  assert.deepEqual(mergeExtraDocuments([a, b], [newer]).map((entry) => entry.name), ['A again', 'B']);
  assert.deepEqual(mergeExtraDocuments([a], [doc('c', 'C')]).map((entry) => entry.id), ['a', 'c']);
  assert.deepEqual(mergeExtraDocuments(undefined, [a]).map((entry) => entry.id), ['a']);
  assert.deepEqual(withoutExtraDocument([a, b], 'a').map((entry) => entry.id), ['b']);
  assert.deepEqual(withoutExtraDocument(undefined, 'a'), []);
  assert.equal(hasExtraDocuments([a]), true);
  assert.equal(hasExtraDocuments([]), false);
  assert.equal(hasExtraDocuments(undefined), false);
});

// ---- the importer -----------------------------------------------------------------------------------------------------------

const BRIEF = '# Brief — Why Kites Fly\n\ntopic: Why kites fly\n';

test('the importer reads a file in an Extras folder as a finished extra, whatever its name sounds like', () => {
  const pkg = parseProjectPackage([
    { name: '1_Brief.md', text: BRIEF },
    { name: 'Extras/Instagram_caption.md', text: FILE },
    { name: 'Extras/Shot_notes.md', text: '# Shot notes — Why Kites Fly\n\n## Notes\n\n```\nUse wide shots.\n```\n' },
    { name: 'Extras/Brief_summary.md', text: '# Brief summary — Why Kites Fly\n\n## Summary\n\n```\nShort.\n```\n' },
    { name: 'Extras/YouTube_community_post.md', text: '# YouTube community post — Why Kites Fly\n\n## Post\n\n```\nHello viewers\n```\n' },
  ]);
  assert.deepEqual(pkg.extraDocuments.map((entry) => entry.name), ['Instagram caption', 'Shot notes', 'Brief summary', 'YouTube community post']);
  assert.deepEqual(Object.keys(pkg.files), ['brief'], 'none of them was taken for one of the five files or the YouTube sheet');
  assert.deepEqual(pkg.warnings.filter((warning) => /Extras/.test(warning)), []);
  assert.equal(pkg.story.publishDetails, undefined);
});

test('the YouTube sheet in the Extras folder is still the YouTube sheet', () => {
  const sheet = '# YouTube metadata — Why Kites Fly\n\n## Titles\n\n```\n1. A title\n2. Another\n3. A third\n```\n\nrecommended: 1\n\n## Description\n\n```\nA description.\n```\n\n## Tags\n\n```\nkites, wind\n```\n';
  const pkg = parseProjectPackage([{ name: '1_Brief.md', text: BRIEF }, { name: 'Extras/YouTube_Metadata.md', text: sheet }, { name: 'Extras/Instagram_caption.md', text: FILE }]);
  assert.equal(pkg.extraDocuments.length, 1);
  assert.equal(pkg.extraDocuments[0].name, 'Instagram caption');
  assert.equal((pkg.story.publishDetails as { titles: string[] }).titles.length, 3);
  assert.equal(pkg.files.youtube, 'Extras/YouTube_Metadata.md');
});

test('a file with no sections, and a second file for the same extra, are reported and skipped', () => {
  const pkg = parseProjectPackage([
    { name: '1_Brief.md', text: BRIEF },
    { name: 'Extras/Empty.md', text: '# Empty — Film\n\nNothing here.' },
    { name: 'Extras/Instagram_caption.md', text: FILE },
    { name: 'Extras/instagram_caption.txt', text: FILE },
  ]);
  assert.deepEqual(pkg.extraDocuments.map((entry) => entry.id), ['instagram_caption']);
  assert.ok(pkg.warnings.some((warning) => /Extras\/Empty\.md" has no section with text/.test(warning)));
  assert.ok(pkg.warnings.some((warning) => /Extras\/instagram_caption\.txt" is a second file for the extra "Instagram caption"/.test(warning)));
});

test('a file with the same words but no Extras folder is not an extra (the five files keep their names)', () => {
  const pkg = parseProjectPackage([{ name: '1_Brief.md', text: BRIEF }, { name: 'Instagram_caption.md', text: FILE }]);
  assert.equal(pkg.extraDocuments.length, 0);
  assert.ok(pkg.warnings.some((warning) => /Instagram_caption\.md" was not recognised/.test(warning)));
});

test('the preview names the finished extras, and applying them puts them in the project with the date and the run', () => {
  const pkg = parseProjectPackage([{ name: '1_Brief.md', text: BRIEF }, { name: 'Extras/Instagram_caption.md', text: FILE }]);
  assert.deepEqual(summarizeProjectPackage(pkg, emptyState()).extras, ['Instagram caption']);
  const result = applyProjectPackage(emptyState(), pkg, { now: () => Date.UTC(2026, 11, 3, 10, 30), fromRun: 'Why kites fly' });
  const stored = result.state.storyBible.extraDocuments!;
  assert.equal(stored.length, 1);
  assert.equal(stored[0].id, 'instagram_caption');
  assert.equal(stored[0].madeAt, '2026-12-03T10:30:00.000Z');
  assert.equal(stored[0].fromRun, 'Why kites fly');
  assert.equal(stored[0].sections.length, 4);
  assert.equal(stored[0].text, FILE.replace(/\r\n?/g, '\n'));
});

test('a second import replaces the same extra, keeps the others, and a package with none leaves the project\'s alone', () => {
  const first = applyProjectPackage(emptyState(), parseProjectPackage([{ name: '1_Brief.md', text: BRIEF }, { name: 'Extras/Instagram_caption.md', text: FILE }, { name: 'Extras/Reel_hooks.md', text: '# Reel hooks — Film\n\n## Hook\n\n```\nA hook\n```\n' }]), { now: () => 1, fromRun: 'run one' }).state;
  const newer = FILE.replace('Why kites fly on one day', 'Kites, one sky');
  const second = applyProjectPackage(first, parseProjectPackage([{ name: '1_Brief.md', text: BRIEF }, { name: 'Extras/Instagram_caption.md', text: newer }]), { now: () => 2, fromRun: 'run two' }).state;
  assert.deepEqual(second.storyBible.extraDocuments!.map((entry) => [entry.id, entry.fromRun]), [['instagram_caption', 'run two'], ['reel_hooks', 'run one']]);
  assert.equal(second.storyBible.extraDocuments![0].sections[0].body, 'Kites, one sky');
  const third = applyProjectPackage(second, parseProjectPackage([{ name: '1_Brief.md', text: BRIEF }]), { now: () => 3 }).state;
  assert.equal(third.storyBible.extraDocuments!.length, 2);
  assert.equal(summarizeProjectPackage(parseProjectPackage([{ name: '1_Brief.md', text: BRIEF }]), third).extras.length, 0);
});

test('a project that never had an extra keeps no extraDocuments key at all', () => {
  const state = applyProjectPackage(emptyState(), parseProjectPackage([{ name: '1_Brief.md', text: BRIEF }])).state;
  assert.equal('extraDocuments' in state.storyBible, false);
});
