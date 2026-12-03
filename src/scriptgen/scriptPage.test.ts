// Plan 48, slice 5 (APP-274): the Script page's own fields and the director lists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyProjectPackage, parseProjectPackage, type ProjectPackageState } from '../services/projectPackage.ts';
import { bibleJsonSchema, bibleOf, buildBiblePrompt, defaultBible, mergeAiSection, withBible } from './bible.ts';
import { plannedFields } from './fieldGuide.ts';
import { packageOf } from './shots.ts';
import { scriptedRun } from './testRun.ts';
import type { Run } from './types.ts';

const files = (run: Run) => { const f = packageOf(run); return [{ name: '1_Brief.md', text: f.brief }, { name: '3_Production_Bible.md', text: f.bible }, { name: '4_Script.txt', text: f.script }, { name: '5_Shots.md', text: f.shots }]; };
const emptyState = () => ({ storyBible: { logline: '', characters: [], plotBeats: '', script: '' } as never, references: [], shotPrompts: [], sceneWall: null }) as unknown as ProjectPackageState;

const withPage = (): Run => {
  const run = scriptedRun();
  const bible = bibleOf(run);
  Object.assign(bible.basics, { projectType: 'commercial', commercialSubject: 'food', audienceAnalysis: 'Families who cook at home.', projectGroup: 'Festival films', projectSubgroup: 'Kites' });
  bible.world = { personas: [{ id: 'quiet-observer', label: 'Quiet Observer', summary: 'still frames', prompt: 'Long still takes, soft light, no camera moves.' }], stacks: [{ label: 'Calm day', directorPersonaId: 'quiet-observer', cameraPresetId: 'arri-alexa35', lensPresetId: '35mm', lightingPresetId: '' }] };
  return withBible(run, bible);
};

test('a new bible starts the length type from the production format and the group from the niche; plot beats come from the script', () => {
  const run = scriptedRun();
  assert.equal(defaultBible({ name: 'x', brief: { ...run.brief, productionFormat: 'explainer', niche: 'Sanatan' } }).basics.projectType, 'explainer');
  assert.equal(defaultBible({ name: 'x', brief: { ...run.brief, productionFormat: 'microdrama', niche: 'Sanatan' } }).basics.projectGroup, 'Sanatan');
  const text = packageOf(run).bible;
  assert.match(text, /^plotBeats: 1\. Part A/m);
});

test('the package carries the Script page fields and the director lists, and the importer reads them into the project', () => {
  const run = withPage();
  const text = packageOf(run).bible;
  assert.match(text, /^Custom personas:$/m);
  assert.match(text, /^Persona presets:$/m);
  const parsed = parseProjectPackage(files(run));
  const story = parsed.story as Record<string, any>;
  for (const [key, value] of Object.entries({ projectType: 'commercial', commercialSubject: 'food', audienceAnalysis: 'Families who cook at home.', projectGroup: 'Festival films', projectSubgroup: 'Kites' })) assert.equal(story[key], value, key);
  assert.match(story.plotBeats, /^1\. Part A/);
  assert.equal(story.directorPersonas[0].id, 'quiet-observer');
  assert.equal(story.directorPersonaPresets[0].label, 'Calm day');
  assert.deepEqual(parsed.warnings.filter((w) => /projectType|commercialSubject|persona/i.test(w)), []);
  const { state } = applyProjectPackage(emptyState(), parsed);
  assert.equal(state.storyBible.projectType, 'commercial');
  assert.equal(state.storyBible.commercialSubject, 'food');
  assert.equal(state.storyBible.targetAudience, run.brief.audience);
  assert.deepEqual(state.storyBible.directorPersonas!.map((p) => p.id), ['quiet-observer']);
  assert.equal(state.storyBible.directorPersonaPresets![0].directorPersonaId, 'quiet-observer');
  // a second import changes nothing twice
  const again = applyProjectPackage(state, parseProjectPackage(files(run)));
  assert.equal(again.state.storyBible.directorPersonas!.length, 1);
  assert.equal(again.state.storyBible.directorPersonaPresets!.length, 1);
});

test('a length type or commercial subject that the app does not have is said by the importer', () => {
  const run = withPage();
  const bible = bibleOf(run);
  bible.basics.projectType = 'epic';
  bible.basics.commercialSubject = 'cars';
  const parsed = parseProjectPackage(files(withBible(run, bible)));
  assert.ok(parsed.warnings.some((w) => w.includes('projectType "epic"')));
  assert.ok(parsed.warnings.some((w) => w.includes('commercialSubject "cars"')));
});

test('the draft asks for the Script page fields and the lists, and reads the answer against the app\'s lists', () => {
  const run = scriptedRun();
  assert.match(buildBiblePrompt('world', run, { niche: null } as never), /audienceAnalysis: .*commercialSubject: only for a commercial/);
  const schema = JSON.stringify(bibleJsonSchema('world'));
  for (const key of ['"personas"', '"stacks"', '"audienceAnalysis"', '"projectType"']) assert.ok(schema.includes(key), key);
  const merged = mergeAiSection(bibleOf(run), 'world', { title: 't', logline: 'l', universe: {}, dna: {}, basics: { audienceAnalysis: 'Cooks.', commercialSubject: 'cars', projectType: 'Explainer' }, personas: [{ id: 'Quiet Observer!', label: 'Q', prompt: 'p' }, { id: 'x', label: 'no prompt' }], stacks: [{ label: 'S', directorPersonaId: 'lucas' }] }, run.brief);
  assert.equal(merged.bible.basics.audienceAnalysis, 'Cooks.');
  assert.equal(merged.bible.basics.projectType, 'explainer');
  assert.equal(merged.bible.basics.commercialSubject, '');
  assert.deepEqual(merged.bible.world!.personas!.map((p) => p.id), ['quiet-observer']);
  assert.equal(merged.bible.world!.stacks![0].directorPersonaId, 'lucas');
  for (const word of ['commercialSubject "cars"', 'needs a prompt']) assert.ok(merged.ignored.some((l) => l.includes(word)), word);
});

test('the field guide has no planned field left: the generator writes every text field of Project work that a script can carry', () => {
  assert.deepEqual(plannedFields(), []);
});
