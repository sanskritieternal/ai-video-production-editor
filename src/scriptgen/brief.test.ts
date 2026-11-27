import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIEF_FIELDS, REQUIRED_KEYS, approveBrief, briefIssues, briefToText, createRun, defaultBrief, parseBriefText, plannedShots, reopenBrief, structuresThatFit, takeSnapshots, withBrief,
  type BriefLibrary, type RunLibrary,
} from './brief.ts';
import { checkProject } from './checker/index.ts';
import { createMemoryBackend, createScriptGenStore } from './store.ts';
import { DEFAULT_FRAME_RULES, type Beat, type Niche, type Structure, type VisualStyle } from './types.ts';

const stamp = { origin: 'import' as const, edited: false, createdAt: '2026-11-27T00:00:00.000Z', updatedAt: '2026-11-27T00:00:00.000Z' };
const beat = (name: string): Beat => ({ name, shareMin: 10, shareMax: 20, chapters: '1', card: 'none', mustDo: '' });
const structure = (id: string, name: string, beats: number): Structure => ({ ...stamp, id, name, description: '', alsoSuggestedFor: [], beats: Array.from({ length: beats }, (_, i) => beat(`Beat ${i + 1}`)) });
const niche = (id: string, structureId: string): Niche => ({
  ...stamp, id, name: id, defaultStructureId: structureId,
  sections: { useWhen: [], must: [], never: [], research: [], bible: [], scriptAndShots: [], disclaimers: [], stopAndAsk: [], checklist: [] },
});
const style = (id: string, line: string): VisualStyle => ({ ...stamp, id, name: id, group: 'G', summary: '', line, avoid: '', details: {}, suitsNiches: [], watchOut: '', variationIds: [] });

const library = (): RunLibrary => ({
  niches: [niche('Cartoon', 'Character_Story'), niche('Sanatan', 'Story_Arc')],
  structures: [structure('Character_Story', 'Character story', 7), structure('Story_Arc', 'Story arc', 8), structure('List', 'List', 5)],
  styles: [style('VS-01', 'classical miniature look, soft light')],
  frameRules: DEFAULT_FRAME_RULES,
});
const briefLibrary = (lib: RunLibrary): BriefLibrary => ({ niches: lib.niches, structures: lib.structures, frameRules: lib.frameRules });

const completeBrief = () => {
  const { brief } = defaultBrief('Why kites fly', null);
  Object.assign(brief, { promise: 'The viewer knows why', audience: 'Families', visualStyle: 'warm painted look', tone: 'warm, curious', lengthSeconds: '120' });
  return brief;
};

test('a new brief has the defaults of the generator and the niche\'s own structure', () => {
  const { brief, defaulted } = defaultBrief('A clockwork hedgehog', niche('Cartoon', 'Character_Story'));
  assert.equal(brief.topic, 'A clockwork hedgehog');
  assert.equal(brief.niche, 'Cartoon');
  assert.equal(brief.productionFormat, 'animated-series');
  assert.equal(brief.structure, 'Character_Story');
  assert.equal(brief.secondsPerShot, '8');
  assert.equal(brief.lengthSeconds, '600');
  assert.equal(brief.approvalMode, 'step-by-step');
  assert.ok(defaulted.includes('structure') && defaulted.includes('lengthSeconds') && !defaulted.includes('niche'));
  assert.equal(defaultBrief('x', null).brief.niche, 'General');
  assert.equal(defaultBrief('x', niche('Sanatan', 'Story_Arc')).brief.productionFormat, 'explainer');
});

