import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeScriptTools, directiveSpans, parseDirectives, parseScriptText, planScript, remapToShown, shownText, shownTimings, splitForSpeech, splitSentences,
  type SpeechPiece,
} from './voiceScript.ts';

const kinds = (line: ReturnType<typeof parseDirectives>) => line.pieces.map((piece) => (piece.kind === 'pause' ? `pause ${piece.seconds}` : `say ${piece.spoken}`));

test('text without directives is spoken exactly as written', () => {
  const line = parseDirectives('  Hello   world. It is 10:30 [1] and [a+b] and [].  ');
  assert.equal(line.plain, true);
  assert.equal(line.spoken, 'Hello   world. It is 10:30 [1] and [a+b] and [].');
  assert.equal(line.shown, line.spoken);
  assert.deepEqual(line.notes, []);
  assert.equal(line.pieces.length, 1);
});

test('pauses: units, defaults, names and limits', () => {
  const seconds = (text: string) => {
    const line = parseDirectives(`a ${text} b`);
    const pause = line.pieces.find((piece) => piece.kind === 'pause');
    return pause && pause.kind === 'pause' ? pause.seconds : null;
  };
  assert.equal(seconds('[pause 500ms]'), 0.5);
  assert.equal(seconds('[pause 1.5s]'), 1.5);
  assert.equal(seconds('[pause 1,5s]'), 1.5);
  assert.equal(seconds('[pause 2]'), 2);
  assert.equal(seconds('[pause: 1 s]'), 1);
  assert.equal(seconds('[Pause 250 ms]'), 0.25);
  assert.equal(seconds('[pause 500]'), 0.5, 'a bare number over 10 is milliseconds');
  assert.equal(seconds('[pause 12]'), 0.012);
  assert.equal(seconds('[pause]'), 0.6);
  assert.equal(seconds('[beat]'), 0.4);
  assert.equal(seconds('[short pause]'), 0.3);
  assert.equal(seconds('[Long-Pause]'), 1.2);
  assert.equal(seconds('[pause 0]'), null);
});

test('a pause longer than 10 seconds is shortened and the page says so', () => {
  const line = parseDirectives('a [pause 30s] b', 4);
  assert.deepEqual(kinds(line), ['say a', 'pause 10', 'say b']);
  assert.equal(line.notes.length, 1);
  assert.equal(line.notes[0].code, 'long-pause');
  assert.equal(line.notes[0].line, 4);
  assert.match(line.notes[0].message, /at most 10 seconds/);
});

test('a pause of no length is ignored with a note, and pauses next to each other add up', () => {
  const none = parseDirectives('a [pause 0] b');
  assert.deepEqual(kinds(none), ['say a b']);
  assert.equal(none.notes[0].code, 'zero-pause');
  const two = parseDirectives('a [pause 1s][pause 2s] b');
  assert.deepEqual(kinds(two), ['say a', 'pause 3', 'say b']);
  assert.equal(two.pauses, 2);
  assert.equal(two.pauseSeconds, 3);
});

test('pauses at the start, the end, or alone', () => {
  assert.deepEqual(kinds(parseDirectives('[pause 1s] Hello')), ['pause 1', 'say Hello']);
  assert.deepEqual(kinds(parseDirectives('Hello [pause 1s]')), ['say Hello', 'pause 1']);
  const alone = parseDirectives('[pause 2s]');
  assert.deepEqual(kinds(alone), ['pause 2']);
  assert.equal(alone.shown, '');
  assert.equal(alone.spoken, '');
});

test('the shown text has no directives and no double spaces', () => {
  const line = parseDirectives('Hello [pause 1s] world [beat] again');
  assert.equal(line.shown, 'Hello world again');
  assert.equal(shownText('Hello [pause 1s] world'), 'Hello world');
});

test('an unknown tag is not spoken, not shown, and flagged; text that is not tag-shaped is read', () => {
  const line = parseDirectives('Hello [Applause] world', 2);
  assert.deepEqual(kinds(line), ['say Hello world']);
  assert.equal(line.shown, 'Hello world');
  assert.equal(line.notes.length, 1);
  assert.equal(line.notes[0].code, 'unknown-tag');
  assert.equal(line.notes[0].level, 'warn');
  assert.equal(parseDirectives('[voice: Swara] Hi').notes[0].code, 'unknown-tag');
  assert.deepEqual(kinds(parseDirectives('[voice: Swara] Hi')), ['say Hi']);
  const literal = parseDirectives('See [1] and [2024].');
  assert.equal(literal.spoken, 'See [1] and [2024].');
  assert.equal(literal.plain, true);
});

