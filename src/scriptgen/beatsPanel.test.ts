import test from 'node:test';
import assert from 'node:assert/strict';
import { approveBible, defaultBible, withBible } from './bible.ts';
import { approveBrief, createRun, type RunLibrary } from './brief.ts';
import { approveResearch, withResearch } from './research.ts';
import { scriptOf, withChapters, withScript } from './script.ts';
import { beatRows, beatsPanel, liveCount } from './beatsPanel.ts';
import { withShots } from './shots.ts';
import { DEFAULT_FRAME_RULES, type Beat, type Niche, type Run, type Structure } from './types.ts';

const stamp = { origin: 'import' as const, edited: false, createdAt: '', updatedAt: '' };
const beat = (name: string, min: number, max: number, card: Beat['card'], chapters: Beat['chapters'] = '1'): Beat => ({ name, shareMin: min, shareMax: max, chapters, card, mustDo: `${name} must do` });
const structure: Structure = { ...stamp, id: 'Story_Arc', name: 'Story arc', description: '', alsoSuggestedFor: [], beats: [
  beat('Hook', 4, 6, 'none'), beat('Promise', 6, 8, 'title'), beat('Rising story', 40, 50, 'banner', '1+'), beat('Close', 5, 7, 'end')] };
const niche: Niche = { ...stamp, id: 'Sanatan', name: 'Sanatan', defaultStructureId: 'Story_Arc', sections: { useWhen: [], must: ['Be reverent.'], never: [], research: [], bible: [], scriptAndShots: ['Open on the question.'], disclaimers: [], stopAndAsk: [], checklist: [] } };
const lib: RunLibrary = { niches: [niche], structures: [structure], styles: [], frameRules: DEFAULT_FRAME_RULES };

/** A run with the brief, research and bible approved: the state the script starts from. */
const readyRun = (length = '120'): Run => {
  let run = createRun('Why kites fly', 'Sanatan', 'step-by-step', lib);
  Object.assign(run.brief, { promise: 'p', audience: 'a', visualStyle: 'look', tone: 'warm', lengthSeconds: length, productionFormat: 'short', aspectRatio: '9:16', narratorVoice: 'woman' });
  run = approveBrief(run, lib);
  run = withResearch(run, { question: 'q', sources: [{ id: 'S1', url: 'https://en.wikipedia.org/wiki/Kite', title: 'Kite page', type: 'reference', why: 'w', tags: '', checked: true }],
    facts: [{ id: 'F1', fact: 'The Sun enters Makara.', sources: ['S1'], confidence: 'medium', notes: '' }, { id: 'F2', fact: 'Kites fly on the wind.', sources: ['S1'], confidence: 'medium', notes: '' }], disputed: [], doNotClaim: [], terms: [], show: [], openItems: [] });
  run = approveResearch(run);
  const bible = defaultBible(run);
  bible.places = [{ id: 'ENV-ROOFTOP', name: 'Rooftop', description: 'd', prompt: 'p', timeOfDay: 'day' }, { id: 'ENV-GHAT', name: 'Ghat', description: 'd', prompt: 'p', timeOfDay: 'day' }];
  bible.characters.push({ id: 'CH-MEERA', fields: { id: 'CH-MEERA', name: 'Meera', voiceNotes: 'Girl, bright' } });
  bible.props = [{ id: 'PROP-KITE', type: 'prop', name: 'The Kite', description: 'd', prompt: 'p', propStatePrompt: '', brandingColorNotes: '', brandingApplicationPrompt: '' }];
  bible.basics.title = 'Why Kites Fly';
  run = approveBible(withBible(run, bible));
  return run;
};


const sc = (chapter: number, shots: number) => ({ chapter, slugline: 'EXT. ROOFTOP - DAY', action: 'a', environment: 'ENV-ROOFTOP', characters: [], facts: [], shots, lines: [{ speaker: 'NARRATOR (V.O.)', text: 'One. Two.' }] });
const withScenes = (run: Run, counts: number[]): Run => {
  const script = withChapters(scriptOf(run), run, 0);
  return withScript(run, { ...script, scenes: counts.map((shots, chapter) => sc(chapter, shots)) });
};

test('the beat rows follow the structure and add up the scene shots of each beat', () => {
  const run = withScenes(readyRun('120'), [1, 1, 8, 1]);
  const rows = beatRows(run);
  assert.deepEqual(rows.map((r) => r.name), ['Hook', 'Promise', 'Rising story', 'Close']);
  assert.equal(rows[0].share, '4 to 6%');
  assert.deepEqual(rows.map((r) => r.scripted), [1, 1, 8, 1]);
  assert.equal(rows.reduce((sum, r) => sum + r.planned, 0), liveCount(run).planned, 'the beat plans add up to the narrated plan');
  assert.deepEqual(rows.map((r) => r.written), [0, 0, 0, 0]);
});

test('a beat with too few or too many shots is marked under or over', () => {
  const run = withScenes(readyRun('120'), [1, 1, 8, 1]);
  const big = withScenes(run, [1, 1, 12, 1]);
  assert.equal(beatRows(big)[2].status, 'over');
  assert.match(beatRows(big)[2].note, /Above its share \(40 to 50%\)/);
  const none = withScenes(run, [1, 1, 1, 1]);
  assert.equal(beatRows(none)[2].status, 'under');
  assert.ok(['ok', 'over', 'under'].includes(beatRows(run)[0].status));
});

test('the live count compares the scene shots with the narrated plan', () => {
  const run = readyRun('120');
  const planned = liveCount(run).planned;
  assert.ok(planned > 0);
  assert.equal(liveCount(run).status, 'under');
  assert.equal(liveCount(run).text, `0 of ${planned} narrated shots, ${planned} shots short.`);
  const exact = withScenes(run, [1, 1, planned - 3, 1]);
  assert.equal(liveCount(exact).status, 'ok');
  assert.equal(liveCount(exact).text, `${planned} of ${planned} narrated shots, on the plan.`);
  const over = withScenes(run, [1, 1, planned - 2, 1]);
  assert.equal(liveCount(over).status, 'over');
  assert.match(liveCount(over).text, /1 shot over\./);
});

test('written shots are counted from the drafts that have a picture prompt', () => {
  const run = withScenes(readyRun('120'), [1, 1, 8, 1]);
  const draft = { action: '', prompt: 'A kite', keyMessage: '', cameraAngle: '', shotType: '', cameraPreset: '', lens: '', cameraMovement: '', lighting: '', cast: [], voice: '', narration: '', musicStyle: '', musicCue: '', sfx: '', transition: '', leaveOut: '', source: '' };
  const next = withShots(run, { drafts: { '2.1': draft as never, '0.1': { ...draft, prompt: '  ' } as never }, cardDrawn: 'video', thumbnailShot: 0 });
  assert.equal(liveCount(next).written, 1);
  assert.equal(beatRows(next)[2].written, 1);
});

test('the panel carries the niche script-and-shots rules, must and never; no niche means none', () => {
  const run = withScenes(readyRun('120'), [1, 1, 8, 1]);
  const panel = beatsPanel(run);
  assert.equal(panel.structure, 'Story arc');
  assert.deepEqual(panel.niche, { name: 'Sanatan', rules: ['Open on the question.'], must: ['Be reverent.'], never: [] });
  assert.equal(beatsPanel({ ...run, snapshots: { ...run.snapshots, niche: null } }).niche, null);
  const none = beatsPanel({ ...run, snapshots: { ...run.snapshots, structure: null } });
  assert.deepEqual(none.beats, []);
});
