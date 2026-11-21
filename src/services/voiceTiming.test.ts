import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignTextToTimedWords, buildCues, clipWords, estimateWordTimings, formatCaptions, joinClipWords, normalizeWord, scriptTokens,
  toRemotionCaptions, toSrt, toVtt, type TimedWord,
} from './voiceTiming.ts';

// Word boundaries the Edge voice service really sent on 2026-11-21 (seconds).
const ENGLISH: TimedWord[] = [
  { text: 'Hello', start: 0.1, end: 0.488 }, { text: 'there', start: 0.5, end: 0.875 }, { text: 'This', start: 1.75, end: 2.025 },
  { text: 'is', start: 2.038, end: 2.151 }, { text: 'a', start: 2.163, end: 2.226 }, { text: 'short', start: 2.237, end: 2.55 },
  { text: 'test', start: 2.563, end: 2.888 }, { text: 'of', start: 2.9, end: 2.987 }, { text: 'word', start: 3.0, end: 3.25 },
  { text: 'timing', start: 3.263, end: 3.763 },
];
const HINDI: TimedWord[] = [
  { text: 'नमस्ते', start: 0.1, end: 0.587 }, { text: 'दोस्तों', start: 0.588, end: 1.138 }, { text: 'आज', start: 2.063, end: 2.313 },
  { text: 'हम', start: 2.35, end: 2.625 }, { text: 'आयुर्वेद', start: 2.675, end: 3.337 }, { text: 'के', start: 3.35, end: 3.475 },
  { text: 'बारे', start: 3.475, end: 3.8 }, { text: 'में', start: 3.813, end: 3.963 }, { text: 'बात', start: 3.962, end: 4.275 },
  { text: 'करेंगे', start: 4.287, end: 4.787 },
];
const GUJARATI: TimedWord[] = [
  { text: 'નમસ્તે', start: 0.1, end: 0.713 }, { text: 'મિત્રો', start: 0.75, end: 1.225 }, { text: 'આજે', start: 2.087, end: 2.537 },
  { text: 'આપણે', start: 2.563, end: 3.075 }, { text: 'આયુર્વેદ', start: 3.125, end: 3.762 }, { text: 'વિશે', start: 3.788, end: 4.176 },
  { text: 'વાત', start: 4.2, end: 4.513 }, { text: 'કરીશું', start: 4.612, end: 5.137 },
];

test('words are compared without case, punctuation or symbols, and keep Indic vowel signs', () => {
  assert.equal(normalizeWord('Hello,'), 'hello');
  assert.equal(normalizeWord('"Don’t!"'), 'dont');
  assert.equal(normalizeWord('दोस्तों।'), 'दोस्तों');
  assert.equal(normalizeWord('આયુર્વેદ.'), 'આયુર્વેદ');
  assert.notEqual(normalizeWord('के'), normalizeWord('कि'));
});

test('a dash or ellipsis stays with the word before it instead of getting its own time', () => {
  assert.deepEqual(scriptTokens('Wait — what... then').map((token) => token.text), ['Wait —', 'what...', 'then']);
  assert.deepEqual(scriptTokens('— start').map((token) => token.text), ['— start']);
});

test('the same text as the voice speaks takes the voice times and keeps the written punctuation', () => {
  const aligned = alignTextToTimedWords('Hello there. This is a short test of word timing.', ENGLISH);
  assert.equal(aligned.estimated, false);
  assert.equal(aligned.matched, 10);
  assert.deepEqual(aligned.words.map((word) => word.text), ['Hello', 'there.', 'This', 'is', 'a', 'short', 'test', 'of', 'word', 'timing.']);
  assert.equal(aligned.words[1].start, 0.5);
  assert.equal(aligned.words[9].end, 3.763);
});