test('[[shown|spoken]]: captions show one thing and the voice says another', () => {
  const line = parseDirectives('Use [[NPX|N P X]] now.');
  assert.equal(line.shown, 'Use NPX now.');
  assert.equal(line.spoken, 'Use N P X now.');
  assert.equal(line.substitutions, 1);
  assert.equal(line.pieces.length, 1);
  const piece = line.pieces[0] as SpeechPiece;
  assert.deepEqual(piece.segments.map((segment) => [segment.shown, segment.spoken, segment.sub]), [['Use ', 'Use ', false], ['NPX', 'N P X', true], [' now.', ' now.', false]]);
});

test('[[shown|]] is shown but not spoken and [[|spoken]] is spoken but not shown', () => {
  const quiet = parseDirectives('Ha [[(laughs)|]] ok');
  assert.equal(quiet.shown, 'Ha (laughs) ok');
  assert.equal(quiet.spoken, 'Ha ok');
  const hidden = parseDirectives('Call [[|nine one one]] now');
  assert.equal(hidden.shown, 'Call now');
  assert.equal(hidden.spoken, 'Call nine one one now');
});

test('[[word]] without a bar is plain text with a note; an unclosed [[ stays text', () => {
  const plain = parseDirectives('a [[word]] b');
  assert.equal(plain.spoken, 'a word b');
  assert.equal(plain.notes[0].code, 'no-bar');
  const open = parseDirectives('a [[b and [pause 1s] c');
  assert.deepEqual(kinds(open), ['say a [[b and', 'pause 1', 'say c']);
});

test('a whole script: line numbers, totals and whether anything is used', () => {
  const script = parseScriptText('Hello [pause 1s]\n\n[Applause] world [[NPX|N P X]]\nplain');
  assert.equal(script.lines.length, 4);
  assert.equal(script.pauses, 1);
  assert.equal(script.pauseSeconds, 1);
  assert.equal(script.substitutions, 1);
  assert.equal(script.notes.length, 1);
  assert.equal(script.notes[0].line, 3);
  assert.equal(script.used, true);
  assert.equal(script.shown, 'Hello\n\nworld NPX\nplain');
  assert.equal(parseScriptText('Just text.\nMore text.').used, false);
  assert.equal(describeScriptTools(script), '1 pause (1 s) · 1 shown/spoken pair · 1 unknown tag');
  assert.equal(describeScriptTools(parseScriptText('x')), '');
});

test('sentences: English abbreviations, initials, decimals and acronyms do not end a sentence', () => {
  assert.deepEqual(splitSentences('Dr. Rao met Mr. Shah. He left.'), ['Dr. Rao met Mr. Shah.', 'He left.']);
  assert.deepEqual(splitSentences('It cost 3.5 dollars. Fine.'), ['It cost 3.5 dollars.', 'Fine.']);
  assert.deepEqual(splitSentences('J. K. Rowling wrote it. Yes.'), ['J. K. Rowling wrote it.', 'Yes.']);
  assert.deepEqual(splitSentences('He lives in the U.S. now. OK.'), ['He lives in the U.S. now.', 'OK.']);
  assert.deepEqual(splitSentences('1. First item. Second.'), ['1. First item.', 'Second.']);
  assert.deepEqual(splitSentences('He said "Stop." Then left.'), ['He said "Stop."', 'Then left.']);
});

test('sentences: ellipsis, brackets and question marks', () => {
  assert.deepEqual(splitSentences('Well... maybe so. Really?'), ['Well... maybe so.', 'Really?']);
  assert.deepEqual(splitSentences('Wait... Then he left.'), ['Wait...', 'Then he left.']);
  assert.deepEqual(splitSentences('See [Fig. 2. Left] now. Done.'), ['See [Fig. 2. Left] now.', 'Done.']);
  assert.deepEqual(splitSentences('Really?! Yes. No'), ['Really?!', 'Yes.', 'No']);
});

test('sentences: the Devanagari danda and double danda, Arabic and Chinese enders', () => {
  assert.deepEqual(splitSentences('यह पहला वाक्य है। यह दूसरा है। अंत॥ फिर'), ['यह पहला वाक्य है।', 'यह दूसरा है।', 'अंत॥', 'फिर']);
  assert.deepEqual(splitSentences('هل أنت بخير؟ نعم۔ شكرا'), ['هل أنت بخير؟', 'نعم۔', 'شكرا']);
  assert.deepEqual(splitSentences('你好。今天天气很好！我们走吧？'), ['你好。', '今天天气很好！', '我们走吧？']);
});

