import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPronunciations, entryApplies, hasScopedEntries, mergePronunciations, parsePronunciationJson, pronunciationContext, pronunciationScope,
  pronunciationsToJson, sanitizePronunciations, scopeChoices, withScope,
  type PronunciationContext,
} from './voicePronunciation.ts';

test('whole words only in Latin text, any case by default', () => {
  const list = [{ write: 'AI', say: 'A I' }, { write: 'Ekadashi', say: 'Eka-dashi' }];
  assert.equal(applyPronunciations('AI is here. ai too. Said, AIDS, MAIN.', list), 'A I is here. A I too. Said, AIDS, MAIN.');
  assert.equal(applyPronunciations('Ekadashi, ekadashi! Ekadashis', list), 'Eka-dashi, Eka-dashi! Ekadashis');
});

test('match case is optional per entry', () => {
  const list = [{ write: 'AI', say: 'A I', matchCase: true }];
  assert.equal(applyPronunciations('AI and ai and Ai', list), 'A I and ai and Ai');
});

test('Devanagari word boundaries respect vowel signs and conjuncts', () => {
  const list = [{ write: 'राम', say: 'रा-म' }, { write: 'एकादशी', say: 'एका-दशी' }];
  assert.equal(applyPronunciations('राम आए। रामायण पढ़ो। श्रीराम', list), 'रा-म आए। रामायण पढ़ो। श्रीराम');
  assert.equal(applyPronunciations('आज एकादशी है, एकादशी।', list), 'आज एका-दशी है, एका-दशी।');
  // A Devanagari word next to Latin text or punctuation is still a whole word.
  assert.equal(applyPronunciations('(राम)', list), '(रा-म)');
});

test('longest match first, one pass, phrases across spaces', () => {
  const list = [{ write: 'New', say: 'Nyoo' }, { write: 'New York', say: 'Noo Yawk' }, { write: 'York', say: 'NEW' }];
  assert.equal(applyPronunciations('New York and New things, York.', list), 'Noo Yawk and Nyoo things, NEW.');
  assert.equal(applyPronunciations('New   York', list), 'Noo Yawk');
});

test('entries with symbols at the edge and empty rows', () => {
  const list = [{ write: 'C++', say: 'C plus plus' }, { write: '  ', say: 'nothing' }, { write: 'a.m.', say: 'A M' }];
  assert.equal(applyPronunciations('I like C++. At 9 a.m. today', list), 'I like C plus plus. At 9 A M today');
  assert.equal(applyPronunciations('unchanged', []), 'unchanged');
});

test('sanitize, merge, import and export', () => {
  assert.deepEqual(sanitizePronunciations([{ write: ' AI ', say: 'A I' }, { write: 'ai', say: 'eye' }, { write: '', say: 'x' }, null]), [{ write: 'ai', say: 'eye' }]);
  const merged = mergePronunciations([{ write: 'AI', say: 'A I' }], [{ write: 'GPU', say: 'G P U' }]);
  assert.equal(merged.length, 2);
  assert.deepEqual(mergePronunciations(merged, [{ write: 'X', say: 'ex' }], 'replace'), [{ write: 'X', say: 'ex' }]);
  const json = pronunciationsToJson(merged);
  assert.deepEqual(parsePronunciationJson(json), merged);
  assert.deepEqual(parsePronunciationJson('[{"write":"AI","say":"A I","matchCase":true}]'), [{ write: 'AI', say: 'A I', matchCase: true }]);
  assert.deepEqual(parsePronunciationJson('{"AI":"A I","bad":3}'), [{ write: 'AI', say: 'A I' }]);
  assert.throws(() => parsePronunciationJson('not json'), /not valid JSON/);
  assert.throws(() => parsePronunciationJson('[{"say":"x"}]'), /write/);
});

test('an entry for a language or a voice is used only there; without a context only entries for every voice are', () => {
  const list = [
    { write: 'Ekadashi', say: 'Eka-dashi' },
    { write: 'Meera', say: 'मीरा', language: 'hi' },
    { write: 'Meera', say: 'મીરા', language: 'gu' },
  ];
  assert.equal(applyPronunciations('Ekadashi, Meera', list), 'Eka-dashi, Meera');
  assert.equal(applyPronunciations('Ekadashi, Meera', list, { voice: 'hi-IN-SwaraNeural', language: 'hi' }), 'Eka-dashi, मीरा');
  assert.equal(applyPronunciations('Ekadashi, Meera', list, { voice: 'gu-IN-DhwaniNeural', language: 'gu' }), 'Eka-dashi, મીરા');
  assert.equal(applyPronunciations('Meera', list, { voice: 'en-US-AriaNeural', language: 'en' }), 'Meera');
  assert.equal(applyPronunciations('Meera', list, { voice: 'only-a-voice' }), 'Meera', 'a language entry needs the language');
});

test('the narrowest entry for a word wins: voice and language, then voice, then language, then every voice', () => {
  const list = [
    { write: 'Om', say: 'every' },
    { write: 'Om', say: 'language', language: 'hi' },
    { write: 'Om', say: 'voice', voice: 'v1' },
    { write: 'Om', say: 'both', voice: 'v1', language: 'hi' },
  ];
  const say = (context?: PronunciationContext, entries = list) => applyPronunciations('Om', entries, context);
  assert.equal(say({ voice: 'v1', language: 'hi' }), 'both');
  assert.equal(say({ voice: 'v1', language: 'en' }), 'voice');
  assert.equal(say({ voice: 'v2', language: 'hi' }), 'language');
  assert.equal(say({ voice: 'v2', language: 'en' }), 'every');
  assert.equal(say(), 'every');
  assert.equal(say({ voice: 'V1', language: 'hi' }, [...list].reverse()), 'both', 'the order of the list and the case of the voice do not matter');
  // A case-sensitive entry and a case-free one for the same word are two entries, as before.
  assert.equal(applyPronunciations('AI ai', [{ write: 'AI', say: 'A I', matchCase: true }, { write: 'ai', say: 'eye', language: 'en' }], { language: 'en' }), 'A I eye');
});

