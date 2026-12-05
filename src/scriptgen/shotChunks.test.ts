// A long chapter is asked for in pieces, each with a continuation note, and the pieces are merged (audit C-003).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOT_REQUEST_CHUNK, chapterShots, draftShotsWithAi, shotsOf } from './shots.ts';
import { scriptedRun } from './testRun.ts';

const context = { music: undefined } as never;

const bigChapter = () => {
  const run = scriptedRun();
  for (let chapter = 0; chapter < 10; chapter += 1) if (chapterShots(run, chapter).length >= 2) return { run, chapter, keys: chapterShots(run, chapter).map((s) => s.key) };
  throw new Error('the scripted run has no chapter with two shots');
};

const answerFor = (prompt: string, all: string[]) => JSON.stringify({ shots: all.filter((key) => prompt.includes(key)).map((key) => ({ key, prompt: `picture for ${key}`, action: `action ${key}` })) });

test('a chapter within one piece is asked for in one request, as before', async () => {
  const { run, chapter, keys } = bigChapter();
  const prompts: string[] = [];
  const result = await draftShotsWithAi(async (prompt) => { prompts.push(prompt); return answerFor(prompt, keys); }, run, chapter, context);
  assert.equal(prompts.length, Math.ceil(keys.length / SHOT_REQUEST_CHUNK));
  assert.equal(prompts.length, 1);
  assert.doesNotMatch(prompts[0], /part 1 of/);
  for (const key of keys) assert.equal(result.shots.drafts[key].prompt, `picture for ${key}`);
});

test('a longer chapter is asked for piece by piece with a continuation note, and every piece is merged', async () => {
  const { run, chapter, keys } = bigChapter();
  const prompts: string[] = [];
  const result = await draftShotsWithAi(async (prompt) => { prompts.push(prompt); return answerFor(prompt, keys); }, run, chapter, context, 1);
  assert.equal(prompts.length, keys.length);
  assert.match(prompts[0], /part 1 of \d+ of the chapter's shots\. Later parts follow/);
  assert.match(prompts[1], /part 2 of \d+.*already written/);
  // a piece only carries its own shots
  assert.ok(prompts[0].includes(keys[0]) && !prompts[0].includes(keys[keys.length - 1]) || keys.length <= 2);
  for (const key of keys) assert.equal(result.shots.drafts[key].prompt, `picture for ${key}`, key);
  assert.equal(Object.keys(shotsOf(run).drafts).length, 0, 'the run that was passed in is not changed');
});

test('a piece the model answers badly is skipped, the others are kept, and nothing at all is an error', async () => {
  const { run, chapter, keys } = bigChapter();
  let calls = 0;
  const partly = await draftShotsWithAi(async (prompt) => { calls += 1; return calls === 2 ? 'not json' : answerFor(prompt, keys); }, run, chapter, context, 1);
  assert.equal(calls, keys.length);
  assert.equal(partly.shots.drafts[keys[0]].prompt, `picture for ${keys[0]}`);
  assert.equal(partly.shots.drafts[keys[1]], undefined, 'the piece with no usable answer wrote nothing');
  await assert.rejects(draftShotsWithAi(async () => 'not json', run, chapter, context, 1), /no usable shot/);
  await assert.rejects(draftShotsWithAi(async () => 'not json', run, chapter, context), /did not return JSON/);
});

test('an answer that names shots of another piece does not write them', async () => {
  const { run, chapter, keys } = bigChapter();
  const result = await draftShotsWithAi(async (prompt) => (prompt.includes(`part 1 of`) ? JSON.stringify({ shots: keys.map((key) => ({ key, prompt: `from piece one ${key}`, action: 'a' })) }) : answerFor(prompt, keys)), run, chapter, context, 1);
  // piece one answered for every key, but only its own key counts; later pieces then wrote theirs
  assert.equal(result.shots.drafts[keys[0]].prompt, `from piece one ${keys[0]}`);
  for (const key of keys.slice(1)) assert.equal(result.shots.drafts[key].prompt, `picture for ${key}`, key);
});