test('text that fits is one piece, unchanged; 0 means no limit', () => {
  assert.deepEqual(splitForSpeech('Short text.', 100), [{ text: 'Short text.', gapAfter: 0 }]);
  assert.deepEqual(splitForSpeech('Short text. More.', 0), [{ text: 'Short text. More.', gapAfter: 0 }]);
  assert.deepEqual(splitForSpeech('   ', 100), []);
});

test('long text is cut at sentence ends, each piece within the limit, with a sentence gap between', () => {
  const sentences = ['The first sentence is right here.', 'The second sentence follows it closely.', 'A third one arrives after that.', 'The fourth one closes the paragraph.'];
  const pieces = splitForSpeech(sentences.join(' '), 70);
  assert.ok(pieces.length >= 2);
  for (const piece of pieces) { assert.ok(piece.text.length <= 70, piece.text); assert.ok(piece.text.endsWith('.')); }
  assert.equal(pieces.map((piece) => piece.text).join(' '), sentences.join(' '));
  assert.deepEqual(pieces.slice(0, -1).map((piece) => piece.gapAfter), pieces.slice(0, -1).map(() => 0.25));
  assert.equal(pieces[pieces.length - 1].gapAfter, 0);
});

test('Hindi text is cut after the danda', () => {
  const sentence = 'यह एक बहुत लंबा वाक्य है जो काफी देर तक चलता है।';
  const pieces = splitForSpeech(Array.from({ length: 5 }, () => sentence).join(' '), 80);
  assert.ok(pieces.length >= 3);
  for (const piece of pieces) { assert.ok(piece.text.length <= 80); assert.ok(piece.text.endsWith('।')); }
});

test('a sentence longer than the limit is cut after a comma, then at a space', () => {
  const clause = 'alpha beta gamma delta';
  const text = `${Array.from({ length: 12 }, () => clause).join(', ')}.`;
  const pieces = splitForSpeech(text, 100);
  for (const piece of pieces) assert.ok(piece.text.length <= 100, piece.text);
  assert.ok(pieces[0].text.endsWith(','));
  assert.equal(pieces[0].gapAfter, 0.12);
  assert.equal(pieces.map((piece) => piece.text).join(' ').replace(/\s+/g, ' '), text);
  const noCommas = splitForSpeech(Array.from({ length: 40 }, () => 'word').join(' '), 100);
  for (const piece of noCommas) assert.ok(piece.text.length <= 100);
  assert.equal(noCommas[0].gapAfter, 0.05);
  assert.equal(noCommas.map((piece) => piece.text).join(' '), Array.from({ length: 40 }, () => 'word').join(' '));
});

test('text with no break at all is cut between letters, never before a vowel sign or joiner', () => {
  const plain = splitForSpeech('x'.repeat(250), 100);
  assert.deepEqual(plain.map((piece) => piece.text.length), [100, 100, 50]);
  assert.deepEqual(plain.map((piece) => piece.gapAfter), [0, 0, 0]);
  const word = 'क्ष‍त्रिय‌विद्या';
  const long = Array.from({ length: 40 }, () => word).join('');
  const pieces = splitForSpeech(long, 60);
  assert.ok(pieces.length > 1);
  assert.equal(pieces.map((piece) => piece.text).join(''), long);
  for (const piece of pieces.slice(1)) assert.ok(!/^[\p{M}‌‍]/u.test(piece.text), `starts with a mark: ${piece.text}`);
});

test('joiners inside a word survive the cut', () => {
  const sentence = 'नमस्‍ते दोस्तों, यह एक परीक्षा है। ';
  const text = sentence.repeat(6).trim();
  const pieces = splitForSpeech(text, 80);
  assert.ok(pieces.every((piece) => !piece.text.includes('नमस्') || piece.text.includes('‍')));
  assert.equal(pieces.map((piece) => piece.text).join(' ').replace(/\s+/g, ' '), text.replace(/\s+/g, ' '));
});

