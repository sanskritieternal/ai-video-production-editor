import test from 'node:test';
import assert from 'node:assert/strict';
import { listStudioToolModules } from '../toolModules.ts';
import { createMcpHarness, createTestContext } from '../mcpHarness.ts';
import { scriptGenHost } from './scriptGeneratorTools.ts';
import { parseStepId, stepId } from '../../scriptgen/agentRoute.ts';
import { approveBible, defaultBible, withBible } from '../../scriptgen/bible.ts';
import { approveBrief, createRun, type RunLibrary } from '../../scriptgen/brief.ts';
import { approveResearch, withResearch } from '../../scriptgen/research.ts';
import { createMemoryBackend, createScriptGenStore } from '../../scriptgen/store.ts';
import { DEFAULT_FRAME_RULES, EMPTY_SETTINGS, type Beat, type Niche, type Run, type Structure } from '../../scriptgen/types.ts';

const stamp = { origin: 'import' as const, edited: false, createdAt: '', updatedAt: '' };
const beat = (name: string, min: number, max: number, card: Beat['card'], chapters: Beat['chapters'] = '1'): Beat => ({ name, shareMin: min, shareMax: max, chapters, card, mustDo: `${name} must do` });
const structure: Structure = { ...stamp, id: 'Story_Arc', name: 'Story arc', description: '', alsoSuggestedFor: [], beats: [beat('Hook', 4, 6, 'none'), beat('Promise', 6, 8, 'title'), beat('Rising story', 40, 50, 'banner', '1+'), beat('Close', 5, 7, 'end')] };
const niche: Niche = { ...stamp, id: 'Sanatan', name: 'Sanatan', defaultStructureId: 'Story_Arc', sections: { useWhen: [], must: ['Be reverent.'], never: [], research: [], bible: [], scriptAndShots: ['Open on the question.'], disclaimers: [], stopAndAsk: [], checklist: [] } };
const lib: RunLibrary = { niches: [niche], structures: [structure], styles: [], frameRules: DEFAULT_FRAME_RULES };

/** A store in memory with the niche and structure, and one fresh run (brief not yet approved). */
const freshStore = async () => {
  const store = createScriptGenStore(createMemoryBackend());
  await store.niches.put(niche);
  await store.structures.put(structure);
  await store.saveSettings(EMPTY_SETTINGS());
  const run = createRun('Why kites fly', 'Sanatan', 'step-by-step', lib);
  await store.runs.put(run);
  let changes = 0;
  scriptGenHost.override({ store, changed: () => { changes += 1; } });
  return { store, run, changes: () => changes };
};

/** The run with the brief, the research and the bible approved: the state the script starts from. */
const readyRun = (run: Run): Run => {
  let next = run;
  Object.assign(next.brief, { promise: 'p', audience: 'a', visualStyle: 'look', tone: 'warm', lengthSeconds: '120', productionFormat: 'short', aspectRatio: '9:16', narratorVoice: 'woman' });
  next = approveBrief(next, lib);
  next = withResearch(next, { question: 'q', sources: [{ id: 'S1', url: 'https://en.wikipedia.org/wiki/Kite', title: 'Kite page', type: 'reference', why: 'w', tags: '', checked: true }],
    facts: [{ id: 'F1', fact: 'The Sun enters Makara.', sources: ['S1'], confidence: 'medium', notes: '' }], disputed: [], doNotClaim: [], terms: [], show: [], openItems: [] });
  next = approveResearch(next);
  const bible = defaultBible(next);
  bible.places = [{ id: 'ENV-ROOFTOP', name: 'Rooftop', description: 'd', prompt: 'p', timeOfDay: 'day' }];
  bible.characters.push({ id: 'CH-MEERA', fields: { id: 'CH-MEERA', name: 'Meera', voiceNotes: 'Girl, bright' } });
  bible.basics.title = 'Why Kites Fly';
  return approveBible(withBible(next, bible));
};

test('the module registers four script_generator tools and lists them over the bridge', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const names = mcp.list().map((tool) => tool.name).filter((name) => name.startsWith('script_generator_')).sort();
    assert.deepEqual(names, ['script_generator_approve_step', 'script_generator_get_run', 'script_generator_list_runs', 'script_generator_submit_step']);
    const module = listStudioToolModules().find((entry) => entry.id === 'script-generator');
    assert.equal(module?.tools.length, 4);
  } finally { mcp.dispose(); }
});

test('step ids: chapters count from 1, bible-world is accepted, nonsense is refused', () => {
  assert.deepEqual(parseStepId('chapter:2'), { kind: 'chapter', index: 1 });
  assert.equal(stepId({ kind: 'shots', index: 0 }), 'shots:1');
  assert.deepEqual(parseStepId('bible-world'), { kind: 'bible', section: 'world' });
  assert.deepEqual(parseStepId('fix:s14-01'), { kind: 'fix', label: 'S14-01' });
  assert.throws(() => parseStepId('chapter:0'), /not a step/);
  assert.throws(() => parseStepId('write the movie'), /not a step/);
});

