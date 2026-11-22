import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LANGUAGES, buildTranslationPrompt, dominantScript, findLanguage, fitVerdict, parseKeepList, parseShortenReply, parseTranslationReply,
  protectLine, restoreLine, shortenLine, suggestVoiceFor, translateScript, voiceLanguageCode, voiceLanguageNote,
} from './voiceTranslate.ts';

const hindi = findLanguage('hi')!;
const german = findLanguage('de')!;

test('languages are found by code or locale, and unknown ones are not', () => {
  assert.equal(findLanguage('hi-IN')?.name, 'Hindi');
  assert.equal(findLanguage('GU')?.name, 'Gujarati');
  assert.equal(findLanguage('xx'), undefined);
  assert.equal(findLanguage(''), undefined);
  assert.ok(LANGUAGES.length >= 20 && new Set(LANGUAGES.map((language) => language.code)).size === LANGUAGES.length);
});

test('the script of a text: Devanagari, Gujarati, Latin, and nothing for very short text', () => {
  assert.equal(dominantScript('यह एक परीक्षा है और यह हिन्दी में है।')?.script, 'Devanagari');
  assert.equal(dominantScript('આ એક પરીક્ષા છે અને આ ગુજરાતી છે.')?.script, 'Gujarati');
  assert.equal(dominantScript('This is a test of the English text.')?.script, 'Latin');
  assert.equal(dominantScript('Hi'), null);
  const mixed = dominantScript('यह एक परीक्षा है और यह हिन्दी में है। with a little English');
  assert.equal(mixed?.script, 'Devanagari');
  assert.ok(mixed!.share > 0.6 && mixed!.share < 1);
});

test('a voice name gives its language, and other voice names give none', () => {
  assert.equal(voiceLanguageCode('hi-IN-SwaraNeural'), 'hi');
  assert.equal(voiceLanguageCode('en-US-AvaMultilingualNeural'), 'en');
  assert.equal(voiceLanguageCode('Kore'), '');
  assert.equal(voiceLanguageCode('Microsoft Zira Desktop'), '');
  assert.equal(voiceLanguageCode(''), '');
});

test('a voice for another language than the text is warned about; the right voice, a multilingual one and other engines are not', () => {
  const hindiText = 'यह एक परीक्षा है और यह हिन्दी में है।';
  const note = voiceLanguageNote(hindiText, 'en-US-AriaNeural');
  assert.match(String(note), /Aria speaks English/);
  assert.match(String(note), /Devanagari/);
  assert.match(String(note), /Hindi/);
  assert.equal(voiceLanguageNote(hindiText, 'hi-IN-SwaraNeural'), null);
  assert.equal(voiceLanguageNote(hindiText, 'en-US-AvaMultilingualNeural'), null);
  assert.equal(voiceLanguageNote(hindiText, 'Kore'), null);
  assert.equal(voiceLanguageNote('Short', 'hi-IN-SwaraNeural'), null);
  assert.match(String(voiceLanguageNote('This is an English sentence for a Hindi voice.', 'hi-IN-SwaraNeural')), /Swara speaks Hindi, but the text is mostly in Latin/);
  assert.equal(voiceLanguageNote('Das ist ein deutscher Satz mit genug Buchstaben.', 'en-US-AriaNeural'), null, 'German and English share the Latin letters');
});

test('the voice offered for a language is not multilingual, and matches the gender when it can', () => {
  const voices = [
    { name: 'hi-IN-AvaMultilingualNeural', locale: 'hi-IN', gender: 'Female' },
    { name: 'hi-IN-MadhurNeural', locale: 'hi-IN', gender: 'Male' },
    { name: 'hi-IN-SwaraNeural', locale: 'hi-IN', gender: 'Female' },
    { name: 'en-US-AriaNeural', locale: 'en-US', gender: 'Female' },
  ];
  assert.equal(suggestVoiceFor('hi', voices)?.name, 'hi-IN-MadhurNeural');
  assert.equal(suggestVoiceFor('hi', voices, 'Female')?.name, 'hi-IN-SwaraNeural');
  assert.equal(suggestVoiceFor('de', voices), undefined);
  assert.equal(suggestVoiceFor('xx', voices), undefined);
  assert.equal(suggestVoiceFor('hi', [voices[0]])?.name, 'hi-IN-AvaMultilingualNeural', 'a multilingual voice is better than none');
});