test('scope is read from codes and names, kept per scope, and a scope that cannot be read drops the row', () => {
  assert.deepEqual(sanitizePronunciations([{ write: 'A', say: 'a', language: 'gu-IN' }, { write: 'A', say: 'b', language: 'Gujarati' }]), [{ write: 'A', say: 'b', language: 'gu' }]);
  assert.deepEqual(sanitizePronunciations([{ write: 'A', say: 'a' }, { write: 'A', say: 'b', language: 'hi' }, { write: 'A', say: 'c', voice: ' V1 ' }]), [
    { write: 'A', say: 'a' }, { write: 'A', say: 'b', language: 'hi' }, { write: 'A', say: 'c', voice: 'V1' },
  ]);
  assert.deepEqual(sanitizePronunciations([{ write: 'A', say: 'x', language: 'Klingon!' }, { write: 'A', say: 'x', voice: 5 }, { write: 'A', say: 'x', language: '  ', voice: '' }]), [{ write: 'A', say: 'x' }]);
  assert.deepEqual(mergePronunciations([{ write: 'A', say: 'a' }], [{ write: 'A', say: 'b', language: 'hi' }]), [{ write: 'A', say: 'a' }, { write: 'A', say: 'b', language: 'hi' }]);
  assert.deepEqual(['all', 'language', 'voice', 'voice+language'], [{ write: 'a', say: 'a' }, { write: 'a', say: 'a', language: 'hi' }, { write: 'a', say: 'a', voice: 'v' }, { write: 'a', say: 'a', language: 'hi', voice: 'v' }].map(pronunciationScope));
  assert.equal(entryApplies({ write: 'a', say: 'a' }), true);
  assert.equal(entryApplies({ write: 'a', say: 'a', voice: 'v' }), false);
  assert.equal(hasScopedEntries([{ write: 'a', say: 'a' }]), false);
  assert.equal(hasScopedEntries([{ write: 'a', say: 'a' }, { write: 'b', say: 'b', voice: 'v' }]), true);
  assert.equal(hasScopedEntries(undefined), false);
});

test('scoped entries survive export and import; an unreadable language is explained', () => {
  const list = [{ write: 'Meera', say: 'મીરા', language: 'gu' }, { write: 'Meera', say: 'Mira', voice: 'en-US-AriaNeural' }, { write: 'Om', say: 'Aum' }];
  assert.deepEqual(parsePronunciationJson(pronunciationsToJson(list)), list);
  assert.deepEqual(parsePronunciationJson('[{"write":"Meera","say":"મીરા","language":"Gujarati"}]'), [{ write: 'Meera', say: 'મીરા', language: 'gu' }]);
  assert.throws(() => parsePronunciationJson('[{"write":"Meera","say":"x","language":"???"}]'), /can be used/);
});

test('the choices of a row follow the voice the page has chosen, and a chosen scope keeps what the row already has', () => {
  const current = { voice: 'gu-IN-DhwaniNeural', language: 'gu' };
  const row = { write: 'Meera', say: 'મીરા' };
  const choices = scopeChoices(row, current, () => 'Dhwani');
  assert.deepEqual(choices.map((choice) => choice.label), ['Every voice', 'Gujarati voices', 'Only Dhwani', 'Dhwani, in Gujarati']);
  assert.ok(choices.every((choice) => !choice.disabled));
  assert.deepEqual(scopeChoices(row, {}).map((choice) => choice.disabled), [false, true, true, true]);
  assert.deepEqual(withScope(row, 'language', current), { write: 'Meera', say: 'મીરા', language: 'gu' });
  assert.deepEqual(withScope(row, 'voice', current), { write: 'Meera', say: 'મીરા', voice: 'gu-IN-DhwaniNeural' });
  assert.deepEqual(withScope(row, 'voice+language', current), { write: 'Meera', say: 'મીરા', language: 'gu', voice: 'gu-IN-DhwaniNeural' });
  assert.deepEqual(withScope({ ...row, language: 'hi', voice: 'x' }, 'all', current), row);
  // A row for Hindi stays Hindi when a voice is added; the labels name the language the row has, not the one chosen now.
  assert.deepEqual(withScope({ ...row, language: 'hi' }, 'voice+language', current), { ...row, language: 'hi', voice: 'gu-IN-DhwaniNeural' });
  assert.equal(scopeChoices({ ...row, language: 'hi' }, current, () => 'Dhwani')[1].label, 'Hindi voices');
});

test('the language of a piece comes from the voice name, else from the letters of the text', () => {
  assert.deepEqual(pronunciationContext('hi-IN-SwaraNeural', 'Hello there'), { voice: 'hi-IN-SwaraNeural', language: 'hi' });
  assert.equal(pronunciationContext('a1b2c3', 'નમસ્તે મિત્રો').language, 'gu');
  assert.equal(pronunciationContext('a1b2c3', 'Hello there').language, 'en');
  assert.equal(pronunciationContext('en-US-AvaMultilingualNeural', 'नमस्ते दोस्तों').language, 'hi', 'a multilingual voice follows the text');
  assert.equal(pronunciationContext(undefined, 'Hello').voice, undefined);
});