test('the plan: speech pieces, explicit pauses, and the gaps added between cut pieces', () => {
  const simple = planScript('Hello [pause 1s] world.');
  assert.deepEqual(simple.parts, [
    { kind: 'speech', text: 'Hello', piece: 0 },
    { kind: 'pause', seconds: 1, implicit: false },
    { kind: 'speech', text: 'world.', piece: 2 },
  ]);
  assert.equal(simple.speechParts, 2);
  assert.equal(simple.chunked, false);
  const only = planScript('[pause 2s]');
  assert.equal(only.speechParts, 0);
  assert.deepEqual(only.parts, [{ kind: 'pause', seconds: 2, implicit: false }]);
  const sentences = ['The first sentence is right here.', 'The second sentence follows it closely.', 'A third one arrives after that.'].join(' ');
  const cut = planScript(sentences, { maxChars: 70 });
  assert.equal(cut.chunked, true);
  assert.equal(cut.pauseSeconds, 0, 'gaps between cut pieces are not [pause] time');
  assert.ok(cut.parts.some((part) => part.kind === 'pause' && part.implicit && part.seconds === 0.25));
  assert.equal(planScript('Fits.', { maxChars: 70 }).parts.length, 1);
});

const timed = (words: string[], step = 0.2) => words.map((text, index) => ({ text, start: Math.round(index * step * 1000) / 1000, end: Math.round((index + 1) * step * 1000) / 1000 }));

test('captions: a shown word takes the time of the spoken words that replace it', () => {
  const piece = parseDirectives('Use [[NPX|N P X]] now').pieces[0] as SpeechPiece;
  const out = remapToShown(piece, timed(['Use', 'N', 'P', 'X', 'now']));
  assert.deepEqual(out.map(({ text, start, end }) => [text, start, end]), [['Use', 0, 0.2], ['NPX', 0.2, 0.8], ['now', 0.8, 1]]);
});

test('captions: two shown words share the time of what replaces them', () => {
  const piece = parseDirectives('[[Dr. Rao|Doctor Rao]] spoke').pieces[0] as SpeechPiece;
  const out = remapToShown(piece, timed(['Doctor', 'Rao', 'spoke']));
  assert.deepEqual(out.map((word) => word.text), ['Dr.', 'Rao', 'spoke']);
  assert.equal(out[0].start, 0);
  assert.equal(out[1].end, 0.4);
  assert.ok(out[0].end > 0 && out[0].end <= out[1].start + 1e-9);
});

test('captions: text shown but not spoken has no length; punctuation after a pair stays with it', () => {
  const quiet = parseDirectives('Ha [[(laughs)|]] ok').pieces[0] as SpeechPiece;
  const out = remapToShown(quiet, timed(['Ha', 'ok'], 0.3));
  assert.deepEqual(out.map(({ text, start, end }) => [text, start, end]), [['Ha', 0, 0.3], ['(laughs)', 0.3, 0.3], ['ok', 0.3, 0.6]]);
  const dot = parseDirectives('Say [[NPX|N P X]].').pieces[0] as SpeechPiece;
  const withDot = remapToShown(dot, timed(['Say', 'N', 'P', 'X']));
  assert.deepEqual(withDot.map((word) => word.text), ['Say', 'NPX.']);
});

test('captions: a piece without a pair keeps its words as they are', () => {
  const piece = parseDirectives('Plain words here [pause 1s] then more').pieces[0] as SpeechPiece;
  const words = timed(['Plain', 'words', 'here']);
  assert.equal(remapToShown(piece, words), words);
});

test('a transcription of a whole clip is mapped to the shown words when the line has one piece of speech', () => {
  const words = timed(['Use', 'N', 'P', 'X', 'now']);
  const out = shownTimings('[pause 1s] Use [[NPX|N P X]] now', words);
  assert.deepEqual(out.map((word) => word.text), ['Use', 'NPX', 'now']);
  const two = shownTimings('Use [[NPX|N P X]] now [pause 1s] and again', words);
  assert.equal(two, words, 'with two pieces of speech the words are left to the caption alignment');
  assert.equal(shownTimings('No pair here', words), words);
});

test('[interrupt] marks the line and is never spoken or shown', () => {
  const line = parseDirectives('[interrupt] Wait, stop!');
  assert.equal(line.interrupts, true);
  assert.equal(line.spoken, 'Wait, stop!');
  assert.equal(line.shown, 'Wait, stop!');
  assert.deepEqual(line.notes, []);
  assert.equal(line.plain, false);
  assert.equal(parseDirectives('Wait, stop [Interrupting] now').interrupts, true);
  assert.equal(parseDirectives('Wait, stop!').interrupts, false);
  assert.equal(parseScriptText('a\n[interrupt] b\n[interrupt] c').interrupts, 2);
  assert.equal(describeScriptTools(parseScriptText('a\n[interrupt] b')), '1 interruption');
});