test('a line is split into its name, the directives at its ends, and the words with markers for the ones inside', () => {
  const line = protectLine('Ravi: [interrupt] Hello [pause 1s] there, [[NPX|N P X]] friend. [pause 2s]');
  assert.equal(line.speaker, 'Ravi');
  assert.equal(line.lead, '[interrupt]');
  assert.equal(line.tail, '[pause 2s]');
  assert.equal(line.body, 'Hello <t1/> there, <t2/> friend.');
  assert.deepEqual(line.markers, ['[pause 1s]', '[[NPX|N P X]]']);
  assert.equal(line.hasSpeech, true);
  const plain = protectLine('Just words here.');
  assert.deepEqual([plain.speaker, plain.lead, plain.tail, plain.body, plain.markers.length], [null, '', '', 'Just words here.', 0]);
  assert.equal(protectLine('[pause 2s]').hasSpeech, false);
  assert.equal(protectLine('Ravi:').hasSpeech, false);
  assert.equal(protectLine('Ravi: [interrupt] [pause 1s]').hasSpeech, false);
});

test('the translated words go back between the name and the directives, with the inner ones where the model left them', () => {
  const line = protectLine('Ravi: [interrupt] Hello [pause 1s] there. [pause 2s]');
  const restored = restoreLine(line, 'नमस्ते <t1/> वहाँ।');
  assert.equal(restored.text, 'Ravi: [interrupt] नमस्ते [pause 1s] वहाँ। [pause 2s]');
  assert.deepEqual(restored.notes, []);
  const spaced = restoreLine(line, 'नमस्ते < t1 /> वहाँ।');
  assert.equal(spaced.text, restored.text);
});

test('a marker the model dropped is put at the end with a note, and a stray or repeated one is removed', () => {
  const line = protectLine('Hello [pause 1s] there.');
  const dropped = restoreLine(line, 'नमस्ते वहाँ।');
  assert.equal(dropped.text, 'नमस्ते वहाँ। [pause 1s]');
  assert.match(dropped.notes[0], /moved to the end/);
  const messy = restoreLine(line, 'a <t1/> b <t1/> c <t7/>');
  assert.equal(messy.text, 'a [pause 1s] b c');
  assert.equal(messy.notes.length, 2);
});

test('names to keep and glossary lines are told apart', () => {
  const parsed = parseKeepList('Ravi\nEkadashi = एकादशी\n\n  Meera  ;Ravi\nbad = \n= bad');
  assert.deepEqual(parsed.keep, ['Ravi', 'Meera']);
  assert.deepEqual(parsed.glossary, [{ source: 'Ekadashi', target: 'एकादशी' }]);
});

test('the request names the languages, the markers and the answer shape; seconds only when matching the time', () => {
  const lines = [{ id: 1, speaker: 'Ravi', text: 'Hello <t1/> there.', seconds: 2.5 }];
  const same = buildTranslationPrompt(lines, { target: hindi, mode: 'same', keep: ['Ravi'], glossary: [{ source: 'Ekadashi', target: 'एकादशी' }] });
  assert.match(same, /into Hindi/);
  assert.match(same, /<t1\/>/);
  assert.match(same, /Devanagari/);
  assert.match(same, /do not translate them[^\n]*Ravi/);
  assert.match(same, /Ekadashi = एकादशी/);
  assert.match(same, /\{"lines":\[\{"id":1,"text":"…"\}\]\}/);
  assert.ok(!/how long the original takes/.test(same));
  const fit = buildTranslationPrompt(lines, { target: german, source: hindi, mode: 'fit', keep: [], glossary: [] });
  assert.match(fit, /from Hindi into German/);
  assert.match(fit, /how long the original takes to say/);
  assert.match(fit, /"seconds":2\.5/);
});

