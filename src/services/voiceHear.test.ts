import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_COMPARE, SAMPLE_LINES, firstSpokenLine, hearKey, sampleLanguage, sampleTextFor, toggleCompare } from './voiceHear.ts';
import { LANGUAGES, dominantScript } from './voiceTranslate.ts';

test('there is a sample sentence for every language the editor knows, written in that language\'s letters', () => {
  assert.deepEqual(Object.keys(SAMPLE_LINES).sort(), LANGUAGES.map((language) => language.code).sort());
  for (const language of LANGUAGES) {
    const sample = SAMPLE_LINES[language.code];
    const script = dominantScript(sample);
    assert.ok(script, `${language.code} has letters`);
    assert.ok(language.scripts.includes(script!.script), `${language.code}: the sample is in ${script!.script}, not ${language.scripts.join('/')}`);
    assert.ok(sample.length > 15 && sample.length < 160, `${language.code}: a short sentence`);
  }
});

test('the sample language comes from the voice name, the locale, or the text it will read', () => {
  assert.equal(sampleLanguage({ voice: 'hi-IN-SwaraNeural' }), 'hi');
  assert.equal(sampleLanguage({ voice: 'gu-IN-DhwaniNeural' }), 'gu');
  assert.equal(sampleLanguage({ voice: 'en-US-AriaNeural', text: 'નમસ્તે મિત્રો, આજે આપણે વાત કરીશું' }), 'en', 'a voice of one language keeps its own');
  assert.equal(sampleLanguage({ voice: 'Microsoft Heera Desktop', locale: 'hi-IN' }), 'hi');
  assert.equal(sampleLanguage({ voice: 'en-US-AvaMultilingualNeural', text: 'નમસ્તે મિત્રો, આજે આપણે વાત કરીશું' }), 'gu', 'a multilingual voice follows the text');
  assert.equal(sampleLanguage({ voice: 'Kore', text: 'வணக்கம் நண்பர்களே, இன்று நாம் பேசுவோம்' }), 'ta');
  assert.equal(sampleLanguage({ voice: 'Kore', text: 'Hello friends, today we talk about voices' }), 'en');
  assert.equal(sampleLanguage({ voice: 'Kore' }), 'en');
  assert.equal(sampleLanguage({ voice: 'xx-YY-SomeNeural' }), 'en', 'an unknown language falls back to English');
  assert.equal(sampleLanguage({}), 'en');
});

test('the first line of the text, as it is spoken', () => {
  assert.equal(firstSpokenLine('\n  \nRavi (angry): Get out [pause 1s] now.\nSecond line.'), 'Get out now.');
  assert.equal(firstSpokenLine('[pause 2s]\n[[NPX|N P X]] is ready.'), 'N P X is ready.');
  assert.equal(firstSpokenLine('Narrator:\nIt was late.'), 'It was late.');
  assert.equal(firstSpokenLine('   '), '');
  assert.equal(firstSpokenLine(''), '');
  const long = 'This sentence is short enough. ' + 'And this other one keeps going for a long while without any end in sight, ' + 'so it must be cut somewhere sensible, before the limit is reached by the reader.';
  assert.equal(firstSpokenLine(long), 'This sentence is short enough.');
  assert.ok(firstSpokenLine('word '.repeat(60)).length <= 140);
  assert.equal(firstSpokenLine('Mr. ' + 'Smith went to the shop and then he walked home along the river, '.repeat(3)).startsWith('Mr. Smith went'), true, 'an early full stop is not a sentence end');
  assert.equal(firstSpokenLine('यह पहला वाक्य है। ' + 'यह एक बहुत लंबा दूसरा वाक्य है जो बिना रुके चलता ही रहता है और कहीं खत्म नहीं होता और फिर भी चलता रहता है और रुकने का नाम ही नहीं लेता'), 'यह पहला वाक्य है।');
});

test('the sample is the standard sentence in the voice\'s language, or the first line of the text when asked', () => {
  assert.equal(sampleTextFor({ voice: 'hi-IN-SwaraNeural' }), SAMPLE_LINES.hi);
  assert.equal(sampleTextFor({ voice: 'hi-IN-SwaraNeural', text: 'My own line.', mode: 'standard' }), SAMPLE_LINES.hi);
  assert.equal(sampleTextFor({ voice: 'hi-IN-SwaraNeural', text: 'मेरी अपनी पंक्ति।', mode: 'mine' }), 'मेरी अपनी पंक्ति।');
  assert.equal(sampleTextFor({ voice: 'hi-IN-SwaraNeural', text: '  ', mode: 'mine' }), SAMPLE_LINES.hi, 'no text: the standard sentence');
  assert.equal(sampleTextFor({ voice: 'Kore', text: 'નમસ્તે મિત્રો, આજે આપણે વાત કરીશું' }), SAMPLE_LINES.gu);
  assert.equal(sampleTextFor({}), SAMPLE_LINES.en);
});

test('the compare tray holds up to four voices; a fifth is refused', () => {
  assert.equal(MAX_COMPARE, 4);
  let tray: string[] = [];
  for (const voice of ['a', 'b', 'c', 'd']) tray = toggleCompare(tray, voice).list;
  assert.deepEqual(tray, ['a', 'b', 'c', 'd']);
  const refused = toggleCompare(tray, 'e');
  assert.deepEqual([refused.list, refused.full], [['a', 'b', 'c', 'd'], true]);
  assert.deepEqual(toggleCompare(tray, 'b'), { list: ['a', 'c', 'd'], full: false });
  assert.deepEqual(toggleCompare(['a'], 'a'), { list: [], full: false });
  assert.deepEqual(toggleCompare(['a'], 'b', 1), { list: ['a'], full: true });
});

test('one recording for the same engine, voice, settings and words', () => {
  const a = hearKey({ engine: 'edge', voice: 'hi-IN-SwaraNeural' }, 'Hello');
  assert.equal(a, hearKey({ engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 0, pitch: 0, volume: 0 }, 'Hello'));
  assert.notEqual(a, hearKey({ engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 10 }, 'Hello'));
  assert.notEqual(a, hearKey({ engine: 'azure', voice: 'hi-IN-SwaraNeural' }, 'Hello'));
  assert.notEqual(a, hearKey({ engine: 'edge', voice: 'hi-IN-MadhurNeural' }, 'Hello'));
  assert.notEqual(a, hearKey({ engine: 'edge', voice: 'hi-IN-SwaraNeural' }, 'Hello!'));
});

test('the same words in another ElevenLabs model are another recording, and other engines do not care', () => {
  const eleven = { engine: 'elevenlabs', voice: 'abc' };
  assert.equal(hearKey(eleven, 'Hello'), hearKey({ ...eleven, model: '' }, 'Hello'));
  assert.notEqual(hearKey(eleven, 'Hello'), hearKey({ ...eleven, model: 'eleven_v3' }, 'Hello'));
  assert.equal(hearKey({ engine: 'edge', voice: 'v' }, 'Hello'), hearKey({ engine: 'edge', voice: 'v', model: 'eleven_v3' }, 'Hello'));
});