test('Hindi, Gujarati and German lines match word for word, with the danda kept', () => {
  const hindi = alignTextToTimedWords('नमस्ते दोस्तों। आज हम आयुर्वेद के बारे में बात करेंगे।', HINDI);
  assert.equal(hindi.matched, 10);
  assert.equal(hindi.words[1].text, 'दोस्तों।');
  assert.equal(hindi.words[4].start, 2.675);
  const gujarati = alignTextToTimedWords('નમસ્તે મિત્રો. આજે આપણે આયુર્વેદ વિશે વાત કરીશું.', GUJARATI);
  assert.equal(gujarati.matched, 8);
  assert.equal(gujarati.words[7].text, 'કરીશું.');
  const german = alignTextToTimedWords('Guten Tag, meine Freunde.', [
    { text: 'Guten', start: 0.1, end: 0.525 }, { text: 'Tag', start: 0.537, end: 0.899 }, { text: 'meine', start: 1.15, end: 1.425 }, { text: 'Freunde', start: 1.438, end: 2.001 },
  ]);
  assert.equal(german.matched, 4);
  assert.equal(german.words[1].text, 'Tag,');
});

test('a word the voice read differently shares the time of the words around it', () => {
  // Written "Ekadashi", spoken as two words after a pronunciation fix.
  const heard: TimedWord[] = [
    { text: 'Eka', start: 0.1, end: 0.4 }, { text: 'dashi', start: 0.4, end: 0.9 }, { text: 'is', start: 1.0, end: 1.2 }, { text: 'today', start: 1.2, end: 1.8 },
  ];
  const aligned = alignTextToTimedWords('Ekadashi is today.', heard);
  assert.equal(aligned.matched, 2);
  assert.equal(aligned.words[0].start, 0.1);
  assert.ok(aligned.words[0].end <= 1.0 + 1e-9);
  assert.equal(aligned.words[1].start, 1.0);
  assert.equal(aligned.words[2].end, 1.8);
});

test('a number the voice spells out is spread over the words that replace it', () => {
  const heard: TimedWord[] = [
    { text: 'In', start: 0.1, end: 0.3 }, { text: 'twenty', start: 0.3, end: 0.7 }, { text: 'twenty', start: 0.7, end: 1.0 }, { text: 'four', start: 1.0, end: 1.4 }, { text: 'we', start: 1.5, end: 1.7 }, { text: 'won', start: 1.7, end: 2.1 },
  ];
  const aligned = alignTextToTimedWords('In 2024 we won.', heard);
  assert.equal(aligned.matched, 3);
  assert.deepEqual(aligned.words.map((word) => word.text), ['In', '2024', 'we', 'won.']);
  assert.equal(aligned.words[1].start, 0.3);
  assert.ok(Math.abs(aligned.words[1].end - 1.5) < 1e-6);
});

test('when nothing matches, the words are spread over the time the voice spoke and flagged as estimated', () => {
  const aligned = alignTextToTimedWords('completely different words here', ENGLISH);
  assert.equal(aligned.estimated, true);
  assert.equal(aligned.matched, 0);
  assert.equal(aligned.words.length, 4);
  assert.ok(aligned.words[0].start >= 0.1 - 1e-9);
  assert.ok(aligned.words[3].end <= 3.763 + 1e-6);
});

test('aligned words never run backwards and keep the speaker', () => {
  const heard: TimedWord[] = [
    { text: 'one', start: 0, end: 0.5, speakerId: 'A' }, { text: 'two', start: 0.5, end: 1, speakerId: 'A' }, { text: 'three', start: 1, end: 1.5, speakerId: 'B' },
  ];
  const aligned = alignTextToTimedWords('one two extra three', heard);
  for (let i = 1; i < aligned.words.length; i += 1) assert.ok(aligned.words[i].start >= aligned.words[i - 1].start);
  assert.equal(aligned.words[0].speakerId, 'A');
  assert.equal(aligned.words[3].speakerId, 'B');
});

test('empty input gives nothing and no times gives an estimated flag', () => {
  assert.deepEqual(alignTextToTimedWords('', ENGLISH).words, []);
  const none = alignTextToTimedWords('some words', []);
  assert.equal(none.estimated, true);
  assert.deepEqual(none.words, []);
});

