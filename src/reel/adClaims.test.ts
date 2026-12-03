import test from 'node:test';
import assert from 'node:assert/strict';
import { asciiDigits, thinFactsNote, unsupportedClaims } from './adScript.ts';
import { keepOwnFacts, ownFact, factsForPrompt } from './siteFacts.ts';
import { variantClaims } from './variants.ts';
import type { ReelScriptLine } from './reelTypes.ts';

const lines = (...texts: string[]): ReelScriptLine[] => texts.map((text, i) => ({ text, role: i === 0 ? 'hook' : 'body', keyWords: [] }));
const tokens = (found: ReturnType<typeof unsupportedClaims>) => found.map((c) => `${c.line}:${c.token}`);

test('digits are compared whatever script they are written in: "२०" is the same number as "20"', () => {
  assert.equal(asciiDigits('२०% छूट, ১২৩ ٤٥٦ ۷۸۹ ２０'), '20% छूट, 123 456 789 20');
  // an offer in ASCII covers the same number written in Devanagari or Bengali, and an invented one in either script is flagged
  assert.deepEqual(unsupportedClaims(lines('२०% की छूट शुक्रवार तक'), ['20% की छूट शुक्रवार तक'], 'hi'), []);
  assert.deepEqual(tokens(unsupportedClaims(lines('१०,००० से ज़्यादा लोग'), ['Python सीखना आसान है'], 'hi')), ['0:10,000']);
  assert.deepEqual(tokens(unsupportedClaims(lines('১২ হাজার মানুষ'), ['এডিটর'], 'bn')), ['0:12']);
  assert.deepEqual(tokens(unsupportedClaims(lines('عرض ٥٠ بالمئة'), ['منتج'], 'ar')), ['0:50']);
});

test('amounts written as words are flagged only when they state a scale; small numbers in ordinary sentences are not', () => {
  const allowed = ['Acme Planner', 'Fits on one printed page'];
  assert.deepEqual(unsupportedClaims(lines('Start with one note. Then add two more.', 'Pick a single place to work'), allowed), []);
  assert.deepEqual(tokens(unsupportedClaims(lines('Trusted by ten thousand developers'), allowed)), ['0:thousand', '0:trusted']);
  assert.deepEqual(tokens(unsupportedClaims(lines('Millions of people use it'), allowed)), ['0:millions']);
  assert.deepEqual(tokens(unsupportedClaims(lines('Ninety percent of users agree'), allowed)), ['0:percent']);
  // covered when the facts say it
  assert.deepEqual(unsupportedClaims(lines('Millions of people use it'), ['Used by millions of people']), []);
});

test('hype words a model adds to fill an ad are flagged unless the facts use them (the real Sublime Text page says "amazing performance")', () => {
  assert.deepEqual(tokens(unsupportedClaims(lines('An amazing, powerful editor with seamless sync'), ['Sublime Text, a text editor'])), ['0:amazing', '0:powerful', '0:seamless']);
  assert.deepEqual(unsupportedClaims(lines('You will love the slick interface and amazing performance'), ['You will love the slick user interface, extraordinary features and amazing performance.']), []);
});

test('claim words of the reel languages are flagged with the language, covered by the facts, and English ones work in any language', () => {
  const allowed = ['Python एक प्रोग्रामिंग भाषा है'];
  assert.deepEqual(tokens(unsupportedClaims(lines('यह सबसे तेज़ और मुफ़्त है'), allowed, 'hi')), ['0:सबसे तेज', '0:मुफ़्त']);
  assert.deepEqual(unsupportedClaims(lines('यह सबसे तेज़ और मुफ़्त है'), ['सबसे तेज़ और मुफ़्त'], 'hi'), []);
  // "सबसे ज़रूरी" (most important) is ordinary speech, not a claim: it was in a real reply and must not be flagged
  assert.deepEqual(unsupportedClaims(lines('इस सवाल में सबसे ज़रूरी क्या है?'), allowed, 'hi'), []);
  assert.deepEqual(tokens(unsupportedClaims(lines('یہ سب سے بہترین اور مفت ہے'), ['ایک ایڈیٹر'], 'ur')), ['0:سب سے بہترین', '0:مفت']);
  assert.deepEqual(tokens(unsupportedClaims(lines('Es gratis y el mejor'), ['Un editor'], 'es')), ['0:el mejor', '0:gratis']);
  assert.deepEqual(tokens(unsupportedClaims(lines('Der beste Editor, kostenlos'), ['Ein Editor'], 'de')), ['0:der beste', '0:kostenlos']);
  assert.deepEqual(tokens(unsupportedClaims(lines('Это лучший редактор'), ['Редактор'], 'ru')), ['0:лучший']);
  assert.deepEqual(tokens(unsupportedClaims(lines('यह free और best है'), allowed, 'hi')), ['0:best', '0:free']);
  // without the language only the English words are checked
  assert.deepEqual(unsupportedClaims(lines('यह सबसे तेज़ है'), allowed), []);
  assert.deepEqual(unsupportedClaims(lines('Das ist gratis'), ['Ein Editor'], undefined), []);
});

