import test from 'node:test';
import assert from 'node:assert/strict';
import { estimatePieces, ensureAutoApproved } from './musicApproval.ts';
import { getProjectMusicSources, setProjectMusicSources } from './musicSource.ts';
import { answerConfirmation, getPendingConfirmations, resetDialogsForTest, subscribeDialogs } from './appDialogs.ts';

test('the estimate counts one music piece for shots that share a cue, and one effect per shot cue', () => {
  assert.deepEqual(estimatePieces([
    { shot: 1, musicCue: 'piano', sfxCue: 'birds' }, { shot: 2, musicCue: 'piano', sfxCue: '' }, { shot: 3, musicCue: 'drums', sfxCue: 'wind' }, { shot: 4, musicCue: '', sfxCue: '' },
  ]), { music: 2, effects: 2 });
});

test('the first time it asks and remembers a yes; a no changes nothing; after a yes it does not ask again', async () => {
  resetDialogsForTest();
  subscribeDialogs(() => {});
  setProjectMusicSources('model', undefined);
  const shots = [{ shot: 1, musicCue: 'piano', sfxCue: 'birds' }];
  const no = ensureAutoApproved(shots);
  await new Promise((resolve) => setTimeout(resolve, 5));
  answerConfirmation(getPendingConfirmations()[0].id, false);
  assert.equal(await no, false);
  assert.equal(getProjectMusicSources().approved, false);
  const yes = ensureAutoApproved(shots);
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.match(getPendingConfirmations()[0].message, /about 1 music piece and 1 sound effect\b/);
  answerConfirmation(getPendingConfirmations()[0].id, true);
  assert.equal(await yes, true);
  assert.equal(getProjectMusicSources().approved, true);
  assert.equal(await ensureAutoApproved(shots), true);
  assert.equal(getPendingConfirmations().length, 0);
  setProjectMusicSources(undefined, undefined);
});
