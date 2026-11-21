import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPronunciations, mergePronunciations, parsePronunciationJson, pronunciationsToJson, sanitizePronunciations,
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