test('a line that starts or ends with a pause says so, for the gaps on the Timeline', () => {
  assert.deepEqual([parseDirectives('[pause 1s] Hi').leadingPause, parseDirectives('[pause 1s] Hi').trailingPause], [true, false]);
  assert.deepEqual([parseDirectives('Hi [pause 1s]').leadingPause, parseDirectives('Hi [pause 1s]').trailingPause], [false, true]);
  assert.deepEqual([parseDirectives('Hi [pause 1s] there').leadingPause, parseDirectives('Hi [pause 1s] there').trailingPause], [false, false]);
  assert.deepEqual([parseDirectives('Plain').leadingPause, parseDirectives('Plain').trailingPause], [false, false]);
  const only = parseDirectives('[pause 2s]');
  assert.deepEqual([only.leadingPause, only.trailingPause], [true, true]);
});

test('directive spans find every tag with its place, and leave text like [1] alone', async () => {
  const { directiveSpans } = await import('./voiceScript.ts');
  const text = 'Hi [pause 1s] see [1] and [[NPX|N P X]] [Applause] [interrupt]';
  const spans = directiveSpans(text);
  assert.deepEqual(spans.map((span) => [span.text, span.kind]), [['[pause 1s]', 'pause'], ['[[NPX|N P X]]', 'pair'], ['[Applause]', 'unknown'], ['[interrupt]', 'interrupt']]);
  for (const span of spans) assert.equal(text.slice(span.start, span.end), span.text);
  assert.deepEqual(directiveSpans('No tags here, only [1] and [a+b] and an open [bracket'), []);
});

test('mood and speed tags set how the line is said; they are neither spoken nor shown', () => {
  const mood = parseDirectives('[mood: worried] Where is he?');
  assert.deepEqual([mood.shown, mood.spoken, mood.plain, mood.notes], ['Where is he?', 'Where is he?', false, []]);
  assert.deepEqual(mood.delivery, { mood: 'worried' });
  assert.deepEqual(parseDirectives('[whispering] Be quiet.').delivery, { mood: 'whispering' });
  assert.deepEqual(parseDirectives('[very angry] Get out.').delivery, { mood: 'very angry' });
  assert.deepEqual(parseDirectives('Come in [emotion: sad, tired] please.').delivery, { mood: 'sad, tired' });
  assert.equal(parseDirectives('Come in [emotion: sad, tired] please.').shown, 'Come in please.');
  assert.deepEqual(parseDirectives('[speed: 1.2] Quickly now.').delivery, { speed: 1.2 });
  assert.deepEqual(parseDirectives('[speed 0,8] Slowly now.').delivery, { speed: 0.8 });
  assert.deepEqual(parseDirectives('[speed: 9] Too fast.').delivery, { speed: 4 }, 'at most 4');
  assert.deepEqual(parseDirectives('[mood: sad] [speed: 0.9] [tired] Go on.').delivery, { mood: 'sad, tired', speed: 0.9 });
  assert.equal(parseDirectives('Just words.').delivery, undefined);
  assert.equal(parseDirectives('[pause 1s] Just words.').delivery, undefined);
});

test('a mood the editor does not know is flagged; other unknown tags still are', () => {
  const unknownMood = parseDirectives('[mood: mysterious] Hello.', 3);
  assert.deepEqual(unknownMood.notes.map((entry) => [entry.code, entry.level, entry.line]), [['unknown-mood', 'warn', 3]]);
  assert.match(unknownMood.notes[0].message, /"mysterious" is not a mood the editor knows/);
  assert.equal(unknownMood.spoken, 'Hello.');
  const partly = parseDirectives('[mood: angry, mysterious] Hello.');
  assert.equal(partly.notes.length, 1);
  assert.deepEqual(partly.delivery, { mood: 'angry, mysterious' });
  assert.equal(parseDirectives('[mysterious] Hello.').notes[0].code, 'unknown-tag', 'a bare word that is no mood is an unknown tag as before');
  assert.equal(parseDirectives('[voice: Swara] Hi').notes[0].code, 'unknown-tag');
  assert.match(parseDirectives('[nothing] Hi').notes[0].message, /\[mood: worried\], \[whispering\], \[speed: 1\.2\]/);
  assert.equal(parseDirectives('[speed: 0] Hi').notes[0].code, 'unknown-tag');
});

