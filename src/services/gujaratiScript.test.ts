import test from 'node:test';
import assert from 'node:assert/strict';
import { devanagariToGujarati } from './gujaratiScript.ts';
import { assembleTranscript } from './whisperChunks.ts';

test('Gujarati written in Devanagari letters comes out in Gujarati letters', () => {
  assert.equal(devanagariToGujarati('सवारनुं आकाश चोख्खुं हतुं अने बंदर शांत हतुं.'), 'સવારનું આકાશ ચોખ્ખું હતું અને બંદર શાંત હતું.');
  assert.equal(devanagariToGujarati('मारुं नाम मीरा छे, ळ ऋ ॐ १२३'), 'મારું નામ મીરા છે, ળ ઋ ૐ ૧૨૩');
});

test('letters Gujarati lacks get what it writes instead; dots below, dandas and other scripts are kept right', () => {
  assert.equal(devanagariToGujarati('ऎक ऒर ऱ'), 'એક ઓર ર');
  assert.equal(devanagariToGujarati(String.fromCodePoint(0x0958, 0x095b)), String.fromCodePoint(0x0a95, 0x0abc, 0x0a9c, 0x0abc));
  assert.equal(devanagariToGujarati('हा। ना॥ OK 42'), 'હા। ના॥ OK 42');
  assert.equal(devanagariToGujarati('પહેલેથી ગુજરાતી'), 'પહેલેથી ગુજરાતી');
});

test('every Devanagari letter, sign and digit in everyday use has a Gujarati one', () => {
  // The vowels, consonants, vowel signs, nasals, virama and digits of the block.
  const ranges: Array<[number, number]> = [[0x0901, 0x0903], [0x0905, 0x090b], [0x090f, 0x0910], [0x0913, 0x0928], [0x092a, 0x0930], [0x0932, 0x0933], [0x0935, 0x0939], [0x093c, 0x0943], [0x0947, 0x0948], [0x094b, 0x094d], [0x0966, 0x096f]];
  const left = ranges.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_unused, i) => String.fromCodePoint(from + i)))
    .filter((letter) => !/^\p{Script=Gujarati}+$/u.test(devanagariToGujarati(letter)));
  assert.deepEqual(left, []);
});

test('a transcript heard as Gujarati, or asked for in Gujarati, is written in Gujarati letters; Hindi stays as it is', () => {
  const chunk = { start: 0, end: 3, runs: [{ start: 0.25, end: 2.75 }] };
  const heard = assembleTranscript([{ chunk, text: 'केम छो', lang: 'gu' }]);
  assert.equal(heard.transcript, 'કેમ છો');
  assert.deepEqual(heard.words.map((word) => word.text), ['કેમ', 'છો']);
  assert.equal(assembleTranscript([{ chunk, text: 'केम छो' }], { language: 'gu' }).transcript, 'કેમ છો');
  assert.equal(assembleTranscript([{ chunk, text: 'कैसे हो', lang: 'hi' }]).transcript, 'कैसे हो');
});
