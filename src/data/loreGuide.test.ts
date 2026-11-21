import test from 'node:test';
import assert from 'node:assert/strict';

import { LORE_CATEGORIES, isCoveredByBuiltIn, buildLoreSuggestionPrompt, loreEntryGaps, normalizeLoreCategory, parseLoreSuggestions } from './loreGuide.ts';

test('every lore category has questions and a complete example', () => {
  assert.equal(new Set(LORE_CATEGORIES.map((category) => category.id)).size, LORE_CATEGORIES.length);
  for (const category of LORE_CATEGORIES) {
    assert.ok(category.questions.length >= 3, category.id);
    assert.deepEqual(loreEntryGaps({ ...category.example, category: category.id }), [], category.id);
  }
});

test('categories are recognised by id, label and common aliases', () => {
  assert.equal(normalizeLoreCategory('power'), 'power');
  assert.equal(normalizeLoreCategory(' Rank or title '), 'title');
  assert.equal(normalizeLoreCategory('Relic'), 'object');
  assert.equal(normalizeLoreCategory('weather'), undefined);
  assert.equal(normalizeLoreCategory(7), undefined);
});

test('gaps list what an entry still needs, and slang needs no on-screen look', () => {
  assert.deepEqual(loreEntryGaps({ term: 'Warden', meaning: '' }), ['short meaning', 'type', 'details', 'on-screen look']);
  assert.deepEqual(loreEntryGaps({ term: 'Paying in salt', meaning: 'Working off a debt', category: 'slang', details: 'Dock slang.' }), []);
});

test('the suggestion prompt names existing terms and caps a very long script', () => {
  const prompt = buildLoreSuggestionPrompt({ script: 'x'.repeat(60000), worldSummary: 'Universe: OWNED', existingTerms: ['The Trust', ' '] });
  assert.match(prompt, /do not repeat them: The Trust\./);
  assert.match(prompt, /World so far:\nUniverse: OWNED/);
  assert.ok(prompt.length < 27000);
});

test('suggestions are read from a fenced reply; known, duplicate and empty terms are dropped', () => {
  const reply = 'Here you go:\n```json\n[{"term":"The Tithe","category":"magic","meaning":"The cost of a spell.","details":"Years or memory.","visualCue":"Hair whitening.","usage":"She paid."},{"term":"the trust","meaning":"Known"},{"term":"The Tithe","meaning":"Again"},{"term":"","meaning":"No name"},{"term":"Marsh lantern","meaning":"A glowing bird.","category":"unknown"}]\n```';
  const out = parseLoreSuggestions(reply, ['The Trust']);
  assert.deepEqual(out.map((entry) => entry.term), ['The Tithe', 'Marsh lantern']);
  assert.equal(out[0].category, 'power');
  assert.equal(out[0].visualCue, 'Hair whitening.');
  assert.equal(out[1].category, undefined);
});

test('a reply that is not a JSON array yields no suggestions', () => {
  assert.deepEqual(parseLoreSuggestions('Sorry, I cannot help.'), []);
  assert.deepEqual(parseLoreSuggestions('[{"term": broken'), []);
  assert.deepEqual(parseLoreSuggestions(''), []);
});

test('a saved look is hidden once a built-in look has the same name', () => {
  const builtIn = [{ label: 'Cinematic Botanical Documentary' }];
  assert.equal(isCoveredByBuiltIn({ label: ' cinematic botanical documentary ' }, builtIn), true);
  assert.equal(isCoveredByBuiltIn({ label: 'Dust and brass' }, builtIn), false);
});