test('a script counts its mood lines, and translation finds the tags as directives', () => {
  const script = parseScriptText('[sad] One.\nTwo.\n[speed: 1.1] Three.');
  assert.equal(script.deliveries, 2);
  assert.equal(describeScriptTools(script), '2 lines with a mood or speed');
  assert.equal(describeScriptTools(parseScriptText('[sad] One.')), '1 line with a mood or speed');
  assert.deepEqual(directiveSpans('[sad] One [speed: 1.2] two.').map((span) => [span.text, span.kind]), [['[sad]', 'delivery'], ['[speed: 1.2]', 'delivery']]);
});

test('a very long text is cut in a moment: nothing is copied or searched again for every full stop', () => {
  const started = Date.now();
  const sentence = 'The old lighthouse keeper looked at the sea, and the sea looked back at him without a word. ';
  const long = sentence.repeat(1700);
  assert.equal(splitSentences(long).length, 1700);
  const dots = 'Well... and then I think so. Dr. Rao said 3.5 percent. Is it? Yes! '.repeat(2500);
  assert.equal(splitSentences(dots).length, 2500 * 4, 'an ellipsis before a lower-case word, an abbreviation and a decimal point do not end a sentence');
  const planned = planScript(long, { maxChars: 800 });
  assert.ok(planned.parts.length > 100);
  assert.ok(Date.now() - started < 4000, 'it took ' + (Date.now() - started) + ' ms');
});

test('the word before a full stop is read from a short stretch of text: initials, abbreviations, list numbers and long words behave as before', () => {
  assert.deepEqual(splitSentences('1. First point. Dr. Rao agreed. J. K. Rowling wrote it. See U.S. law. Done.'), [
    '1. First point.', 'Dr. Rao agreed.', 'J. K. Rowling wrote it.', 'See U.S. law.', 'Done.',
  ], 'a list number is kept with its sentence at the very start of the text');
  const longWord = 'x'.repeat(70);
  assert.deepEqual(splitSentences(longWord + '. Next one.'), [longWord + '.', 'Next one.']);
  assert.deepEqual(splitSentences('a'.repeat(60) + ' 7. Then this.'), ['a'.repeat(60) + ' 7.', 'Then this.'], 'a number after other words ends a sentence; only one at the very start is a list number');
});

test('a sound cue is kept where it stands for a voice that acts on cues, and is never shown or counted as a word', async () => {
  const { parseDirectives, extraSentCharacters } = await import('./voiceScript.ts');
  const line = parseDirectives('Well [sighs] I suppose so. [clears throat] [laughs] Fine.', 1, { soundCues: true });
  assert.equal(line.spoken, 'Well I suppose so. Fine.', 'the words alone');
  assert.equal(line.shown, 'Well I suppose so. Fine.', 'captions never show a cue');
  assert.deepEqual(line.cues, ['sighs', 'clears throat', 'laughs']);
  assert.equal(line.cuesSent, true);
  const piece = line.pieces[0];
  assert.equal(piece.kind === 'speech' && piece.sent, 'Well [sighs] I suppose so. [clears throat] [laughs] Fine.');
  assert.deepEqual(line.notes.map((entry) => [entry.code, entry.level]), [['sound-cue', 'info'], ['sound-cue', 'info'], ['sound-cue', 'info']]);
  assert.equal(extraSentCharacters(line), 'Well [sighs] I suppose so. [clears throat] [laughs] Fine.'.length - 'Well I suppose so. Fine.'.length);
  assert.equal(line.plain, false);
});

test('for every other voice the same cue is skipped and flagged as before, and the line is spoken as without it', async () => {
  const { parseDirectives } = await import('./voiceScript.ts');
  const line = parseDirectives('Well [sighs] I suppose so.', 3);
  assert.equal(line.spoken, 'Well I suppose so.');
  assert.deepEqual(line.cues, ['sighs'], 'the cue is still listed');
  assert.equal(line.cuesSent, undefined);
  const piece = line.pieces[0];
  assert.equal(piece.kind === 'speech' && piece.sent, undefined, 'nothing extra is sent');
  assert.equal(line.notes.length, 1);
  assert.equal(line.notes[0].code, 'unknown-tag');
  assert.match(line.notes[0].message, /Eleven v3/);
  assert.equal(line.notes[0].line, 3);
});

