import test from 'node:test';
import assert from 'node:assert/strict';
import { moodParts, moodText } from './voiceMood.ts';
import { splitSpeakerPrefix } from './voiceSpeakers.ts';
import {
  currentDelivery, describeDeliveryOf, directLine, directionPrompt, directiveText, parseDirectionAnswer, readDirection, rewriteDelivery,
} from './voiceDirect.ts';

const read = (note: string, current?: { mood?: string; speed?: number }) => readDirection(note, current).delivery;

test('moods keep their strength when they are read apart and written back', () => {
  assert.deepEqual(moodParts('very angry, a bit tired, calm'), [{ id: 'angry', level: 1 }, { id: 'tired', level: -1 }, { id: 'calm', level: 0 }]);
  assert.equal(moodText(moodParts('very angry, a bit tired, calm')), 'very angry, slightly tired, calm');
  assert.deepEqual(moodParts(moodText(moodParts('whispering, very sad'))), moodParts('whispering, very sad'));
  assert.deepEqual(moodParts('angry angry'), [{ id: 'angry', level: 0 }], 'a mood named twice counts once');
  assert.deepEqual(moodParts(''), []);
  assert.equal(moodText([]), '');
  assert.equal(moodText([{ id: 'nothing', level: 0 }]), '', 'an id that is no mood is dropped');
});

test('a speaker line is cut exactly where the colon is, with nothing lost', () => {
  for (const line of ['Ravi: Get out.', 'Ravi (angry): Get out.', '- **Ravi (angry):** Get out.', '[Ravi]: Get out.', 'Meera Sharma:   Hello', '  Ravi : Hi']) {
    const split = splitSpeakerPrefix(line);
    assert.ok(split, line);
    assert.equal(split.head + split.rest, line);
  }
  assert.deepEqual(splitSpeakerPrefix('Ravi (angry): Get out.'), { head: 'Ravi (angry):', rest: ' Get out.', speaker: 'Ravi', mood: 'angry' });
  assert.equal(splitSpeakerPrefix('Just words, no name.'), null);
  assert.equal(splitSpeakerPrefix('10:30 sharp'), null, 'a time is not a speaker');
  assert.equal(splitSpeakerPrefix('https://example.com'), null);
});

test('a mood in words is what the line says, and "more" and "less" change it step by step', () => {
  assert.deepEqual(read('sad'), { mood: 'sad' });
  assert.deepEqual(read('very sad, slightly tired'), { mood: 'very sad, slightly tired' });
  assert.deepEqual(read('angrier'), { mood: 'angry' });
  assert.deepEqual(read('angrier', { mood: 'angry' }), { mood: 'very angry' });
  assert.deepEqual(read('angrier', { mood: 'very angry' }), { mood: 'very angry' }, 'there is no step above very');
  assert.deepEqual(read('more sad', { mood: 'sad' }), { mood: 'very sad' });
  assert.deepEqual(read('less angry', { mood: 'angry' }), { mood: 'slightly angry' });
  assert.equal(read('less angry', { mood: 'slightly angry' }), undefined, 'one step below slightly is gone');
  assert.deepEqual(read('softer'), { mood: 'slightly whispering' });
  assert.deepEqual(read('louder'), { mood: 'slightly shouting' });
  // Saying a mood by itself replaces what was there; a second one is added to it.
  assert.deepEqual(read('happy', { mood: 'sad' }), { mood: 'happy' });
  assert.deepEqual(read('worried and tired', { mood: 'angry' }), { mood: 'worried, tired' });
});

test('moods that cancel each other do not pile up', () => {
  assert.deepEqual(read('calmer', { mood: 'angry' }), { mood: 'calm' });
  assert.deepEqual(read('sadder', { mood: 'happy' }), { mood: 'sad' });
  assert.deepEqual(read('angry and calm'), { mood: 'calm' }, 'the one said last wins');
});