test('estimated times cover the clip, in order, with a longer pause after a sentence', () => {
  const words = estimateWordTimings('Short. A considerably longer sentence follows, with a comma.', 10, 0.1);
  assert.equal(words.length, 9);
  assert.ok(words[0].start >= 0 && words[0].start <= 0.1 + 1e-9);
  for (let i = 1; i < words.length; i += 1) assert.ok(words[i].start >= words[i - 1].end - 1e-9);
  assert.ok(words[words.length - 1].end <= 10 + 1e-9);
  // The gap after "Short." is bigger than the gap between ordinary words.
  const gap = words[1].start - words[0].end;
  const ordinary = words[3].start - words[2].end;
  assert.ok(gap > ordinary);
  assert.deepEqual(estimateWordTimings('text', 0), []);
});

test('cues end at a sentence end and at a speaker change', () => {
  const words = alignTextToTimedWords('Hello there. This is a short test of word timing.', ENGLISH).words;
  const cues = buildCues(words);
  assert.deepEqual(cues.map((cue) => cue.text), ['Hello there.', 'This is a short test of word timing.']);
  assert.equal(cues[0].start, 0.1);
  assert.equal(cues[1].end, 3.763);
  const spoken = buildCues([
    { text: 'Hi', start: 0, end: 0.3, speakerId: 'Ravi' }, { text: 'Radha', start: 0.3, end: 0.8, speakerId: 'Ravi' },
    { text: 'Hello', start: 0.9, end: 1.3, speakerId: 'Radha' },
  ]);
  assert.deepEqual(spoken.map((cue) => [cue.speaker, cue.text]), [['Ravi', 'Hi Radha'], ['Radha', 'Hello']]);
});

test('a long sentence is cut into similar cues, after a comma where it can, with no one-word leftover', () => {
  const text = 'When the morning light finally reaches the quiet valley, the farmers begin walking slowly towards the old stone well together.';
  const words = estimateWordTimings(text, 9, 0);
  const cues = buildCues(words, { maxChars: 42 });
  assert.ok(cues.length >= 3);
  for (const cue of cues) assert.ok(cue.text.length <= 42 * 1.2, cue.text);
  assert.ok(cues.some((cue) => cue.text.endsWith('valley,')));
  assert.ok(cues.every((cue) => cue.text.split(' ').length >= 2));
  assert.equal(cues.map((cue) => cue.text).join(' '), text);
});

test('a long silence starts a new cue even without punctuation', () => {
  const cues = buildCues([
    { text: 'before', start: 0, end: 0.4 }, { text: 'the', start: 0.4, end: 0.6 }, { text: 'pause', start: 0.6, end: 1.0 },
    { text: 'after', start: 2.5, end: 2.9 }, { text: 'it', start: 2.9, end: 3.1 },
  ]);
  assert.deepEqual(cues.map((cue) => cue.text), ['before the pause', 'after it']);
});

test('SRT uses comma times and names a speaker only at the start of a turn', () => {
  const srt = toSrt([
    { start: 0, end: 1.5, text: 'Welcome.', speaker: 'Ravi' }, { start: 1.6, end: 3.0, text: 'Second line.', speaker: 'Ravi' },
    { start: 3.5, end: 3661.25, text: 'Reply.', speaker: 'Radha' },
  ]);
  assert.equal(srt, '1\n00:00:00,000 --> 00:00:01,500\nRavi: Welcome.\n\n2\n00:00:01,600 --> 00:00:03,000\nSecond line.\n\n3\n00:00:03,500 --> 01:01:01,250\nRadha: Reply.\n');
  assert.equal(toSrt([{ start: 0, end: 1, text: 'x', speaker: 'A' }], { speakerLabels: false }), '1\n00:00:00,000 --> 00:00:01,000\nx\n');
});

test('VTT uses dot times, escapes markup and gives every cue a voice span', () => {
  const vtt = toVtt([{ start: 0, end: 1, text: 'Tom & <Jerry>', speaker: 'Tom' }, { start: 1, end: 2, text: 'Next.', speaker: 'Tom' }]);
  assert.equal(vtt, 'WEBVTT\n\n1\n00:00:00.000 --> 00:00:01.000\n<v Tom>Tom &amp; &lt;Jerry&gt;\n\n2\n00:00:01.000 --> 00:00:02.000\n<v Tom>Next.\n');
});

