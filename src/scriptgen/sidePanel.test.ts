import test from 'node:test';
import assert from 'node:assert/strict';
import { choicesPanel, nicheLines, rulesPanel, shareText, shotWarning } from './sidePanel.ts';
import { DEFAULT_FRAME_RULES, type Beat, type Niche, type RunSnapshots, type Structure, type VisualStyle } from './types.ts';

const stamp = { origin: 'import' as const, edited: false, createdAt: '2026-12-02T00:00:00.000Z', updatedAt: '2026-12-02T00:00:00.000Z' };
const beat = (name: string, min = 10, max = 20): Beat => ({ name, shareMin: min, shareMax: max, chapters: '1', card: 'none', mustDo: '' });
const structure = (id: string, name: string, beats: number): Structure => ({ ...stamp, id, name, description: '', alsoSuggestedFor: [], beats: Array.from({ length: beats }, (_, i) => beat(`Beat ${i + 1}`)) });
const niche: Niche = {
  ...stamp, id: 'Sanatan', name: 'Sanatan', defaultStructureId: 'Festival',
  sections: { useWhen: ['Festivals and deities'], must: ['Treat every deity with reverence', ' '], never: ['No mockery'], research: ['Primary text first'], bible: ['Deities use DV- codes'], scriptAndShots: [], disclaimers: [], stopAndAsk: [], checklist: [] },
};
const style: VisualStyle = { ...stamp, id: 'VS-01', name: 'Indian Miniature', group: 'G', summary: '', line: 'miniature look', avoid: '', details: {}, suitsNiches: [], watchOut: '', variationIds: [] };
const structures = [structure('Festival', 'Festival', 6), structure('List', 'List', 5), structure('Short', 'Short', 3)];
const snapshots = (extra: Partial<RunSnapshots> = {}): RunSnapshots => ({ niche, structure: structures[0], style, frameRules: DEFAULT_FRAME_RULES, takenAt: '', ...extra });
const brief = (extra: Record<string, string> = {}) => ({ lengthSeconds: '60', secondsPerShot: '8', extras: 'youtube', visualStyle: 'miniature look, at dusk', ...extra });

test('nicheLines drops blank lines and copes with no niche', () => {
  assert.deepEqual(nicheLines(niche, 'must'), ['Treat every deity with reverence']);
  assert.deepEqual(nicheLines(null, 'must'), []);
});

test('shareText shows a range or one number', () => {
  assert.equal(shareText(10, 15), '10 to 15%');
  assert.equal(shareText(12, 12), '12%');
});

test('the shot warning offers the three ways out when the length is too short', () => {
  const warning = shotWarning(brief(), structures[0], structures)!;
  assert.match(warning.text, /6 beats with the YouTube extra need at least 12 shots \(about 96 s\)/);
  assert.match(warning.text, /60 s, which is 8 shots/);
  assert.deepEqual(warning.actions.map((a) => a.kind), ['dropExtra', 'useStructure', 'raiseLength']);
  const use = warning.actions[1] as { structureId: string };
  assert.equal(use.structureId, 'Short'); // 5 beats need 10 shots; only the 3-beat one fits 8 shots
  assert.equal((warning.actions[2] as { lengthSeconds: number }).lengthSeconds, 96);
});

test('no warning without the YouTube extra, with enough shots, or at 10 s per shot or more', () => {
  assert.equal(shotWarning(brief({ extras: 'none' }), structures[0], structures), null);
  assert.equal(shotWarning(brief({ lengthSeconds: '96' }), structures[0], structures), null);
  assert.equal(shotWarning(brief({ secondsPerShot: '10' }), structures[0], structures), null);
  assert.equal(shotWarning(brief(), null, structures), null);
});

test('no structure action when no other structure fits', () => {
  const warning = shotWarning(brief({ lengthSeconds: '8' }), structures[0], structures)!;
  assert.deepEqual(warning.actions.map((a) => a.kind), ['dropExtra', 'raiseLength']);
});

test('the choices panel collects niche, beats, look and the plan', () => {
  const panel = choicesPanel(brief(), snapshots(), structures);
  assert.equal(panel.niche?.name, 'Sanatan');
  assert.equal(panel.niche?.defaultStructure, 'Festival');
  assert.deepEqual(panel.niche?.never, ['No mockery']);
  assert.equal(panel.structure?.beats.length, 6);
  assert.equal(panel.structure?.beats[0].share, '10 to 20%');
  assert.match(panel.structure?.needs ?? '', /at least 12 shots/);
  assert.equal(panel.look?.line, 'miniature look, at dusk');
  assert.equal(panel.plan, 'Planned: 8 shots of 8 s.');
  assert.ok(panel.shotWarning);
});

test('the choices panel is empty for a run with no niche, structure or look', () => {
  const panel = choicesPanel({}, snapshots({ niche: null, structure: null, style: null }), structures);
  assert.equal(panel.niche, null);
  assert.equal(panel.structure, null);
  assert.equal(panel.look, null);
  assert.equal(panel.plan, '');
  assert.equal(panel.shotWarning, null);
});

test('rulesPanel gives the research or bible rules of the niche', () => {
  assert.deepEqual(rulesPanel(niche, 'research')?.rules, ['Primary text first']);
  assert.deepEqual(rulesPanel(niche, 'bible')?.rules, ['Deities use DV- codes']);
  assert.equal(rulesPanel(null, 'bible'), null);
});