test('the reply is read as JSON in several shapes, and what is missing is listed', () => {
  const ids = [1, 2, 3];
  const plain = parseTranslationReply('{"lines":[{"id":1,"text":"a"},{"id":"2","text":"b"},{"id":3,"text":"c"}]}', ids);
  assert.deepEqual([...plain.byId.entries()], [[1, 'a'], [2, 'b'], [3, 'c']]);
  assert.deepEqual(plain.missing, []);
  const fenced = parseTranslationReply('Here it is:\n```json\n{"lines":[{"id":1,"text":"a"},{"id":3,"text":"c"}]}\n```', ids);
  assert.deepEqual(fenced.missing, [2]);
  assert.deepEqual([...parseTranslationReply('[{"id":2,"translation":"b"}]', ids).byId.entries()], [[2, 'b']]);
  assert.deepEqual([...parseTranslationReply('{"lines":["x","y","z"]}', ids).byId.entries()], [[1, 'x'], [2, 'y'], [3, 'z']]);
  assert.deepEqual(parseTranslationReply('{"lines":["x","y"]}', ids).missing, [1, 2, 3], 'strings only count when there is one for every line');
  assert.deepEqual(parseTranslationReply('not json at all', ids).missing, ids);
  assert.deepEqual(parseTranslationReply('{"lines":[{"id":9,"text":"stray"},{"id":1,"text":"  "}]}', ids).missing, ids);
});

/** A model that answers "<text> (de)" for every line it is asked about, and can be told to leave lines out. */
const fakeModel = (options: { skip?: (id: number, call: number) => boolean } = {}) => {
  const prompts: string[] = [];
  const ask = async (prompt: string) => {
    prompts.push(prompt);
    const input = JSON.parse(prompt.slice(prompt.indexOf('Input:\n') + 7)) as { lines: Array<{ id: number; text: string }> };
    return JSON.stringify({ lines: input.lines.filter((line) => !options.skip?.(line.id, prompts.length)).map((line) => ({ id: line.id, text: `${line.text} (de)` })) });
  };
  return { ask, prompts };
};

test('a script comes back as a script: names, blank lines and directives kept, only the words translated', async () => {
  const { ask, prompts } = fakeModel();
  const script = 'Ravi: [interrupt] Hello [pause 1s] there.\n\nMeera: Good morning.\n[pause 2s]\nRavi:\nNarration without a name.';
  const result = await translateScript(script, { target: german, mode: 'same', ask });
  assert.equal(prompts.length, 1);
  assert.equal(result.text, 'Ravi: [interrupt] Hello [pause 1s] there. (de)\n\nMeera: Good morning. (de)\n[pause 2s]\nRavi:\nNarration without a name. (de)');
  assert.equal(result.translatedCount, 3);
  assert.equal(result.unanswered, 0);
  assert.deepEqual(result.lines.map((line) => line.wasTranslated), [true, false, true, false, false, true]);
  assert.equal(result.lines[2].speaker, 'Meera');
  assert.ok(!prompts[0].includes('Ravi:'), 'the name is sent as a field, not inside the words');
});

test('matching the time sends each line\'s length: measured when it was spoken, estimated otherwise', async () => {
  const { ask, prompts } = fakeModel();
  const result = await translateScript('Ravi: Hello there my friend.\nMeera: Good morning to you all today.', {
    target: hindi, mode: 'fit', ask, secondsFor: (raw) => (raw.startsWith('Ravi') ? 3.04 : undefined),
  });
  const sent = JSON.parse(prompts[0].slice(prompts[0].indexOf('Input:\n') + 7)).lines as Array<{ seconds: number }>;
  assert.equal(sent[0].seconds, 3);
  assert.equal(sent[1].seconds, 2.4, 'six words at 2.5 a second');
  assert.deepEqual(result.lines.map((line) => [line.sourceSeconds, line.sourceMeasured]), [[3, true], [2.4, false]]);
});

test('long scripts go in batches, and a line the model leaves out is asked for again', async () => {
  const { ask, prompts } = fakeModel({ skip: (id, call) => id === 2 && call === 1 });
  const script = ['One.', 'Two.', 'Three.', 'Four.', 'Five.'].join('\n');
  const progress: Array<[number, number]> = [];
  const result = await translateScript(script, { target: german, mode: 'same', ask, batchLines: 3, onProgress: (done, total) => progress.push([done, total]) });
  assert.equal(prompts.length, 3, 'two batches and one repair');
  assert.equal(result.translatedCount, 5);
  assert.equal(result.text, 'One. (de)\nTwo. (de)\nThree. (de)\nFour. (de)\nFive. (de)');
  assert.deepEqual(progress, [[3, 5], [5, 5]]);
});

