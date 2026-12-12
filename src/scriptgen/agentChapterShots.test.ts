import test from 'node:test';
import assert from 'node:assert/strict';
import { submitStep, type AgentLibrary } from './agentRoute.ts';
import { reopenScript, scriptOf } from './script.ts';
import { emptyDraft, withShots, shotsOf } from './shots.ts';
import { DEFAULT_FRAME_RULES } from './types.ts';
import { lib, scriptedRun } from './testRun.ts';

const library = { niches: lib.niches, structures: lib.structures, styles: [], settings: { frameRules: DEFAULT_FRAME_RULES } } as unknown as AgentLibrary;
const scene = (slugline: string) => ({ slugline, action: 'a', environment: 'ENV-ROOFTOP', characters: [], facts: [], shots: 1, lines: [{ speaker: 'NARRATOR (V.O.)', text: 'Words.' }] });
const withWrittenShots = () => {
  const run = reopenScript(scriptedRun());
  const drafts: Record<string, ReturnType<typeof emptyDraft>> = {};
  ['0.1', '1.1', '1.2', '2.1', '3.1'].forEach((key) => { drafts[key] = { ...emptyDraft(), action: `shot ${key}` }; });
  return withShots(run, { ...shotsOf(run), drafts });
};

test('an agent drafting a chapter again with more scenes leaves the other chapters\' shots on their own scenes (APP-312)', async () => {
  const run = withWrittenShots();
  // Chapter 2 (index 1) had one scene; the answer has two, so every later scene moves down by one.
  const result = await submitStep(run, { kind: 'chapter', index: 1 }, { scenes: [scene('EXT. ROOFTOP - DAY'), scene('EXT. ROOFTOP - NOON')] }, library);
  assert.equal(scriptOf(result.run).scenes.length, 5);
  const drafts = shotsOf(result.run).drafts;
  assert.equal(drafts['0.1'].action, 'shot 0.1');
  assert.equal(drafts['1.1'], undefined, 'the redrafted chapter\'s old shots are gone');
  assert.equal(drafts['1.2'], undefined);
  assert.equal(drafts['2.1'], undefined);
  assert.equal(drafts['3.1'].action, 'shot 2.1', 'the ghat scene moved from 2 to 3 and its shot followed');
  assert.equal(drafts['4.1'].action, 'shot 3.1');
});
