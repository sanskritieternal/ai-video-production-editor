import test from 'node:test';
import assert from 'node:assert/strict';
import { REEL_LANGUAGES, REEL_LENGTHS, getReelLanguage } from './reelTypes.ts';
import { ownScriptToLines, pickKeyWords, planLines, splitScriptIntoLines, squash, targetWordCount } from './linePlanner.ts';
import { TRUTHFULNESS_RULE, buildReelScriptPrompt, parseReelScriptReply } from './scriptPrompt.ts';

const SAMPLES: Record<string, string> = {
  en: 'Stop scrolling. Here is a quick way to save an hour every day, and it takes two minutes to set up.',
  ur: 'سکرولنگ بند کریں۔ یہ ایک آسان طریقہ ہے جو روزانہ ایک گھنٹہ بچاتا ہے، اور اسے لگانے میں صرف دو منٹ لگتے ہیں۔',
  hi: 'स्क्रॉल करना बंद करें। यह एक आसान तरीका है जो हर दिन एक घंटा बचाता है, और इसे लगाने में दो मिनट लगते हैं।',
  ar: 'توقف عن التمرير. هذه طريقة سريعة توفر لك ساعة كل يوم، وتستغرق دقيقتين فقط للإعداد.',
  es: 'Deja de hacer scroll. Esta es una forma rápida de ahorrar una hora al día, y se configura en dos minutos.',
  fr: 'Arrêtez de faire défiler. Voici une façon rapide de gagner une heure par jour, et elle se règle en deux minutes.',
  de: 'Hör auf zu scrollen. Hier ist ein schneller Weg, jeden Tag eine Stunde zu sparen, und er ist in zwei Minuten eingerichtet.',
  pt: 'Pare de rolar. Aqui está um jeito rápido de economizar uma hora por dia, e leva dois minutos para configurar.',
  bn: 'স্ক্রল করা বন্ধ করুন। এটি প্রতিদিন এক ঘণ্টা বাঁচানোর একটি সহজ উপায়, আর সেট করতে মাত্র দুই মিনিট লাগে।',
  id: 'Berhenti menggulir. Ini cara cepat menghemat satu jam setiap hari, dan hanya butuh dua menit untuk mengaturnya.',
  tr: 'Kaydırmayı bırak. Her gün bir saat kazanmanın hızlı bir yolu burada, ve kurması sadece iki dakika sürer.',
  ru: 'Хватит листать. Вот быстрый способ экономить час каждый день, и его настройка занимает две минуты.',
  it: 'Smetti di scorrere. Ecco un modo rapido per risparmiare un’ora ogni giorno, e si imposta in due minuti.',
};

test('every language in the list has a sample, a pace and a right-to-left flag', () => {
  assert.equal(REEL_LANGUAGES.length, 13);
  assert.deepEqual(REEL_LANGUAGES.filter((language) => language.rtl).map((language) => language.id), ['ur', 'ar']);
  for (const language of REEL_LANGUAGES) {
    assert.ok(language.wordsPerSecond > 1.5 && language.wordsPerSecond < 4, language.id);
    assert.ok(SAMPLES[language.id], `no sample for ${language.id}`);
  }
  assert.equal(getReelLanguage('nope').id, 'en');
});

test('the target word count grows with the length and follows the language pace', () => {
  let previous = 0;
  for (const length of REEL_LENGTHS) {
    const words = targetWordCount(length, 'en');
    assert.ok(words > previous, `${length}s`);
    previous = words;
  }
  assert.ok(targetWordCount(30, 'es') > targetWordCount(30, 'de'));
  assert.equal(targetWordCount(0, 'en') >= 8, true);
});

test('own script: lines keep every word, in order, in every language', () => {
  for (const language of REEL_LANGUAGES) {
    const sample = SAMPLES[language.id];
    const lines = splitScriptIntoLines(sample, 6);
    assert.ok(lines.length >= 2, language.id);
    assert.equal(lines.join(' '), squash(sample), `${language.id} changed the words`);
    for (const line of lines) assert.ok(line.split(' ').length <= 6, `${language.id}: "${line}" is too long`);
  }
});