test('the brief text is one key per line, marks defaults, and reads back the same', () => {
  const { brief, defaulted } = defaultBrief('Why kites\nfly', niche('Sanatan', 'Story_Arc'));
  brief.promise = 'A promise';
  const text = briefToText(brief, defaulted);
  assert.match(text, /^# Brief — Why kites fly\n/);
  assert.match(text, /\nlengthSeconds: 600 \(default\)\n/);
  assert.match(text, /\npromise: A promise\n/);
  assert.match(text, /\nmustInclude:\n/);
  const back = parseBriefText(text);
  assert.deepEqual(back.brief.promise, 'A promise');
  assert.equal(back.brief.lengthSeconds, '600');
  assert.ok(back.defaulted.includes('lengthSeconds'));
  assert.equal(back.brief.topic, 'Why kites fly');
});

test('the checker finds nothing wrong in the brief lines of a complete brief', () => {
  const lib = library();
  const text = briefToText(completeBrief(), []);
  const result = checkProject({ brief: text }, { nicheIds: lib.niches.map((n) => n.id), structures: lib.structures, frameMinSeconds: 90 });
  assert.deepEqual(result.errors.filter((line) => line.startsWith('1_Brief.md')), []);
  const empty = checkProject({ brief: briefToText(defaultBrief('x', null).brief, []) }, { nicheIds: [], structures: [], frameMinSeconds: 90 });
  assert.ok(empty.errors.some((line) => line === "1_Brief.md: 'promise' is empty"));
  assert.equal(REQUIRED_KEYS.length, 11);
  assert.ok(BRIEF_FIELDS.every((field) => text.includes(`\n${field.key}:`)));
});

test('the planned shot count is length over seconds per shot', () => {
  assert.equal(plannedShots({ lengthSeconds: '64', secondsPerShot: '8' }), 8);
  assert.equal(plannedShots({ lengthSeconds: '60', secondsPerShot: '8' }), 8);
  assert.equal(plannedShots({ lengthSeconds: '', secondsPerShot: '8' }), 0);
  assert.equal(plannedShots({ lengthSeconds: '60', secondsPerShot: '0' }), 0);
});

test('the form says what is wrong: empty fields, bad values, an unknown structure', () => {
  const lib = briefLibrary(library());
  const empty = briefIssues(defaultBrief('x', null).brief, lib);
  assert.ok(empty.some((i) => i.level === 'error' && i.field === 'promise'));
  const bad = { ...completeBrief(), productionFormat: 'film', aspectRatio: '3:2', narratorVoice: 'robot', lengthSeconds: 'abc', endCardSeconds: '3', structure: 'Nope', niche: 'Wildlife' };
  const issues = briefIssues(bad, lib);
  for (const field of ['productionFormat', 'aspectRatio', 'narratorVoice', 'lengthSeconds', 'endCardSeconds', 'structure']) assert.ok(issues.some((i) => i.level === 'error' && i.field === field), field);
  assert.ok(issues.some((i) => i.level === 'warning' && i.field === 'niche'));
  assert.equal(briefIssues(completeBrief(), lib).filter((i) => i.level === 'error').length, 0);
});

test('a short film with the YouTube extra is warned about, with the number of shots it needs', () => {
  const lib = briefLibrary(library());
  const brief = { ...completeBrief(), structure: 'Character_Story', extras: 'youtube', lengthSeconds: '60' };
  const warning = briefIssues(brief, lib).find((i) => i.field === 'lengthSeconds');
  assert.ok(warning);
  assert.match(warning.text, /8 shots is too few: Character story has 7 beats/);
  assert.match(warning.text, /at least 14 shots \(112 seconds\)/);
  assert.equal(briefIssues({ ...brief, extras: 'none' }, lib).some((i) => i.field === 'lengthSeconds'), false);
  assert.equal(briefIssues({ ...brief, lengthSeconds: '120' }, lib).some((i) => i.field === 'lengthSeconds'), false);
  assert.deepEqual(structuresThatFit(lib.structures, 10).map((s) => s.id), ['List']);
  assert.ok(briefIssues({ ...brief, lengthSeconds: '60' }, lib).some((i) => /no title card/.test(i.text)));
});

test('a run follows the Library until its brief is approved, then keeps what it had', () => {
  const lib = library();
  const run = createRun('Why kites fly', 'Sanatan', 'step-by-step', lib);
  assert.equal(run.brief.structure, 'Story_Arc');
  assert.equal(run.snapshots.structure?.id, 'Story_Arc');
  assert.equal(run.frozen, false);

  const changed = withBrief(run, { brief: { ...run.brief, niche: 'Cartoon', structure: 'List' }, styleId: 'VS-01' }, lib);
  assert.equal(changed.snapshots.niche?.id, 'Cartoon');
  assert.equal(changed.snapshots.structure?.id, 'List');
  assert.equal(changed.snapshots.style?.id, 'VS-01');

  const approved = approveBrief(changed, lib);
  assert.equal(approved.frozen, true);
  assert.deepEqual(approved.approved, [1]);

  const edited = library();
  edited.structures[2] = { ...edited.structures[2], name: 'List renamed', beats: [beat('Only')] };
  const after = withBrief(approved, { brief: { ...approved.brief, tone: 'quiet' } }, edited);
  assert.equal(after.brief.tone, 'quiet');
  assert.equal(after.snapshots.structure?.name, 'List', 'a frozen run does not follow the Library');
  assert.equal(takeSnapshots(approved.brief, 'VS-01', edited).structure?.name, 'List renamed');

  const reopened = reopenBrief(approved, edited);
  assert.equal(reopened.frozen, false);
  assert.deepEqual(reopened.approved, []);
  assert.equal(reopened.snapshots.structure?.name, 'List renamed', 'a reopened brief follows the Library again');
});

test('editing a defaulted field removes its "(default)" mark', () => {
  const lib = library();
  const run = createRun('x', 'Sanatan', 'step-by-step', lib);
  assert.ok(run.defaulted.includes('narratorVoice'));
  const next = withBrief(run, { brief: { ...run.brief, narratorVoice: 'woman' } }, lib);
  assert.ok(!next.defaulted.includes('narratorVoice'));
  assert.ok(next.defaulted.includes('secondsPerShot'));
  assert.equal(withBrief(run, { brief: { ...run.brief, approvalMode: 'run-all' } }, lib).approvalMode, 'run-all');
});

test('runs are saved, listed and removed like the other Library items', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  const run = createRun('Why kites fly', 'Sanatan', 'step-by-step', library());
  await store.runs.put(run);
  assert.equal((await store.runs.list()).length, 1);
  assert.equal((await store.runs.get(run.id))?.topic, 'Why kites fly');
  const saved = await store.runs.saveEdit({ ...run, step: 1 });
  assert.equal(saved.edited, false, 'a run made in the app is never marked as imported-and-edited');
  await store.runs.remove(run.id);
  assert.equal((await store.runs.list()).length, 0);
});
