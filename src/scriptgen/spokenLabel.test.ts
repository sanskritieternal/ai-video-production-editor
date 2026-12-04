import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun } from './brief.ts';
import { fixAll, fixFor, fixSpokenLabel, relabelSpoken } from './fixes.ts';
import { buildChapterPrompt, startScript, withScript } from './script.ts';
import { shotPlan } from './shots.ts';
import { DEFAULT_FRAME_RULES, type Run } from './types.ts';

// APP-292: a niche that asks for labels ("Established fact") makes the model open a spoken line with "Established fact: ...", which the checker reads
// as a speaker label and which stopped Run all at the shots (seen with the Claude Code route on the History niche).

const lib = { niches: [], structures: [], styles: [], frameRules: DEFAULT_FRAME_RULES };
const run1 = (text: string): Run => {
  const run = createRun('t', 'General', 'step-by-step', lib);
  Object.assign(run.brief, { lengthSeconds: '16', secondsPerShot: '8', productionFormat: 'explainer' });
  const script = startScript(run);
  script.scenes = [{ chapter: 0, slugline: 'EXT. A - DAY', action: 'x', environment: '', characters: [], facts: [], shots: 1, lines: [{ speaker: 'NARRATOR (V.O.)', text }] }];
  return withScript(run, script);
};

test('the message gets the repair', () => {
  assert.deepEqual(fixFor('S03-01: voiceoverText has a speaker label inside it — spoken words only, one speaker per shot'), { kind: 'spoken-label', target: 'S03-01', ai: false });
});

test('a label before a colon is spoken as words; a character name is dropped', () => {
  assert.equal(relabelSpoken('Established fact: it grew over time. Inside lies a mound.', ['NARRATOR']), 'Established fact. It grew over time. Inside lies a mound.');
  assert.equal(relabelSpoken('Scholarly consensus: the brick core dates to Ashoka.', []), 'Scholarly consensus. The brick core dates to Ashoka.');
  assert.equal(relabelSpoken('Meera: Where is the kite?', ['Meera']), 'Where is the kite?');
  assert.equal(relabelSpoken('Would the lamps stay lit? Established fact: they did.', []), 'Would the lamps stay lit? Established fact: they did.', 'a colon later in the line is left alone');
  assert.equal(relabelSpoken('No label here.', []), 'No label here.');
});

test('the repair rewrites the scene line of the named shot, once', async () => {
  const run = run1('Established fact: it grew over time.');
  const shot = shotPlan(run).find((s) => s.kind === 'narrated')!;
  const fixed = fixSpokenLabel(run, shot.label);
  assert.equal(fixed.changed, true);
  assert.equal(fixed.run.script!.scenes[0].lines[0].text, 'Established fact. It grew over time.');
  assert.equal(fixSpokenLabel(fixed.run, shot.label).changed, false);
  const all = await fixAll(null, run, [`${shot.label}: voiceoverText has a speaker label inside it — spoken words only, one speaker per shot`]);
  assert.equal(all.failure, null);
  assert.equal(all.run.script!.scenes[0].lines[0].text, 'Established fact. It grew over time.');
});

test('the chapter prompt tells the model not to open a line with a label and a colon', () => {
  const run = run1('x');
  const prompt = buildChapterPrompt(run, run.script!, 0, { niche: null, structure: undefined } as never);
  assert.match(prompt, /never begin it with a label and a colon/);
});