test('brief: get_run gives the app prompt and schema, submit merges a canned answer through the app functions', async () => {
  const { store, run, changes } = await freshStore();
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const list = await mcp.call('script_generator_list_runs', {});
    assert.equal(list.count, 1);
    assert.equal((list.runs as Array<{ runId: string }>)[0].runId, run.id);

    const got = await mcp.call('script_generator_get_run', { runId: run.id });
    assert.equal(got.ok, true);
    assert.equal(got.step, 'brief');
    assert.match(String(got.prompt), /Topic: Why kites fly/);
    assert.match(String(got.prompt), /Treat|reverent|Be reverent/i, 'the niche rules are in the prompt, as for the app model');
    assert.ok((got.schema as { properties?: Record<string, unknown> }).properties?.fields, 'the schema asks for the brief fields');

    const done = await mcp.call('script_generator_submit_step', {
      runId: run.id, step: 'brief',
      answer: { fields: { promise: 'Why a paper kite stays up', audience: 'curious families', lengthSeconds: '120', productionFormat: 'short', aspectRatio: '9:16', narrationLanguage: 'English', tone: 'warm', madeUp: 'x' }, styleId: '', variationId: '' },
    });
    assert.equal(done.ok, true, String(done.message));
    assert.equal(done.saved, true);
    assert.ok((done.applied as string[]).includes('promise'));
    assert.ok(Array.isArray(done.ignored));
    assert.ok(done.issues && typeof done.issues === 'object');
    const saved = await store.runs.get(run.id);
    assert.equal(saved?.brief.promise, 'Why a paper kite stays up');
    assert.equal(saved?.brief.productionFormat, 'short');
    assert.equal(changes(), 1, 'the open Library is told that the run changed');

    const useless = await mcp.call('script_generator_submit_step', { runId: run.id, step: 'brief', answer: { nothing: 'usable' } });
    assert.equal(useless.ok, false);
    assert.match(String(useless.message), /nothing usable|did not return/);
    assert.equal((await store.runs.get(run.id))?.brief.promise, 'Why a paper kite stays up', 'a refused answer changes nothing');
  } finally { mcp.dispose(); scriptGenHost.override(null); }
});

test('chapter: the plan then a chapter go through the app merge; order and locks are enforced; approval needs no errors', async () => {
  const { store, run } = await freshStore();
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const tooEarly = await mcp.call('script_generator_submit_step', { runId: run.id, step: 'plan', answer: { chapters: [] } });
    assert.equal(tooEarly.ok, false);
    assert.match(String(tooEarly.message), /Approve the brief/);

    await store.runs.put(readyRun(run));
    const next = await mcp.call('script_generator_get_run', { runId: run.id });
    assert.equal((next.next as { step: string }).step, 'plan');
    assert.match(String(next.prompt), /chapter/i);

    const planned = await mcp.call('script_generator_get_run', { runId: run.id, step: 'chapter:1' });
    assert.equal(planned.ok, true);
    assert.equal(planned.step, 'chapter:1');
    assert.ok(planned.schema, 'a chapter prompt and schema come from buildChapterPrompt / chapterJsonSchema');

    const chapter = await mcp.call('script_generator_submit_step', {
      runId: run.id, step: 'chapter:1',
      answer: { scenes: [
        { slugline: 'EXT. ROOFTOP - DAWN', action: 'Meera looks up.', environment: 'ENV-ROOFTOP', characters: ['CH-MEERA', 'CH-NOBODY'], facts: ['F1'], shots: 1, lines: [{ speaker: 'NARRATOR (V.O.)', text: 'The kites rise.' }] },
        { slugline: 'bad', action: 'dropped' },
      ] },
    });
    assert.equal(chapter.ok, true, String(chapter.message));
    assert.ok((chapter.ignored as string[]).length >= 1, 'what the app left out is reported');
    const scenes = (await store.runs.get(run.id))?.script?.scenes ?? [];
    assert.equal(scenes.filter((scene) => scene.chapter === 0).length, 1);
    assert.deepEqual(scenes[0].characters, ['CH-MEERA'], 'an unknown character code is dropped by the same merge as the app model\'s');

    const notYet = await mcp.call('script_generator_approve_step', { runId: run.id, step: 'shots' });
    assert.equal(notYet.ok, false, 'the shots cannot be approved before the script');
  } finally { mcp.dispose(); scriptGenHost.override(null); }
});

test('approve: the brief is refused while it has errors, and approved once it has none; a locked step refuses a new answer', async () => {
  const { store, run } = await freshStore();
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const refused = await mcp.call('script_generator_approve_step', { runId: run.id, step: 'brief' });
    assert.equal(refused.ok, false);
    assert.match(String(refused.message), /still has errors/);
    assert.deepEqual((await store.runs.get(run.id))?.approved, []);

    Object.assign(run.brief, { promise: 'p', audience: 'a', visualStyle: 'look', tone: 'warm', lengthSeconds: '120', productionFormat: 'short', aspectRatio: '9:16', narratorVoice: 'woman' });
    await store.runs.put(run);
    const ok = await mcp.call('script_generator_approve_step', { runId: run.id, step: 'brief' });
    assert.equal(ok.ok, true, String(ok.message));
    assert.deepEqual(ok.approved, [1]);

    const locked = await mcp.call('script_generator_submit_step', { runId: run.id, step: 'brief', answer: { fields: { promise: 'changed' }, styleId: '', variationId: '' } });
    assert.equal(locked.ok, false);
    assert.match(String(locked.message), /approved and locked/);
  } finally { mcp.dispose(); scriptGenHost.override(null); }
});
