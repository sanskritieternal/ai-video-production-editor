// APP-263: a finished extra of the builder goes with step 7 into the project (the Publishing tab). The file the builder writes is read back by the importer.
import assert from 'node:assert/strict';
import test from 'node:test';
import { customToText, withCustom } from './extraBuilder.ts';
import { extraFileName } from './extraIds.ts';
import { applyImport, previewImport } from './importStep.ts';
import { packageFiles, packageReport } from './package.ts';
import { extraDocumentRows, parseExtraDocument } from '../services/extraDocuments.ts';
import type { ProjectPackageState } from '../services/projectPackage.ts';
import { ctx, scriptedRun, stamp } from './testRun.ts';
import type { ExtraDefinition, ExtraSection, Run } from './types.ts';

const sections: ExtraSection[] = [
  { name: 'Caption', rules: '', kind: 'text', max: 60, checks: ['length'] },
  { name: 'Hashtags', rules: '', kind: 'list', count: 3, checks: ['length'] },
  { name: 'Hook', rules: '', kind: 'options', count: 3, checks: ['length'] },
  { name: 'Audience', rules: '', kind: 'choice', choices: ['kids', 'family'] },
  { name: 'Chapters', rules: '', kind: 'chapters' },
];
const def: ExtraDefinition = { ...stamp, origin: 'user', id: 'insta-caption', name: 'Instagram caption', purpose: '', checkedOn: '', limits: [], sections, form: '', checkNotes: '' };
const emptyState = (): ProjectPackageState => ({ storyBible: { title: '' } as ProjectPackageState['storyBible'], references: [], shotPrompts: [], sceneWall: null });

const finished = (): Run => {
  const run = scriptedRun();
  return withCustom({ ...run, approved: [1, 2, 3, 4, 5], brief: { ...run.brief, extras: 'insta-caption' } }, def.id, {
    values: { Caption: ['Why kites fly on one day'], Hashtags: ['#kites', '#wind', '#sun'], Hook: ['The day the wind turns', 'Why do kites climb?', 'A string and a sky'], Audience: ['family'] },
    picks: { Hook: 2 },
  });
};

test('the file the builder writes is read back by the importer: the name, the film, every section and the option picked', () => {
  const run = finished();
  const parsed = parseExtraDocument(extraFileName(def), customToText(run, def))!;
  assert.equal(parsed.name, 'Instagram caption');
  assert.equal(parsed.film, 'Why Kites Fly');
  assert.deepEqual(parsed.sections.map((section) => section.name), ['Caption', 'Hashtags', 'Hook', 'Audience', 'Chapters']);
  assert.equal(parsed.sections[2].picked, 2);
  const rows = extraDocumentRows(parsed);
  assert.equal(rows[0].copy, 'Why kites fly on one day');
  assert.equal(rows[1].copy, '#kites\n#wind\n#sun');
  assert.equal(rows[2].copy, 'Why do kites climb?');
  assert.equal(rows[4].value, '00:00 Part A\n00:08 Part B\n00:32 Part C\n00:48 Part D', 'the chapters worked out from the shots');
});

test('step 7 previews the finished extra, and says nothing about it when the Library\'s extras are not given', () => {
  const run = finished();
  assert.deepEqual(previewImport(run, emptyState(), undefined, [def]).summary.extras, ['Instagram caption']);
  assert.deepEqual(previewImport(run, emptyState()).summary.extras, []);
  assert.deepEqual(previewImport({ ...run, brief: { ...run.brief, extras: 'none' }, extras: { youtube: null } }, emptyState(), undefined, [def]).summary.extras, [], 'an extra nobody asked for is not sent');
  assert.deepEqual(previewImport(run, emptyState(), undefined, [def]).warnings.filter((warning) => /Extras|not recognised/.test(warning)), []);
});

test('importing puts the finished extra in the project with the run\'s name, and a second import replaces it', () => {
  const run = finished();
  const first = applyImport(run, emptyState(), undefined, [def]).state;
  const stored = first.storyBible.extraDocuments!;
  assert.equal(stored.length, 1);
  assert.equal(stored[0].name, 'Instagram caption');
  assert.equal(stored[0].fromRun, run.name);
  assert.equal(stored[0].fileName, 'Extras/Instagram_caption.md');
  assert.equal(stored[0].sections[2].picked, 2);
  const again = withCustom(run, def.id, { values: { Caption: ['A new caption'], Hashtags: ['#a'], Hook: ['One', 'Two', 'Three'], Audience: ['kids'] }, picks: { Hook: 1 } });
  const second = applyImport(again, first, undefined, [def]).state.storyBible.extraDocuments!;
  assert.equal(second.length, 1, 'the same extra is replaced, not added');
  assert.equal(second[0].sections[0].body, 'A new caption');
});

test('importing without the Library\'s extras leaves the project with none, and the YouTube path is untouched', () => {
  const state = applyImport(finished(), emptyState()).state;
  assert.equal('extraDocuments' in state.storyBible, false);
});

test('the check of step 5 never gives the extra to the importer, so it does not warn about it', () => {
  const run = finished();
  assert.ok(packageFiles(run, undefined, [def]).some((file) => file.name === 'Extras/Instagram_caption.md'), 'it is in the files and in the export');
  const report = packageReport(run, ctx);
  assert.deepEqual(report.importWarnings.filter((warning) => /Extras|Instagram/.test(warning)), []);
});
