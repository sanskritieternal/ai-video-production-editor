import test from 'node:test';
import assert from 'node:assert/strict';

import { buildShotsPrompt, chapterShots, redoShotWithAi, shotCast, shotPlan, shotTotals, shotsOf, type ShotsAiContext } from './shots.ts';
import { niche, scriptedRun } from './testRun.ts';

const context: ShotsAiContext = { niche };
const entry = (key: string, prompt: string) => ({ key, action: 'a', prompt, keyMessage: 'k', cameraAngle: 'wide', shotType: 'medium', lighting: 'natural', camera: 'auto', lens: 'auto', yaw: 0, pitch: 0, movement: 'none', motionPrompt: 'still', music: '', sfx: '', transition: '' });

test('Redo shot asks for that shot only, and only that shot changes (APP-248)', async () => {
  const run = scriptedRun();
  const chapter0 = chapterShots(run, 0);
  const wanted = chapter0[0];
  const asked: string[] = [];
  // The model also answers for another shot of the chapter; that answer must be ignored.
  const other = shotPlan(run).find((s) => s.kind === 'narrated' && s.key !== wanted.key)!;
  const ask = async (prompt: string) => { asked.push(prompt); return JSON.stringify({ shots: [entry(wanted.key, 'new prompt for the one shot'), entry(other.key, 'should not be kept')] }); };
  const result = await redoShotWithAi(ask, run, wanted.key, context);
  assert.match(asked[0], new RegExp(`key ${wanted.key.replace('.', '\.')} `));
  assert.equal((asked[0].match(/^- key /gm) ?? []).length, 1, 'the question lists one shot');
  assert.equal(result.shots.drafts[wanted.key].prompt, 'new prompt for the one shot');
  assert.equal(result.shots.drafts[other.key]?.prompt ?? '', shotsOf(run).drafts[other.key]?.prompt ?? '', 'the other shot is untouched');
  assert.equal(buildShotsPrompt(run, 0, context).split('\n').filter((l) => l.startsWith('- key ')).length, chapter0.length, 'without keys the chapter prompt is unchanged');
});

test('Redo shot: a bad answer, an answer for another shot, and a shot that is not narrated change nothing', async () => {
  const run = scriptedRun();
  const key = chapterShots(run, 0)[0].key;
  await assert.rejects(() => redoShotWithAi(async () => 'not json', run, key, context), /did not return JSON/);
  await assert.rejects(() => redoShotWithAi(async () => JSON.stringify({ shots: [entry('9.9', 'x')] }), run, key, context), /no usable/);
  await assert.rejects(() => redoShotWithAi(async () => '{}', run, '0.card.title', context), /not a narrated shot/);
});

test('the live count adds every shot and card, against the length asked for, and each shot names who is in frame and who speaks (APP-248)', () => {
  const run = scriptedRun();
  const plan = shotPlan(run);
  const totals = shotTotals(run);
  assert.equal(totals.seconds, plan.reduce((sum, s) => sum + s.seconds, 0));
  assert.equal(totals.narrated + totals.cards, plan.length);
  assert.equal(totals.planned, 120, 'the brief of the test run asks for 120 s');
  const first = plan.find((s) => s.kind === 'narrated')!;
  const cast = shotCast(run, first);
  assert.ok(cast.inFrame.includes('Meera'));
  assert.match(cast.voice, /NARRATOR/);
});

import type { MusicStyle } from './types.ts';

test('the shots prompt offers the music styles suggested for the run\'s niche as a start for the cue, and nothing when none is suggested (APP-252)', () => {
  const run = scriptedRun();
  const style = (id: string, words: string, suits: string[]): MusicStyle => ({ id, name: id, origin: 'user', edited: false, createdAt: '', updatedAt: '', group: 'g', words, moods: [], suitsNiches: suits });
  const music = [style('calm', 'soft strings, slow tempo', [run.brief.niche]), style('loud', 'heavy drums', ['other-niche'])];
  const prompt = buildShotsPrompt(run, 0, { ...context, music });
  assert.match(prompt, /Music styles suggested for this niche, as a starting point for the cue: "soft strings, slow tempo"\./);
  assert.doesNotMatch(prompt, /heavy drums/);
  assert.doesNotMatch(buildShotsPrompt(run, 0, { ...context, music: [music[1]] }), /Music styles suggested/);
  assert.doesNotMatch(buildShotsPrompt(run, 0, context), /Music styles suggested/);
});
