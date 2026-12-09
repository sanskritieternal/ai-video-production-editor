import test from 'node:test';
import assert from 'node:assert/strict';
import { WHISPER_CHUNK, WHISPER_LANGUAGES, WHISPER_MODEL_KEYS, assembleTranscript, isWhisperLanguage, isWhisperModelKey, looksLikeNoise, placeChunkWords, planChunks, whisperChoiceWarning, whisperNoWordsMessage } from './whisperChunks.ts';

test('speech is grouped into stretches of at most 28 s, each ending at a pause, with a little quiet kept round it', () => {
  const runs = [{ start: 1, end: 6 }, { start: 7, end: 14 }, { start: 15, end: 22 }, { start: 23, end: 30 }, { start: 31, end: 36 }];
  const chunks = planChunks(runs, 40);
  assert.equal(chunks.length, 2);
  assert.deepEqual(chunks[0].runs, [{ start: 1, end: 6 }, { start: 7, end: 14 }, { start: 15, end: 22 }, { start: 23, end: 30 }].slice(0, 3));
  assert.equal(chunks[0].start, 0.75);
  assert.equal(chunks[0].end, 22.25);
  assert.deepEqual(chunks[1].runs, [{ start: 23, end: 30 }, { start: 31, end: 36 }]);
  assert.ok(chunks.every((chunk) => chunk.end - chunk.start <= WHISPER_CHUNK.maxSeconds));
});

test('the padding never goes outside the recording, and a quiet recording has no stretches', () => {
  const [chunk] = planChunks([{ start: 0.1, end: 3.9 }], 4);
  assert.equal(chunk.start, 0);
  assert.equal(chunk.end, 4);
  assert.deepEqual(planChunks([], 10), []);
  assert.deepEqual(planChunks([{ start: 5, end: 5.01 }], 10), [], 'a click is not speech');
});

test('a speaker who does not pause for a minute is cut into pieces that fit', () => {
  const chunks = planChunks([{ start: 0, end: 65 }], 65);
  assert.ok(chunks.length >= 3);
  assert.ok(chunks.every((chunk) => chunk.end - chunk.start <= WHISPER_CHUNK.maxSeconds + 1e-9), JSON.stringify(chunks.map((chunk) => chunk.end - chunk.start)));
  const covered = chunks.flatMap((chunk) => chunk.runs).reduce((sum, run) => sum + run.end - run.start, 0);
  assert.ok(Math.abs(covered - 65) < 1e-6, 'every second of the speech is in some stretch');
});

test('the words of a stretch are placed on its speech, in the recording\'s own time', () => {
  const chunk = { start: 9.75, end: 20.25, runs: [{ start: 10, end: 14 }, { start: 16, end: 20 }] };
  const words = placeChunkWords('one two three four five six seven eight', chunk);
  assert.equal(words.length, 8);
  assert.ok(words[0].start >= 9.99 && words[0].start < 10.5, `first word starts at ${words[0].start}`);
  assert.ok(words[7].end <= 20.01 && words[7].end > 19.5, `last word ends at ${words[7].end}`);
  assert.ok(words.every((word, i) => word.end >= word.start && (i === 0 || word.start >= words[i - 1].end - 1e-6)), 'in order, no overlaps');
  const inGap = words.filter((word) => word.start > 14.05 && word.end < 15.95);
  assert.equal(inGap.length, 0, 'no word is said in the pause between the two stretches of speech');
  assert.deepEqual(placeChunkWords('', chunk), []);
});

test('the transcript joins the stretches in order and takes the language most of the speech was in', () => {
  const a = { start: 0, end: 5, runs: [{ start: 0.2, end: 4.8 }] };
  const b = { start: 6, end: 20, runs: [{ start: 6.2, end: 19.8 }] };
  const c = { start: 21, end: 24, runs: [{ start: 21.2, end: 23.8 }] };
  const result = assembleTranscript([{ chunk: a, text: 'Hello there.', lang: 'en' }, { chunk: b, text: 'Namaste dost kaise ho aap.', lang: 'hi' }, { chunk: c, text: '  ', lang: 'en' }]);
  assert.equal(result.transcript, 'Hello there. Namaste dost kaise ho aap.');
  assert.equal(result.languageCode, 'hi', 'the longer speech decides');
  assert.equal(result.words.length, 7);
  assert.ok(result.words[2].start >= 6 && result.words[6].end <= 20);
  assert.deepEqual(assembleTranscript([]), { words: [], transcript: '' });
  assert.equal(assembleTranscript([{ chunk: a, text: 'Hi.' }]).languageCode, undefined);
});

test('the filler Whisper invents on noise is recognised', () => {
  assert.equal(looksLikeNoise(''), true);
  // APP-480: a Gujarati loop (one token repeated) is noise
  assert.equal(looksLikeNoise(Array(20).fill('ॐ').join(' ')), true);
  assert.equal(looksLikeNoise(' ... '), true);
  assert.equal(looksLikeNoise('♪♪'), true);
  assert.equal(looksLikeNoise('you you you you you you you you'), true);
  assert.equal(looksLikeNoise('The morning train leaves at six.'), false);
  assert.equal(looksLikeNoise('Thank you.'), false);
});

test('the model sizes and languages the page offers are checked by name', () => {
  assert.deepEqual([...WHISPER_MODEL_KEYS], ['base', 'small', 'turbo']);
  assert.equal(isWhisperModelKey('small'), true);
  assert.equal(isWhisperModelKey('Small'), false);
  assert.equal(isWhisperModelKey('__proto__'), false);
  assert.equal(isWhisperModelKey(null), false);
  assert.equal(WHISPER_LANGUAGES[0].code, '', 'the first choice is to detect the language');
  assert.equal(isWhisperLanguage(''), true);
  assert.equal(isWhisperLanguage('hi'), true);
  assert.equal(isWhisperLanguage('HI'), false);
  assert.equal(isWhisperLanguage(undefined), false);
  assert.equal(new Set(WHISPER_LANGUAGES.map((entry) => entry.code)).size, WHISPER_LANGUAGES.length, 'no language is listed twice');
});

test('a choice of model and language that was measured to read badly comes with a sentence, and the others with none', () => {
  assert.match(whisperChoiceWarning('base', 'hi'), /base cannot read this language.*choose Whisper small/i);
  assert.match(whisperChoiceWarning('base', 'gu'), /base cannot read/);
  assert.match(whisperChoiceWarning('turbo', 'hi'), /repeats one syllable.*small for Hindi/);
  assert.match(whisperChoiceWarning('small', 'gu'), /cannot read Gujarati.*another transcription provider/);
  assert.match(whisperChoiceWarning('turbo', 'gu'), /cannot read Gujarati.*another transcription provider/);
  for (const [model, language] of [['small', 'hi'], ['small', ''], ['small', 'en'], ['base', 'en'], ['base', ''], ['turbo', 'en'], ['base', 'fr'], ['small', 'mr'], ['small', 'ta']]) {
    assert.equal(whisperChoiceWarning(model, language), '', `${model} with "${language}": nothing was measured to be wrong, so nothing is said`);
  }
});

test('APP-480: when nothing was read, a Gujarati choice with Whisper small says why; other choices keep the plain message', () => {
  assert.match(whisperNoWordsMessage('small', 'gu'), /heard no words.*cannot read Gujarati/);
  assert.match(whisperNoWordsMessage('small', 'en'), /clear speech/);
});