test('the 23 real replies of 2026-12-03 raise nothing against their own facts (no false alarms on real scripts)', () => {
  const facts = ['Sublime Text - the sophisticated text editor for code, markup and prose', 'You\'ll love the slick user interface, extraordinary features and amazing performance.', 'GPU Rendering', 'Apple Silicon and Linux ARM64', 'Tab Multi-Select', 'Context-Aware Auto Complete', 'Refreshed UI', 'TypeScript, JSX and TSX Support'];
  const offer = '$99 one-time licence';
  const real = lines('Juggling code, markup, and prose?', 'Meet Sublime Text, a sophisticated text editor.', 'Select multiple tabs with Tab Multi-Select.', 'Get GPU rendering and a refreshed interface.', 'It’s a $99 one-time licence.', 'Try Sublime Text.');
  assert.deepEqual(unsupportedClaims(real, [...facts, offer, 'Sublime Text', 'Developers']), []);
  const hindi = lines('प्रोग्रामिंग कहाँ से शुरू करें?', 'Python सीखना तेज़ और आसान है।', '20% की छूट शुक्रवार तक', 'इस सवाल में सबसे ज़रूरी क्या है?');
  assert.deepEqual(unsupportedClaims(hindi, ['Python is quick and easy to learn', '20% की छूट शुक्रवार तक', 'Python'], 'hi'), []);
});

test('versions are checked with the same language words', () => {
  const variant = { number: 2, label: 'V2', hook: 'सबसे तेज़ एडिटर', cta: 'आज ही आज़माएँ', lines: [{ text: 'सबसे तेज़ एडिटर', role: 'hook' as const, keyWords: [] }, { text: 'एडिटर कोड के लिए है', role: 'body' as const, keyWords: [] }, { text: 'आज ही आज़माएँ', role: 'cta' as const, keyWords: [] }] };
  assert.deepEqual(variantClaims(variant, ['एडिटर कोड के लिए है'], 'hi').map((c) => c.token), ['सबसे तेज']);
  assert.deepEqual(variantClaims(variant, ['एडिटर कोड के लिए है']).map((c) => c.token), []);
});

test('a thin list of facts for a long ad is noted; enough facts, or a short ad, are not', () => {
  const one = ['Python - the official home of the programming language'];
  const note = thinFactsNote(one, '', 60, 'en');
  assert.match(note ?? '', /short for a 60 second ad/);
  assert.match(note ?? '', /about 9 words of facts for a script of about 120 words/);
  assert.ok(thinFactsNote(one, '', 20, 'en'), 'a 20 s ad needs about 40 words; 9 is thin');
  assert.equal(thinFactsNote([...one, ...one, ...one], '', 20, 'en'), null, 'three such facts (27 words) are enough for 20 seconds');
  const many = Array.from({ length: 10 }, () => 'a fact of about eight words long here');
  assert.equal(thinFactsNote(many, '', 30, 'en'), null);
  assert.equal(thinFactsNote(many, '', 60, 'en'), null, '70 words of facts for a 120 word script is enough');
  assert.ok(thinFactsNote(many.slice(0, 2), 'Free for personal use', 60, 'hi'));
});

test('facts the user types stay ticked, are trimmed and cut, survive a new reading, and reach the prompt; too-short text is refused', () => {
  const mine = ownFact('  Made by hand   in Lahore  ');
  assert.equal(mine?.text, 'Made by hand in Lahore');
  assert.equal(mine?.kind, 'own');
  assert.equal(mine?.kept, true);
  assert.equal(ownFact('  ab '), null);
  assert.equal(ownFact('x'.repeat(500))!.text.length <= 220, true);
  const page = [{ id: 'a', kind: 'title' as const, text: 'Page title', kept: true }, mine!];
  assert.deepEqual(keepOwnFacts(page).map((f) => f.text), ['Made by hand in Lahore']);
  assert.deepEqual(factsForPrompt(page), ['Page title', 'Made by hand in Lahore']);
  assert.notEqual(ownFact('same words here')!.id, ownFact('same words here')!.id);
});
