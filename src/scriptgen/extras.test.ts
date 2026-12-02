import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyYoutube, youtubeHasText } from './extras.ts';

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
