import assert from 'node:assert/strict';
import test from 'node:test';
import { createRun, type RunLibrary } from './brief.ts';
import { chapterRuleLevel, emptyYoutube, youtubeHasText } from './extras.ts';
import { DEFAULT_FRAME_RULES } from './types.ts';

test('a YouTube extra that was only started has no text, so drafting it needs no "Replace it" question', () => {
  assert.equal(youtubeHasText(null), false);
  assert.equal(youtubeHasText(undefined), false);
  assert.equal(youtubeHasText(emptyYoutube()), false);
});

test('any written field counts as text', () => {
  assert.equal(youtubeHasText({ ...emptyYoutube(), titles: ['', 'A title', ''] }), true);
  assert.equal(youtubeHasText({ ...emptyYoutube(), tags: ['kites'] }), true);
  assert.equal(youtubeHasText({ ...emptyYoutube(), thumbnailText: 'Why kites fly' }), true);
  assert.equal(youtubeHasText({ ...emptyYoutube(), intro: '   ' }), false);
});

test('the three-chapter-lines rule is only a warning for a film with fewer than three chapters, and other YouTube errors stay errors', () => {
  const lib: RunLibrary = { niches: [], structures: [], styles: [], frameRules: DEFAULT_FRAME_RULES };
  const run = createRun('t', 'General', 'step-by-step', lib);
  assert.equal(chapterRuleLevel(run, 'Extras/YouTube_Metadata.md: description needs at least three chapter lines (MM:SS Title); found 1'), 'warning');
  assert.equal(chapterRuleLevel(run, 'Extras/YouTube_Metadata.md: thumbnailText is empty'), 'error');
  assert.equal(chapterRuleLevel(run, '5_Shots.md: description needs at least three chapter lines'), 'error');
});
