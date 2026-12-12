import test from 'node:test';
import assert from 'node:assert/strict';
import { answerMusicChoices, askMusicChoices, getMusicChoiceQuestions, subscribeMusicChoices } from './musicChoice.ts';

test('no shots to ask about: it answers at once and shows nothing', async () => {
  assert.deepEqual(await askMusicChoices([]), {});
  assert.equal(getMusicChoiceQuestions().length, 0);
});

test('a question waits until it is answered, and the answer is what the person chose', async () => {
  const seen: number[] = [];
  const off = subscribeMusicChoices((list) => seen.push(list.length));
  const pending = askMusicChoices([{ shot: 1, cue: 'piano' }, { shot: 4, cue: 'drums' }]);
  assert.equal(getMusicChoiceQuestions().length, 1);
  assert.deepEqual(getMusicChoiceQuestions()[0].rows.map((row) => row.shot), [1, 4]);
  assert.equal(answerMusicChoices(getMusicChoiceQuestions()[0].id, { 1: 'keep', 4: 'replace' }), true);
  assert.deepEqual(await pending, { 1: 'keep', 4: 'replace' });
  off();
  assert.deepEqual(seen, [1, 0]);
});

test('cancelling answers null, and an answer for an unknown question does nothing', async () => {
  const pending = askMusicChoices([{ shot: 2, cue: 'x' }]);
  answerMusicChoices(getMusicChoiceQuestions()[0].id, null);
  assert.equal(await pending, null);
  assert.equal(answerMusicChoices('nope', {}), false);
});