test('a speed is a change by a little, by a lot, by a percentage, or a number', () => {
  assert.deepEqual(read('faster'), { speed: 1.15 });
  assert.deepEqual(read('a bit faster'), { speed: 1.08 });
  assert.deepEqual(read('much faster'), { speed: 1.3 });
  assert.deepEqual(read('slower'), { speed: 0.87 });
  assert.deepEqual(read('a lot slower'), { speed: 0.77 });
  assert.deepEqual(read('faster', { speed: 1.2 }), { speed: 1.38 });
  assert.deepEqual(read('20% faster'), { speed: 1.2 });
  assert.deepEqual(read('25% slower'), { speed: 0.8 });
  assert.deepEqual(read('1.2x'), { speed: 1.2 });
  assert.deepEqual(read('x0.8'), { speed: 0.8 });
  assert.deepEqual(read('speed 1.3'), { speed: 1.3 });
  assert.deepEqual(read('speed 130'), { speed: 1.3 });
  assert.deepEqual(read('speed up'), { speed: 1.15 });
  assert.deepEqual(read('slow down'), { speed: 0.87 });
  assert.deepEqual(read('say it quickly'), { speed: 1.2 });
  assert.deepEqual(read('very slowly'), { speed: 0.7 });
  assert.deepEqual(read('faster', { speed: 3 }), { speed: 2 }, 'kept within 0.5 to 2');
  assert.deepEqual(read('10x'), { speed: 2 });
  assert.deepEqual(read('speed 1.005'), undefined, 'a speed of about 1 is no speed');
});

test('a mood and a speed in one note, and what they are on top of', () => {
  assert.deepEqual(read('sad and slow'), { mood: 'sad', speed: 0.85 });
  assert.deepEqual(read('angrier and faster', { mood: 'angry' }), { mood: 'very angry', speed: 1.15 });
  assert.deepEqual(read('angry but a bit quickly'), { mood: 'angry', speed: 1.08 });
  assert.deepEqual(read('faster', { mood: 'sad' }), { mood: 'sad', speed: 1.15 }, 'a speed change leaves the mood alone');
});

test('neutral clears everything, normal speed only the speed', () => {
  assert.equal(read('neutral', { mood: 'sad', speed: 1.3 }), undefined);
  assert.equal(read('plain', { mood: 'sad' }), undefined);
  assert.deepEqual(read('normal speed', { mood: 'sad', speed: 1.3 }), { mood: 'sad' });
  assert.equal(read('normal', { mood: 'sad', speed: 1.3 }), undefined);
  assert.equal(readDirection('neutral', { mood: 'sad' }).understood, true);
});

test('words that mean nothing are reported, and a note with nothing known is not understood', () => {
  const some = readDirection('make it sound like a tired old man');
  assert.deepEqual(some.delivery, { mood: 'tired' });
  assert.deepEqual(some.unknown, ['old', 'man']);
  assert.equal(some.understood, true);
  const none = readDirection('xyzzy plugh', { mood: 'sad' });
  assert.equal(none.understood, false);
  assert.deepEqual(none.delivery, { mood: 'sad' }, 'the line is left as it was');
  assert.deepEqual(none.unknown, ['xyzzy', 'plugh']);
  assert.equal(readDirection('').understood, false);
  assert.equal(readDirection('the line, please').understood, false, 'filler alone says nothing');
});

test('any note reads without throwing', () => {
  for (const note of [null, undefined, 5, {}, [], '   ', '%%%', '99999999999x', 'speed', 'speed up up down', 'more', 'less less', 'x', '1,5x', '１２３', 'ANGRIER!!', 'very', '\u0000‮']) {
    const result = readDirection(note as never, { mood: 'sad', speed: Number.NaN });
    assert.equal(typeof result.understood, 'boolean');
    if (result.delivery?.speed !== undefined) assert.ok(result.delivery.speed >= 0.5 && result.delivery.speed <= 2);
  }
});