test('Remotion captions have a leading space after the first word and a midpoint timestamp', () => {
  const captions = toRemotionCaptions([{ text: 'Hello', start: 0.1, end: 0.5 }, { text: 'there.', start: 0.5, end: 0.9 }]);
  assert.deepEqual(captions, [
    { text: 'Hello', startMs: 100, endMs: 500, timestampMs: 300, confidence: null },
    { text: ' there.', startMs: 500, endMs: 900, timestampMs: 700, confidence: null },
  ]);
});

test('formatCaptions writes each format and joined clips follow each other', () => {
  const words = alignTextToTimedWords('Hello there.', ENGLISH.slice(0, 2)).words;
  assert.match(formatCaptions(words, 'srt'), /^1\n00:00:00,100 --> 00:00:00,875\nHello there\.\n$/);
  assert.match(formatCaptions(words, 'vtt'), /^WEBVTT\n\n1\n00:00:00\.100 --> 00:00:00\.875\nHello there\.\n$/);
  assert.equal(JSON.parse(formatCaptions(words, 'remotion')).length, 2);
  assert.deepEqual(JSON.parse(formatCaptions(words, 'words')), [{ text: 'Hello', start: 0.1, end: 0.488 }, { text: 'there.', start: 0.5, end: 0.875 }]);
  const joined = joinClipWords([{ words, duration: 2 }, { words, duration: 2, speaker: 'Radha' }], 0.5);
  assert.equal(joined[2].start, 2.6);
  assert.equal(joined[2].speakerId, 'Radha');
});

test('clipWords uses real times when a clip has them and estimates (and says so) when it does not', () => {
  const real = clipWords('Hello there.', { wordTimings: ENGLISH.slice(0, 2), wordTimingSource: 'edge', duration: 1 });
  assert.equal(real.source, 'edge');
  assert.equal(real.matched, 2);
  const transcribed = clipWords('Hello there.', { wordTimings: ENGLISH.slice(0, 2), wordTimingSource: 'transcript', duration: 1 });
  assert.equal(transcribed.source, 'transcript');
  const guessed = clipWords('Hello there.', { duration: 2 });
  assert.equal(guessed.source, 'estimated');
  assert.equal(guessed.words.length, 2);
  assert.deepEqual(clipWords('Hello there.', {}).words, []);
});

test('clips placed at given times make one caption file, each moved to where it starts', async () => {
  const { captionsAtTimes } = await import('./voiceTiming.ts');
  const clip = (text: string, start: number, speaker: string, shift = 0) => ({
    text, start, speaker, item: { name: 'line.wav', duration: 2, wordTimingSource: 'edge' as const, wordTimings: text.split(' ').map((word, index) => ({ text: word, start: shift + index * 0.5, end: shift + index * 0.5 + 0.4 })) },
  });
  const file = captionsAtTimes([clip('Second line here.', 6, 'Meera'), clip('First line now.', 2, 'Ravi', 0.25)], 'srt');
  assert.equal(file.filename, 'dub-subtitles.srt');
  assert.equal(file.source, 'edge');
  assert.equal(file.words, 6);
  assert.equal(file.content, '1\n00:00:02,250 --> 00:00:03,650\nFirst line now.\n\n2\n00:00:06,000 --> 00:00:07,400\nSecond line here.\n');
  const named = captionsAtTimes([clip('Hello there.', 1, 'Ravi')], 'srt', 'x', { speakerLabels: true });
  assert.match(named.content, /Ravi: Hello there\./);
  const estimated = captionsAtTimes([clip('Hello there.', 1, 'Ravi'), { text: 'No times here.', start: 4, speaker: 'Meera', item: { name: 'b.wav', duration: 2 } }], 'vtt');
  assert.equal(estimated.source, 'estimated');
  assert.ok(estimated.content.startsWith('WEBVTT'));
  assert.equal(captionsAtTimes([], 'srt').words, 0);
});