test('only a bare word or two is a cue: a tag with a colon, a mood, a pause and text like [1] keep their meaning', async () => {
  const { parseDirectives } = await import('./voiceScript.ts');
  const line = parseDirectives('[voice: Swara] [whispering] [pause 1s] See [1] [Applause] [strong French accent] now.', 1, { soundCues: true });
  assert.deepEqual(line.cues, ['Applause', 'strong French accent']);
  assert.equal(line.notes.filter((entry) => entry.code === 'unknown-tag').length, 1, '[voice: Swara] is still an unknown tag');
  assert.deepEqual(line.delivery, { mood: 'whispering' }, 'a bare mood is still a mood, not a cue');
  assert.equal(line.pauses, 1);
  assert.match(line.spoken, /See \[1\]/);
  const sent = line.pieces.filter((piece) => piece.kind === 'speech').map((piece) => (piece.kind === 'speech' ? piece.sent : ''));
  assert.deepEqual(sent, ['See [1] [Applause] [strong French accent] now.']);
});

test('a cue that has no words next to it is flagged and not sent alone', async () => {
  const { parseDirectives } = await import('./voiceScript.ts');
  const alone = parseDirectives('[laughs]', 4, { soundCues: true });
  assert.deepEqual(alone.pieces, []);
  assert.equal(alone.notes.length, 1);
  assert.equal(alone.notes[0].level, 'warn');
  assert.match(alone.notes[0].message, /no words next to it/);
  // A cue left alone between two pauses has nothing to go with; a cue after words stays with them.
  const between = parseDirectives('Hello. [pause 1s] [laughs] [pause 1s] Bye.', 1, { soundCues: true });
  assert.equal(between.notes.filter((entry) => entry.level === 'warn').length, 1);
  const sent = between.pieces.filter((piece) => piece.kind === 'speech').map((piece) => (piece.kind === 'speech' ? piece.sent : ''));
  assert.deepEqual(sent, [undefined, undefined]);
  const trailing = parseDirectives('Hello. [sighs] [pause 1s]', 1, { soundCues: true });
  assert.equal(trailing.pieces[0].kind === 'speech' && trailing.pieces[0].sent, 'Hello. [sighs]');
});

test('a long line is cut with its cues whole, and a piece that is only a cue is still a piece for the speaker to skip', async () => {
  const { planScript, hasSpokenWords, withoutCues } = await import('./voiceScript.ts');
  const text = 'The quick brown fox jumps over the lazy dog every morning. [sighs]';
  const plan = planScript(text, { maxChars: 60, soundCues: true });
  const pieces = plan.parts.filter((part) => part.kind === 'speech').map((part) => (part.kind === 'speech' ? part.text : ''));
  assert.deepEqual(pieces, ['The quick brown fox jumps over the lazy dog every morning.', '[sighs]']);
  assert.equal(hasSpokenWords(pieces[1]), false);
  assert.equal(hasSpokenWords(pieces[0]), true);
  assert.equal(withoutCues('Well [sighs] fine [clears throat]').replace(/\s+/g, ' ').trim(), 'Well fine');
  // Without cues the same line is spoken as one piece of words.
  const plain = planScript(text, { maxChars: 60 });
  assert.equal(plain.parts.filter((part) => part.kind === 'speech').length, 1);
  // A cue is never cut in two.
  const many = planScript(`${'word '.repeat(30)}[clears throat] ${'more '.repeat(30)}`, { maxChars: 60, soundCues: true });
  for (const part of many.parts) if (part.kind === 'speech') assert.equal((part.text.match(/\[/g) || []).length, (part.text.match(/\]/g) || []).length, part.text);
});

test('a respelling can be kept outside the cues', async () => {
  const { mapOutsideCues } = await import('./voiceScript.ts');
  assert.equal(mapOutsideCues('laughs [laughs] laughs [clears throat]', (part) => part.toUpperCase()), 'LAUGHS [laughs] LAUGHS [clears throat]');
  assert.equal(mapOutsideCues('no cue at all', (part) => part.toUpperCase()), 'NO CUE AT ALL');
  assert.equal(mapOutsideCues('[1] and [a+b]', (part) => part.toUpperCase()), '[1] AND [A+B]', 'text like [1] is not a cue');
  assert.equal(mapOutsideCues('', (part) => part + '!'), '!');
});