test('the tags for a delivery, and a delivery in words', () => {
  assert.equal(directiveText({ mood: 'very angry', speed: 1.15 }), '[mood: very angry] [speed: 1.15]');
  assert.equal(directiveText({ speed: 0.9 }), '[speed: 0.9]');
  assert.equal(directiveText({ mood: 'sad' }), '[mood: sad]');
  assert.equal(directiveText({ speed: 1 }), '');
  assert.equal(directiveText(undefined), '');
  assert.equal(describeDeliveryOf({ mood: 'very angry', speed: 1.15 }), 'very angry, speed 1.15×');
  assert.equal(describeDeliveryOf(undefined), 'plain');
});

test('what a line says now is its tags and the mood after the speaker\'s name together', () => {
  assert.deepEqual(currentDelivery('Ravi (angry): [speed: 1.2] Hello'), { mood: 'angry', speed: 1.2 });
  assert.deepEqual(currentDelivery('[whispering] Hush now.'), { mood: 'whispering' });
  assert.equal(currentDelivery('Plain line.'), undefined);
  assert.deepEqual(currentDelivery('[mood: sad] Hi. [speed: 0.9]'), { mood: 'sad', speed: 0.9 });
});

test('a line is rewritten with its new delivery and nothing else changed', () => {
  const direct = (line: string, note: string) => directLine(line, note).line;
  assert.equal(direct('Hello there.', 'sad'), '[mood: sad] Hello there.');
  assert.equal(direct('[mood: angry] Get out.', 'angrier and faster'), '[mood: very angry] [speed: 1.15] Get out.');
  assert.equal(direct('[whispering] Hush.', 'angry'), '[mood: angry] Hush.', 'a bare mood tag is replaced too');
  assert.equal(direct('Wait. [pause 1s] [mood: sad] Go.', 'happy'), '[mood: happy] Wait. [pause 1s] Go.', 'pauses and words are kept');
  assert.equal(direct('[mood: sad] Hi. [speed: 0.9]', 'neutral'), 'Hi.');
  // Speaker lines keep their name in the form it was written.
  assert.equal(direct('Ravi: Get out.', 'sad'), 'Ravi: [mood: sad] Get out.');
  assert.equal(direct('- **Ravi:** Get out.', 'sad'), '- **Ravi:** [mood: sad] Get out.');
  assert.equal(direct('[Ravi]: Get out.', 'sad'), '[Ravi]: [mood: sad] Get out.');
  // A mood after the name stays there, with the new words; a speed goes into a tag.
  assert.equal(direct('Ravi (angry): Get out.', 'angrier'), 'Ravi (very angry): Get out.');
  assert.equal(direct('Ravi (angry): Get out.', 'angrier and faster'), 'Ravi (very angry): [speed: 1.15] Get out.');
  assert.equal(direct('Ravi (angry): Get out.', 'neutral'), 'Ravi: Get out.');
  assert.equal(direct('[Ravi] (angry): Get out.', 'sad'), '[Ravi] (sad): Get out.');
  assert.equal(direct('Ravi (angry): Get out.', 'neutral'), 'Ravi: Get out.');
});

test('a line that is left alone says why', () => {
  const pause = directLine('[pause 1s]', 'sad');
  assert.equal(pause.changed, false);
  assert.equal(pause.line, '[pause 1s]');
  assert.equal(pause.skipped, 'no words to direct');
  assert.equal(directLine('Ravi:', 'sad').skipped, 'no words to direct');
  assert.equal(directLine('', 'sad').changed, false);
  const same = directLine('[mood: sad] Hi.', 'sad');
  assert.equal(same.changed, false, 'the same delivery is not a change');
  assert.equal(same.line, '[mood: sad] Hi.');
  const lost = directLine('Hi there.', 'xyzzy');
  assert.deepEqual([lost.changed, lost.understood, lost.line, lost.unknown], [false, false, 'Hi there.', ['xyzzy']]);
});

test('a delivery from a text provider is used as it is, and a plain answer makes the line plain', () => {
  assert.equal(directLine('Hi.', '', { mood: 'very sad', speed: 0.9 }).line, '[mood: very sad] [speed: 0.9] Hi.');
  assert.equal(directLine('[mood: sad] Hi.', '', undefined).understood, false, 'no note and no answer: nothing to do');
  assert.equal(rewriteDelivery('[mood: sad] Hi.', undefined), 'Hi.');
});