test('own script: right-to-left text keeps its reading order and its punctuation', () => {
  const lines = splitScriptIntoLines(SAMPLES.ur, 5);
  assert.ok(lines[0].startsWith('سکرولنگ'));
  assert.ok(lines.some((line) => line.endsWith('۔')));
  assert.ok(lines.join(' ').indexOf('سکرولنگ') < lines.join(' ').indexOf('منٹ'));
});

test('a long sentence is cut at a comma near the middle when there is one', () => {
  const lines = splitScriptIntoLines('one two three four, five six seven eight nine ten', 8);
  assert.deepEqual(lines, ['one two three four,', 'five six seven eight nine ten']);
});

test('ownScriptToLines gives the text unchanged, a hook first, and key words from the line', () => {
  const script = 'Stop scrolling right now. Productivity is simpler than people believe.';
  const lines = ownScriptToLines(script);
  assert.equal(lines.map((line) => line.text).join(' '), script);
  assert.equal(lines[0].role, 'hook');
  assert.ok(lines.slice(1).every((line) => line.role === 'body'));
  assert.ok(lines.every((line) => line.keyWords.length <= 2 && line.keyWords.every((word) => line.text.includes(word))));
  assert.deepEqual(pickKeyWords('a an the of it'), []);
});

test('planLines uses the voice word times when they are given', () => {
  const lines = ownScriptToLines('One two three. Four five six.', 3);
  const words = ['One', 'two', 'three.', 'Four', 'five', 'six.'].map((text, i) => ({ text, start: i * 0.5, end: i * 0.5 + 0.4 }));
  const timed = planLines(lines, { words });
  assert.equal(timed.length, 2);
  assert.equal(timed[0].start, 0);
  assert.equal(timed[0].end, 1.4);
  assert.equal(timed[1].start, 1.5);
  assert.equal(timed[1].index, 1);
});

test('planLines estimates when only the length is known, in order and inside the clip', () => {
  const lines = ownScriptToLines(SAMPLES.en, 5);
  const timed = planLines(lines, { totalSeconds: 10 });
  assert.equal(timed.length, lines.length);
  for (let i = 1; i < timed.length; i += 1) assert.ok(timed[i].start >= timed[i - 1].start);
  assert.ok(timed[timed.length - 1].end <= 10.5);
  assert.deepEqual(planLines([], { totalSeconds: 10 }), []);
  assert.deepEqual(planLines(lines, {}), []);
});

test('the prompt carries the truthfulness rule, the language, the length and the shape', () => {
  const prompt = buildReelScriptPrompt({ topic: 'Why sleep matters', language: 'ur', lengthSec: 30, cta: 'Follow for more' });
  assert.ok(prompt.includes(TRUTHFULNESS_RULE));
  assert.match(TRUTHFULNESS_RULE, /Do not invent statistics, prices/);
  assert.ok(prompt.includes('Urdu') && prompt.includes('30-second') && prompt.includes('Why sleep matters'));
  assert.ok(prompt.includes('Follow for more'));
  assert.match(prompt, /hook/);
  assert.match(prompt, /JSON only/);
  assert.match(buildReelScriptPrompt({ topic: 'x', language: 'en', lengthSec: 20 }), /Do not promise anything/);
});

test('the reply reader accepts fenced JSON, fixes roles and drops key words that are not in the line', () => {
  const reply = 'Sure!\n```json\n{"lines":[{"role":"hook","text":"Sleep is not optional","keyWords":["optional","banana"]},{"text":"Your brain cleans itself at night","keyWords":[]},{"role":"cta","text":"Follow for more","keyWords":["Follow"]}]}\n```';
  const lines = parseReelScriptReply(reply);
  assert.equal(lines.length, 3);
  assert.deepEqual(lines[0].keyWords, ['optional']);
  assert.equal(lines[1].role, 'body');
  assert.ok(lines[1].keyWords.length >= 1);
  assert.equal(lines[2].role, 'cta');
});

test('the reply reader returns nothing for a reply that is not usable', () => {
  assert.deepEqual(parseReelScriptReply(''), []);
  assert.deepEqual(parseReelScriptReply('no json here'), []);
  assert.deepEqual(parseReelScriptReply('{"lines":"x"}'), []);
  assert.deepEqual(parseReelScriptReply('{"lines":[{"text":"  "}]}'), []);
  assert.deepEqual(parseReelScriptReply('{bad json}'), []);
});
