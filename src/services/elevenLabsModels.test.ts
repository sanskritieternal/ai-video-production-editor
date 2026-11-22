import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SPEECH_MODEL, fetchSpeechModels, modelLabel, modelLanguageNote, resetSpeechModels, speechModels, textLanguages, type SpeechModel,
} from './elevenLabsModels.ts';

const raw = [
  { model_id: 'eleven_multilingual_v2', name: 'Eleven Multilingual v2', can_do_text_to_speech: true, can_use_style: true, languages: [{ language_id: 'en' }, { language_id: 'hi' }, { language_id: 'de' }, { language_id: 'ta' }] },
  { model_id: 'eleven_v3', name: 'Eleven v3', can_do_text_to_speech: true, can_use_style: false, languages: [{ language_id: 'EN' }, { language_id: 'hi' }, { language_id: 'gu' }, { language_id: 'mr' }, { language_id: 'pt-BR' }, { language_id: 'hi' }] },
  { model_id: 'eleven_english_sts_v2', name: 'English STS', can_do_text_to_speech: false, can_do_voice_conversion: true, languages: [{ language_id: 'en' }] },
  { model_id: 'alpha_tts', name: 'Alpha', can_do_text_to_speech: true, requires_alpha_access: true, languages: [] },
  { name: 'no id', can_do_text_to_speech: true },
  null,
];

test('only the models that can speak are listed, with their languages and whether they take a style', () => {
  assert.deepEqual(speechModels(raw), [
    { id: 'eleven_multilingual_v2', name: 'Eleven Multilingual v2', languages: ['en', 'hi', 'de', 'ta'], canUseStyle: true },
    { id: 'eleven_v3', name: 'Eleven v3', languages: ['en', 'hi', 'gu', 'mr', 'pt'], canUseStyle: false },
  ]);
  assert.deepEqual(speechModels({ no: 'list' }), []);
  assert.deepEqual(speechModels([{ model_id: 'plain', can_do_text_to_speech: true }]), [{ id: 'plain', name: 'plain', languages: [] }]);
  assert.equal(modelLabel(speechModels(raw)[0]), 'Eleven Multilingual v2 · 4 languages');
  assert.equal(modelLabel({ id: 'x', name: 'X', languages: [] }), 'X');
  assert.equal(DEFAULT_SPEECH_MODEL, 'eleven_multilingual_v2');
});

test('the language of a text is known from its writing, and Latin letters say nothing', () => {
  assert.deepEqual(textLanguages('નમસ્તે મિત્રો, આજે આપણે વાત કરીશું').map((language) => language.code), ['gu']);
  assert.deepEqual(textLanguages('नमस्ते दोस्तों, आज हम बात करेंगे').map((language) => language.code), ['hi', 'mr']);
  assert.deepEqual(textLanguages('வணக்கம் நண்பர்களே, இன்று நாம் பேசுவோம்').map((language) => language.code), ['ta']);
  assert.deepEqual(textLanguages('Hello friends, today we talk about voices'), []);
  assert.deepEqual(textLanguages('Guten Tag, wie geht es Ihnen heute?'), []);
  assert.deepEqual(textLanguages('અ'), [], 'too short to tell');
  assert.deepEqual(textLanguages(''), []);
});

test('a model that does not list the language of the text is named, with the models that do', () => {
  const [v2, v3] = speechModels(raw) as [SpeechModel, SpeechModel];
  const gujarati = 'નમસ્તે મિત્રો, આજે આપણે વાત કરીશું';
  const note = modelLanguageNote(v2, gujarati, [v2, v3]);
  assert.match(String(note), /^The ElevenLabs model "Eleven Multilingual v2" does not list Gujarati \(it lists 4 languages\), so this text may be read wrongly\./);
  assert.match(String(note), /Models of your account that list Gujarati: Eleven v3 \(choose one under Model\)\./);
  assert.equal(modelLanguageNote(v3, gujarati, [v2, v3]), null, 'v3 lists it');
  assert.equal(modelLanguageNote(v2, 'नमस्ते दोस्तों, आज हम बात करेंगे', [v2, v3]), null, 'Hindi is listed');
  const marathiOnly: SpeechModel = { id: 'mr', name: 'Marathi only', languages: ['mr'] };
  assert.equal(modelLanguageNote(marathiOnly, 'नमस्ते दोस्तों, आज हम बात करेंगे'), null, 'Devanagari may be Marathi: one of the two is enough');
  const none = modelLanguageNote(v2, gujarati, [v2]);
  assert.match(String(none), /None of the models of your account lists Gujarati: speak it with an Edge or Azure voice, then use Change voice/);
  const devanagari = modelLanguageNote({ id: 'x', name: 'X', languages: ['en'] }, 'नमस्ते दोस्तों, आज हम बात करेंगे');
  assert.match(String(devanagari), /does not list Hindi or Marathi/);
});

test('nothing is said when nothing can be known', () => {
  const [v2] = speechModels(raw) as [SpeechModel];
  assert.equal(modelLanguageNote(undefined, 'નમસ્તે મિત્રો, આજે આપણે વાત કરીશું'), null, 'no model to ask');
  assert.equal(modelLanguageNote({ id: 'x', name: 'X', languages: [] }, 'નમસ્તે મિત્રો, આજે આપણે વાત કરીશું'), null, 'a model whose list is unknown');
  assert.equal(modelLanguageNote(v2, 'Hello friends, today we talk', []), null, 'Latin letters');
  assert.equal(modelLanguageNote(v2, ''), null);
});

test('the models of the account are read from GET /models once, and a failure gives an empty list', async () => {
  resetSpeechModels();
  const seen: Array<{ url: string; headers: unknown }> = [];
  const fetchImpl = (async (url: string, init: RequestInit) => { seen.push({ url, headers: init.headers }); return new Response(JSON.stringify(raw), { status: 200 }); }) as unknown as typeof fetch;
  const list = await fetchSpeechModels({ apiKey: 'k', fetchImpl });
  assert.deepEqual(list.map((model) => model.id), ['eleven_multilingual_v2', 'eleven_v3']);
  assert.deepEqual(seen[0], { url: 'https://api.elevenlabs.io/v1/models', headers: { 'xi-api-key': 'k' } });
  assert.deepEqual(await fetchSpeechModels({ apiKey: '', fetchImpl }), [], 'no key: nothing asked');
  assert.deepEqual(await fetchSpeechModels({ apiKey: 'k', fetchImpl: (async () => new Response('', { status: 401 })) as unknown as typeof fetch }), []);
  assert.deepEqual(await fetchSpeechModels({ apiKey: 'k', fetchImpl: (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch }), []);
  assert.deepEqual(await fetchSpeechModels({ apiKey: 'k', fetchImpl: (async () => new Response('not json', { status: 200 })) as unknown as typeof fetch }), []);
});
