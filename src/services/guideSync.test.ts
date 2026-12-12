import test from 'node:test';
import assert from 'node:assert/strict';
import { guideSyncAvailable, shouldPromptSync, summarizeReply } from './guideSync.ts';

test('the first-launch question appears once per version and only when the files are stale', () => {
  assert.equal(shouldPromptSync('3.2.255', null, true), true, 'new build, stale');
  assert.equal(shouldPromptSync('3.2.255', '3.2.254', true), true, 'a later build asks again');
  assert.equal(shouldPromptSync('3.2.255', '3.2.255', true), false, 'already asked for this build; Later keeps only the badge');
  assert.equal(shouldPromptSync('3.2.255', null, false), false, 'nothing to sync');
  assert.equal(shouldPromptSync('3.2.255', null, null), false, 'the development server could not be asked');
  assert.equal(shouldPromptSync('', null, true), false);
});

test('the sync controls are off outside a development build', () => {
  assert.equal(guideSyncAvailable(), false);
});

test('replies are summarized in words', () => {
  assert.equal(summarizeReply({ status: 'unchanged', files: 0, counts: null, error: null }), 'Guide sync: no changes.');
  assert.equal(summarizeReply({ status: 'ok', files: 3, counts: { new: 1, removed: 0, changed: 2 }, error: null }), 'Guide sync done: 3 files updated. 1 new, 0 removed, 2 changed.');
  assert.match(summarizeReply({ status: 'failed', files: 0, counts: null, error: 'boom' }), /failed: boom.*last good guide is still shown/);
});