test('the question to the text provider holds the note and the current delivery, never the line', () => {
  const prompt = directionPrompt('like a worried mother', { mood: 'sad', speed: 0.9 });
  assert.match(prompt, /Direction: like a worried mother/);
  assert.match(prompt, /mood sad; speed 0.9/);
  assert.match(prompt, /worried/);
  assert.match(directionPrompt('x', undefined), /mood none; speed none/);
  assert.ok(directionPrompt('a'.repeat(1000), undefined).length < 1500, 'a long note is cut');
});

test('an answer from a text provider is kept to the moods and the speeds the editor knows', () => {
  assert.deepEqual(parseDirectionAnswer('mood: very angry; speed: 1.15'), { mood: 'very angry', speed: 1.15 });
  assert.deepEqual(parseDirectionAnswer('Mood: sad, tired\nSpeed: none'), { mood: 'sad, tired' });
  assert.equal(parseDirectionAnswer('mood: none; speed: none'), undefined, 'neutral');
  assert.equal(parseDirectionAnswer('mood: none; speed: 1'), undefined);
  assert.deepEqual(parseDirectionAnswer('{"mood":"sad","speed":0.9}'), { mood: 'sad', speed: 0.9 });
  assert.deepEqual(parseDirectionAnswer('```json\n{"mood": "whispering", "speed": "0.8"}\n```'), { mood: 'whispering', speed: 0.8 });
  assert.deepEqual(parseDirectionAnswer('mood: mysterious; speed: 3'), { speed: 2 }, 'a word that is no mood is dropped, a speed is kept in range');
  assert.deepEqual(parseDirectionAnswer('mood: sad, mysterious; speed: none'), { mood: 'sad' });
  assert.equal(parseDirectionAnswer('I am sorry, I cannot help with that.'), null);
  assert.equal(parseDirectionAnswer(''), null);
  assert.equal(parseDirectionAnswer(null as never), null);
});

test('the lines a selection touches: the cursor\'s line, the selected lines, and not the line a selection only reaches the start of', async () => {
  const { linesAt } = await import('./voiceDirect.ts');
  const text = 'one\ntwo\r\nthree\n\nfive';
  assert.deepEqual(linesAt(text, 0, 0), [0]);
  assert.deepEqual(linesAt(text, 5, 5), [1], 'a cursor inside the second line');
  assert.deepEqual(linesAt(text, 2, 10), [0, 1, 2]);
  assert.deepEqual(linesAt(text, 2, 9), [0, 1], 'ending right at the start of line three does not touch it');
  assert.deepEqual(linesAt(text, 0, 4), [0], 'ending at the start of line two does not touch it');
  assert.deepEqual(linesAt(text, 4, 4), [1], 'a cursor at the start of a line is in it');
  assert.deepEqual(linesAt(text, text.length, text.length), [4]);
  assert.deepEqual(linesAt(text, 0, 9999), [0, 1, 2, 3, 4]);
  assert.deepEqual(linesAt('', 0, 0), [0]);
  for (const odd of [[NaN, NaN], [-5, 3], [9, 2], [Infinity, Infinity]]) assert.ok(linesAt(text, odd[0], odd[1]).length >= 1);
});

