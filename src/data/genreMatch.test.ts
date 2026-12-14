import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD_GENRE_GROUPS } from './worldChipLists.ts';
import { GENRE_FEEL_SUGGESTIONS, suggestCameraFeelForGenre } from './cameraFeel.ts';
import { GENRE_STARTER_GROUPS, matchGenreIds } from './cinematicPresets.ts';
import { genreHasWord, genrePieces, matchGenre } from './genreMatch.ts';

test('a keyword has to start a word; it may run on', () => {
  assert.equal(genreHasWord('Futuristic city', 'futur'), true);
  assert.equal(genreHasWord('Horrors of the deep', 'horror'), true);
  assert.equal(genreHasWord('coming-of-age drama', 'coming-of-age'), true);
  assert.equal(genreHasWord('Interactive satisfaction', 'action'), false);
  assert.equal(genreHasWord('Surrealism', 'realism'), false);
  assert.equal(genreHasWord('Workspace tour', 'space'), false);
  assert.equal(genreHasWord('Space opera', 'space'), true);
  assert.equal(genreHasWord('anything', ''), false);
  assert.equal(genreHasWord(undefined, 'drama'), false);
});

test('a keyword with a bracket or dot in it does not break the matcher', () => {
  assert.equal(genreHasWord('a (b) c', '(b)'), true);
  assert.equal(genreHasWord('sci.fi tale', 'sci.fi'), true);
});

test('genrePieces splits at commas, semicolons and slashes', () => {
  assert.deepEqual(genrePieces(' Horror; Sci-Fi / Noir,, '), ['horror', 'sci-fi', 'noir']);
  assert.deepEqual(genrePieces(undefined), []);
});

test('matchGenre returns the families in their order', () => {
  const families = [{ id: 'a', keywords: ['noir'] }, { id: 'b', keywords: ['space'] }, { id: 'c', keywords: ['zzz'] }];
  assert.deepEqual(matchGenre('Space noir', families).map((f) => f.id), ['a', 'b']);
});

test('the two keyword matchers agree with the old substring test on every genre chip, except where the old one was wrong', () => {
  const oldFeel = (text: string) => GENRE_FEEL_SUGGESTIONS.find((f) => f.keywords.some((w) => text.toLowerCase().includes(w)))?.family;
  const feelDiffs: string[] = [];
  const startDiffs: string[] = [];
  let chips = 0;
  for (const group of WORLD_GENRE_GROUPS) {
    for (const item of group.items) {
      chips += 1;
      const lower = item.toLowerCase();
      if (oldFeel(item) !== suggestCameraFeelForGenre(item)?.family) feelDiffs.push(item);
      const oldStart = GENRE_STARTER_GROUPS.filter((g) => g.keywords.some((w) => lower.includes(w))).map((g) => g.genreId);
      const nowStart = matchGenreIds(item);
      if (oldStart.some((id) => !nowStart.includes(id))) startDiffs.push(item);
    }
  }
  assert.equal(chips, 150);
  // "Surrealism" held the word "realism" (drama); it is the artistic family now.
  assert.deepEqual(feelDiffs, ['Surrealism']);
  assert.equal(suggestCameraFeelForGenre('Surrealism')?.family, 'artistic');
  // "Melodrama" no longer hits the keyword "drama" inside a word, but it is a chip of the drama group and still matches by name.
  assert.deepEqual(startDiffs, []);
  assert.ok(matchGenreIds('Melodrama').includes('drama'));
});

test('a hand-written genre no longer matches inside another word', () => {
  assert.deepEqual(matchGenreIds('interactive lessons'), []);
  assert.deepEqual(matchGenreIds('workspace tour'), []);
  assert.ok(matchGenreIds('futuristic action').includes('scifi'));
  assert.equal(suggestCameraFeelForGenre('satisfaction guaranteed ads'), undefined);
  assert.equal(suggestCameraFeelForGenre('Action thriller')?.family, 'action');
});