test('a script counts its sound cues, and says so only when they are sent', async () => {
  const { parseScriptText, describeScriptTools } = await import('./voiceScript.ts');
  const text = 'Hello [sighs] there.\nSecond [laughs] line [clears throat] here.';
  const sent = parseScriptText(text, { soundCues: true });
  assert.equal(sent.cues, 3);
  assert.equal(sent.cuesSent, true);
  assert.equal(describeScriptTools(sent), '3 sound cues');
  const skipped = parseScriptText(text);
  assert.equal(skipped.cues, 3);
  assert.equal(describeScriptTools(skipped), '3 unknown tags', 'for another voice they are unknown tags, as before');
  assert.equal(describeScriptTools(parseScriptText('Hello [sighs] there.', { soundCues: true })), '1 sound cue');
});

test('captions keep their words when a line has a cue and a respelling', async () => {
  const { parseDirectives, remapToShown } = await import('./voiceScript.ts');
  const line = parseDirectives('See [[NPX|N P X]] [sighs] now', 1, { soundCues: true });
  const piece = line.pieces[0];
  assert.ok(piece.kind === 'speech');
  const timed = [
    { text: 'See', start: 0, end: 0.4 }, { text: 'N', start: 0.5, end: 0.7 }, { text: 'P', start: 0.7, end: 0.9 },
    { text: 'X', start: 0.9, end: 1.1 }, { text: 'now', start: 1.2, end: 1.5 },
  ];
  assert.deepEqual(remapToShown(piece, timed).map((word) => word.text), ['See', 'NPX', 'now']);
  assert.equal(line.shown, 'See NPX now');
});

test('a cue is set apart from its words, and punctuation stays next to the word it follows', async () => {
  const { parseDirectives } = await import('./voiceScript.ts');
  const sentOf = (text: string) => {
    const piece = parseDirectives(text, 1, { soundCues: true }).pieces[0];
    return piece.kind === 'speech' ? piece.sent : undefined;
  };
  assert.equal(sentOf('Well[sighs], fine.'), 'Well [sighs], fine.');
  assert.equal(sentOf('Well [sighs] fine.'), 'Well [sighs] fine.');
  assert.equal(sentOf('Well[sighs]fine.'), 'Well [sighs] fine.');
  assert.equal(sentOf('[laughs] No way!'), '[laughs] No way!');
  assert.equal(sentOf('No way! [laughs]'), 'No way! [laughs]');
  assert.equal(sentOf('Hi (really [laughs]) there'), 'Hi (really [laughs]) there');
  assert.equal(sentOf('So [sighs][laughs] ok'), 'So [sighs] [laughs] ok');
});

test('a comment line is not spoken, not shown and not a piece, and the lines round it read as if it were not there', async () => {
  const { parseDirectives, parseScriptText, describeScriptTools, planScript } = await import('./voiceScript.ts');
  const only = parseDirectives('// slower here, she is crying');
  assert.deepEqual(only.pieces, []);
  assert.equal(only.shown, '');
  assert.equal(only.spoken, '');
  assert.equal(only.comments, 1);
  assert.equal(only.plain, false);
  const inside = parseDirectives('Hello\n// an aside\nthere [pause 1s] again.');
  const without = parseDirectives('Hello\nthere [pause 1s] again.');
  assert.equal(inside.spoken, without.spoken);
  assert.equal(inside.shown, without.shown);
  assert.equal(inside.comments, 1);
  assert.equal(planScript('// only a note').speechParts, 0);
  const script = parseScriptText('Hello.\n// a\n// b\nBye.');
  assert.equal(script.comments, 2);
  assert.equal(script.used, true);
  assert.equal(script.shown, 'Hello.\n\n\nBye.');
  assert.equal(describeScriptTools(script), '2 comment lines');
  assert.equal(describeScriptTools(parseScriptText('// one')), '1 comment line');
  assert.equal(parseScriptText('Plain.').comments, 0);
  assert.equal(parseDirectives('Plain line.').comments, undefined);
  // Not a comment: a URL, and a // that is not at the start.
  assert.equal(parseDirectives('See https://example.com now.').spoken, 'See https://example.com now.');
  assert.equal(parseDirectives('Ravi: hello // no').spoken, 'Ravi: hello // no');
});

test('a text with a comment line reads exactly like the same text without it, spaces and all', async () => {
  const { parseDirectives } = await import('./voiceScript.ts');
  for (const text of ['Hello\tthere,   friend.', 'One line.\nSecond   line.']) {
    const withNote = parseDirectives(text + '\n// a note');
    const without = parseDirectives(text);
    assert.equal(withNote.spoken, without.spoken);
    assert.equal(withNote.shown, without.shown);
    assert.equal(withNote.plain, false, 'it is a text with a tool used');
    assert.equal(without.plain, true);
  }
});