test('directing lines of a text keeps every other line and every line break as they were', async () => {
  const { directLines } = await import('./voiceDirect.ts');
  const text = 'Ravi: Get out.\r\n\r\n[pause 1s]\nMeera (calm): Please.\n';
  const result = directLines(text, [0, 1, 2, 3], 'sadder and slower');
  assert.equal(result.text, 'Ravi: [mood: sad] [speed: 0.87] Get out.\r\n\r\n[pause 1s]\nMeera (calm, sad): [speed: 0.87] Please.\n', '"sadder" is added to a calm line: nothing opposes calm and sad');
  assert.deepEqual(result.lines.map((entry) => [entry.number, entry.changed, entry.skipped ?? '']), [[1, true, ''], [2, false, 'no words to direct'], [3, false, 'no words to direct'], [4, true, '']]);
  assert.equal(result.understood, true);
  assert.equal(result.changed, true);
  // Only the lines asked for are looked at.
  const one = directLines(text, [3], 'faster');
  assert.equal(one.lines.length, 1);
  assert.equal(one.text, 'Ravi: Get out.\r\n\r\n[pause 1s]\nMeera (calm): [speed: 1.15] Please.\n');
  // A note nobody understood changes nothing and says so.
  const lost = directLines(text, [0, 3], 'xyzzy');
  assert.equal(lost.text, text);
  assert.equal(lost.understood, false);
  assert.deepEqual(lost.unknown, ['xyzzy']);
  // A delivery from a text provider is put on every line asked for.
  const answered = directLines('Hi.\nBye.', [0, 1], 'like a mother', { mood: 'tender' });
  assert.equal(answered.text, '[mood: tender] Hi.\n[mood: tender] Bye.');
});

test('a line whose delivery does not change is given back exactly as written, and a speed the note does not touch is kept', () => {
  const same = directLine('Hi. [mood: sad]', 'sad');
  assert.equal(same.changed, false);
  assert.equal(same.line, 'Hi. [mood: sad]', 'not rewritten into another form');
  assert.deepEqual(readDirection('sad', { speed: 3.7 }).delivery, { mood: 'sad', speed: 3.7 }, 'a speed written in the line stays whatever the note says about the mood');
  assert.deepEqual(readDirection('sad', { speed: 100 }).delivery, { mood: 'sad', speed: 4 }, 'a speed beyond what a line can have is brought back to 4');
});

test('a mood list too long to stand after a speaker\'s name goes into a tag and the name keeps its place', () => {
  const long = directLine('Ravi (angry): Hi.', 'very sad and very tired and worried');
  assert.equal(long.line, 'Ravi: [mood: very sad, very tired, worried] Hi.');
  assert.deepEqual(currentDelivery(long.line), { mood: 'very sad, very tired, worried' }, 'and the new line reads back as what it was asked to say');
  const short = directLine('Ravi (angry): Hi.', 'very sad and tired');
  assert.equal(short.line, 'Ravi (very sad, tired): Hi.');
});

test('a line that would read as a speaker line once its old tags are gone is left alone and says why', () => {
  const trap = directLine('[mood: sad] Name (very sad): hello there', 'neutral');
  assert.equal(trap.changed, false);
  assert.equal(trap.line, '[mood: sad] Name (very sad): hello there');
  assert.match(String(trap.skipped), /speaker line/);
  // The same words as a real speaker line are fine.
  assert.equal(directLine('Name (very sad): hello there', 'neutral').line, 'Name: hello there');
});

test('a note in Hindi reads like its English words', () => {
  assert.deepEqual(read('बहुत उदास'), { mood: 'very sad' });
  assert.deepEqual(read('ज़्यादा गुस्से में'), { mood: 'angry' });
  assert.deepEqual(read('ज़्यादा गुस्से में', { mood: 'angry' }), { mood: 'very angry' });
  assert.deepEqual(read('कम गुस्से में', { mood: 'angry' }), { mood: 'slightly angry' });
  assert.deepEqual(read('थोड़ा धीरे'), { speed: 0.93 });
  assert.deepEqual(read('तेज़'), { speed: 1.2 });
  assert.deepEqual(read('शांत और धीमे'), { mood: 'calm', speed: 0.85 });
  assert.deepEqual(read('फुसफुसाकर'), { mood: 'whispering' });
  assert.deepEqual(read('खुश'), { mood: 'happy' });
  assert.equal(read('सामान्य', { mood: 'sad', speed: 1.3 }), undefined);
  assert.deepEqual(read('बहुत थका हुआ'), { mood: 'very tired' });
});