test('a line that is never answered stays as it was, with a note, and glossary terms are checked', async () => {
  const { ask } = fakeModel({ skip: (id) => id === 2 });
  const result = await translateScript('One.\nTwo.\nEkadashi comes.', {
    target: hindi, mode: 'same', ask, glossary: [{ source: 'Ekadashi', target: 'एकादशी' }],
  });
  assert.equal(result.unanswered, 1);
  assert.equal(result.lines[1].translated, 'Two.');
  assert.match(result.lines[1].notes[0], /no translation/);
  assert.match(result.lines[2].notes.join(' '), /"Ekadashi" was not translated as "एकादशी"/);
});

test('a model that fails stops the translation with its own error, and cancelling stops between batches', async () => {
  await assert.rejects(() => translateScript('One.', { target: german, mode: 'same', ask: async () => { throw new Error('Quota used up.'); } }), /Quota used up/);
  let calls = 0;
  const { ask } = fakeModel();
  const result = await translateScript('One.\nTwo.\nThree.', { target: german, mode: 'same', ask: (prompt) => { calls += 1; return ask(prompt); }, batchLines: 1, isCancelled: () => calls >= 1 });
  assert.equal(calls, 1);
  assert.equal(result.translatedCount, 1);
});

test('a shorter line keeps the name and the directives at its ends', async () => {
  const shorter = await shortenLine('Ravi: [interrupt] Ein sehr langer Satz. [pause 1s]', { target: german, seconds: 2, currentSeconds: 4, ask: async () => '"Ein kurzer Satz."' });
  assert.equal(shorter.text, 'Ravi: [interrupt] Ein kurzer Satz. [pause 1s]');
  assert.equal((await shortenLine('[pause 1s]', { target: german, seconds: 2, currentSeconds: 4, ask: async () => 'x' })).text, '[pause 1s]');
  assert.match((await shortenLine('Satz.', { target: german, seconds: 2, currentSeconds: 4, ask: async () => '   ' })).notes[0], /no shorter line/);
  assert.equal(parseShortenReply('```\n“Kurz.”\n```'), 'Kurz.');
});

test('a spoken translation fits, is tight, will not fit, or is much shorter than the original', () => {
  assert.equal(fitVerdict(4, 4).level, 'fits');
  assert.equal(fitVerdict(4, 4.15).level, 'fits');
  assert.equal(fitVerdict(4, 3).level, 'fits');
  const tight = fitVerdict(4, 4.6);
  assert.equal(tight.level, 'tight');
  assert.match(tight.label, /\+15%/);
  const long = fitVerdict(4, 5.5);
  assert.equal(long.level, 'long');
  assert.match(long.label, /\+1\.5 s/);
  assert.equal(fitVerdict(4, 2).level, 'short');
  assert.equal(fitVerdict(0, 3).level, 'fits', 'with no original length there is nothing to compare');
});

test('a mood written after the name survives translation and is not sent to the model', () => {
  const line = protectLine('Meera (worried): [pause 1s] Where is he?');
  assert.equal(line.speaker, 'Meera');
  assert.equal(line.mood, 'worried');
  assert.equal(line.body, 'Where is he?');
  const back = restoreLine(line, 'वह कहाँ है?');
  assert.equal(back.text, 'Meera (worried): [pause 1s] वह कहाँ है?');
  assert.equal(protectLine('Ravi: Hello').mood, undefined);
  assert.equal(restoreLine(protectLine('Ravi: Hello'), 'नमस्ते').text, 'Ravi: नमस्ते');
});

test('a comment line is kept as it is and is never sent to the text provider', async () => {
  const { ask, prompts } = fakeModel();
  const result = await translateScript(['Ravi: Hello.', '// slower here, she is crying', 'Meera: Goodbye.'].join('\n'), { target: german, mode: 'same', ask });
  assert.equal(prompts.length, 1);
  assert.ok(!prompts[0].includes('slower here'), 'the note is not in the question');
  assert.equal(result.text, 'Ravi: Hello. (de)\n// slower here, she is crying\nMeera: Goodbye. (de)');
  assert.equal(result.lines[1].wasTranslated, false);
  assert.equal(result.translatedCount, 2);
});