test('a note in Gujarati reads like its English words', () => {
  assert.deepEqual(read('ખૂબ ગુસ્સામાં'), { mood: 'very angry' });
  assert.deepEqual(read('ધીમેથી'), { speed: 0.85 });
  assert.deepEqual(read('થોડું ઝડપથી'), { speed: 1.08 });
  assert.deepEqual(read('વધુ ઉદાસ', { mood: 'sad' }), { mood: 'very sad' });
  assert.deepEqual(read('શાંત'), { mood: 'calm' });
  assert.deepEqual(read('ચિંતિત અને થાકેલું'), { mood: 'worried, tired' });
  assert.equal(read('સામાન્ય', { mood: 'sad' }), undefined);
});

test('Hindi is read the same typed with or without the dot under a letter, and words that are not known are reported', () => {
  assert.deepEqual(read('ज़्यादा ग़ुस्सा'), read('ज्यादा गुस्सा'));
  assert.deepEqual(read('तेज़'), read('तेज'));
  const lost = readDirection('मुझे पता नहीं');
  assert.equal(lost.understood, false);
  assert.deepEqual(lost.unknown, ['मुझे', 'पता', 'नहीं']);
  const some = readDirection('बहुत उदास और बूढ़ा');
  assert.deepEqual(some.delivery, { mood: 'very sad' });
  assert.deepEqual(some.unknown, ['बूढ़ा']);
});

test('a line is directed with a note in Hindi like with the English one', () => {
  assert.equal(directLine('Ravi: Get out.', 'बहुत गुस्से में').line, 'Ravi: [mood: very angry] Get out.');
  assert.equal(directLine('Meera (angry): Please.', 'शांत').line, 'Meera (calm): Please.');
});

test('every line of a speaker: their own lines and the unnamed lines that go on after them', async () => {
  const { linesOfSpeaker, speakerAt, directLines } = await import('./voiceDirect.ts');
  const text = ['Ravi: Hello.', 'there again', '', 'Meera: Hi.', '// a note', 'Ravi: Bye.'].join('\n');
  assert.deepEqual(linesOfSpeaker(text, 'Ravi'), [0, 1, 5]);
  assert.deepEqual(linesOfSpeaker(text, 'Meera'), [3]);
  assert.deepEqual(linesOfSpeaker(text, 'Nobody'), []);
  assert.deepEqual(speakerAt(text, 1), { speaker: 'Ravi', indexes: [0, 1, 5] });
  assert.deepEqual(speakerAt(text, 3), { speaker: 'Meera', indexes: [3] });
  assert.deepEqual(speakerAt(text, 2), { speaker: null, indexes: [] }, 'a blank line is nobody\'s');
  assert.deepEqual(speakerAt(text, 4), { speaker: null, indexes: [] }, 'a comment is nobody\'s');
  assert.deepEqual(speakerAt('Just words.\nMore.', 0), { speaker: null, indexes: [] });
  assert.deepEqual(speakerAt('', 0), { speaker: null, indexes: [] });
  const result = directLines(text, linesOfSpeaker(text, 'Ravi'), 'sadder');
  assert.equal(result.text, ['Ravi: [mood: sad] Hello.', '[mood: sad] there again', '', 'Meera: Hi.', '// a note', 'Ravi: [mood: sad] Bye.'].join('\n'));
  assert.deepEqual(result.lines.map((entry) => entry.number), [1, 2, 6]);
});

test('Hindi typed in Latin letters is read too', () => {
  assert.deepEqual(read('bahut udaas'), { mood: 'very sad' });
  assert.deepEqual(read('Bahut Udas'), { mood: 'very sad' }, 'capitals do not matter');
  assert.deepEqual(read('zyada gussa'), { mood: 'angry' });
  assert.deepEqual(read('zyada gussa', { mood: 'angry' }), { mood: 'very angry' });
  assert.deepEqual(read('kam gussa', { mood: 'angry' }), { mood: 'slightly angry' });
  assert.deepEqual(read('thoda dheere'), { speed: 0.93 });
  assert.deepEqual(read('tez'), { speed: 1.2 });
  assert.deepEqual(readDirection('shant aur khush').delivery, { mood: 'calm, happy' });
  assert.deepEqual(readDirection('shant aur khush').unknown, [], '"aur" (and) is a little word of the language and is not reported');
});
