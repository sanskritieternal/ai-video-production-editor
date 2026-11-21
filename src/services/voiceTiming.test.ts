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

const assWords = [
  { text: 'Hello', start: 0.1, end: 0.4 }, { text: 'there.', start: 0.5, end: 0.875 },
  { text: 'Second', start: 3, end: 3.4 }, { text: 'line.', start: 3.5, end: 3.9 },
];
const dialogueLines = (ass: string) => ass.split('\n').filter((line) => line.startsWith('Dialogue:'));

test('ASS karaoke: a header, a style, and a Dialogue line per cue with a \\kf for every word', () => {
  const ass = formatCaptions(assWords, 'ass');
  assert.match(ass, /^\[Script Info\]\nTitle: Voice captions\nScriptType: v4\.00\+\nWrapStyle: 0\nScaledBorderAndShadow: yes\nPlayResX: 1920\nPlayResY: 1080\n\n\[V4\+ Styles\]\nFormat: Name, /);
  assert.match(ass, /\nStyle: Default,Arial,58,&H0000E5FF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3,1,2,77,77,70,1\n/);
  assert.match(ass, /\n\[Events\]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: /);
  assert.deepEqual(dialogueLines(ass), [
    'Dialogue: 0,0:00:00.10,0:00:00.88,Default,,0,0,0,,{\\kf40}Hello {\\kf38}there.',
    'Dialogue: 0,0:00:03.00,0:00:03.90,Default,,0,0,0,,{\\kf50}Second {\\kf40}line.',
  ]);
  assert.ok(ass.endsWith('\n') && !ass.includes('\r'));
});

test('ASS karaoke: the highlight of a cue lasts exactly as long as the cue, even with pauses and rounding', () => {
  const clockCs = (clock: string) => { const [h, m, rest] = clock.split(':'); const [s, cs] = rest.split('.'); return ((Number(h) * 60 + Number(m)) * 60 + Number(s)) * 100 + Number(cs); };
  const words = [
    { text: 'One', start: 1.003, end: 1.21 }, { text: 'two', start: 1.234, end: 1.5 }, { text: 'three,', start: 2.05, end: 2.4 },
    { text: 'four', start: 2.41, end: 2.62 }, { text: 'five.', start: 2.7, end: 3.119 },
  ];
  const lines = dialogueLines(formatCaptions(words, 'ass'));
  assert.ok(lines.length >= 1);
  for (const line of lines) {
    const [, start, end, , , , , , , ...text] = line.split(',');
    const sum = [...text.join(',').matchAll(/\{\\kf(\d+)\}/g)].reduce((total, match) => total + Number(match[1]), 0);
    assert.ok(Math.abs(sum - (clockCs(end) - clockCs(start))) <= 1, `${line}: ${sum} cs`);
  }
  assert.equal(lines.join('').match(/\\kf/g)!.length, 5, 'one tag for every word');
});

test('ASS speakers: a style and colour for each, the name in the Name field, nothing added to the text', () => {
  const words = [
    { text: 'Hello.', start: 0, end: 0.5, speakerId: 'Ravi' }, { text: 'Hi.', start: 1, end: 1.4, speakerId: 'Meera' }, { text: 'Bye.', start: 2, end: 2.4, speakerId: 'Ravi' },
  ];
  const ass = formatCaptions(words, 'ass');
  assert.match(ass, /\nStyle: Speaker 1,Arial,58,&H0000E5FF,/);
  assert.match(ass, /\nStyle: Speaker 2,Arial,58,&H00FFDC00,/);
  assert.deepEqual(dialogueLines(ass).map((line) => line.split(',').slice(3, 5)), [['Speaker 1', 'Ravi'], ['Speaker 2', 'Meera'], ['Speaker 1', 'Ravi']]);
  assert.doesNotMatch(ass, /Ravi:|Meera:/);
  const plain = formatCaptions(words, 'ass', { speakerLabels: false });
  assert.doesNotMatch(plain, /Speaker 1/);
  assert.deepEqual(dialogueLines(plain).map((line) => line.split(',').slice(3, 5)), [['Default', ''], ['Default', ''], ['Default', '']]);
  const commas = formatCaptions([{ text: 'Hi.', start: 0, end: 0.4, speakerId: 'Smith, Dr.' }], 'ass');
  assert.equal(dialogueLines(commas)[0].split(',')[4], 'Smith Dr.', 'a comma would end the field');
});

test('ASS picture shape: the size is written, a vertical picture gets shorter cues placed higher', () => {
  const sentence = [
    ['This', 0], ['is', 0.3], ['a', 0.6], ['fairly', 0.8], ['long', 1.2], ['line', 1.5], ['for', 1.9], ['today', 2.2],
  ].map(([text, start]) => ({ text: text as string, start: start as number, end: (start as number) + 0.25 }));
  const wide = formatCaptions(sentence, 'ass');
  const tall = formatCaptions(sentence, 'ass', { width: 1080, height: 1920 });
  assert.equal(dialogueLines(wide).length, 1);
  assert.ok(dialogueLines(tall).length >= 2, 'about 26 characters at most in a vertical picture');
  assert.match(tall, /PlayResX: 1080\nPlayResY: 1920/);
  assert.match(tall, /,58,&H0000E5FF,.*,2,43,43,384,1\n/);
  assert.match(formatCaptions(sentence, 'ass', { width: 1080, height: 1080 }), /PlayResX: 1080\nPlayResY: 1080/);
  assert.match(formatCaptions(sentence, 'ass', { font: 'Nirmala UI', title: 'Day 1, scene 2' }), /Title: Day 1 scene 2\n[\s\S]*Style: Default,Nirmala UI,/);
});

test('ASS plain mode, escapes, and no words', () => {
  const plain = formatCaptions([{ text: 'Say {this}', start: 0, end: 0.5 }, { text: 'a\\b.', start: 0.6, end: 1 }], 'ass', { karaoke: false });
  assert.deepEqual(dialogueLines(plain), ['Dialogue: 0,0:00:00.00,0:00:01.00,Default,,0,0,0,,Say (this) a/b.']);
  assert.deepEqual(dialogueLines(formatCaptions([], 'ass')), []);
  assert.match(formatCaptions([], 'ass'), /\[Events\]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n$/);
});

test('ASS is a caption format of its own: file name, type, shapes, and the look reaches the file builders', async () => {
  const { CAPTION_FORMATS, CAPTION_SHAPES, captionsForClip, captionsForClips, captionsAtTimes } = await import('./voiceTiming.ts');
  assert.deepEqual(CAPTION_FORMATS.map((format) => format.id), ['srt', 'vtt', 'ass', 'remotion', 'words']);
  assert.deepEqual(Object.keys(CAPTION_SHAPES), ['16:9', '9:16', '1:1']);
  const clip = { text: 'Hello there.', item: { name: 'a.wav', duration: 1, wordTimings: [{ text: 'Hello', start: 0, end: 0.4 }, { text: 'there.', start: 0.5, end: 0.9 }], wordTimingSource: 'edge' as const } };
  const file = captionsForClip(clip, 'ass', { width: 1080, height: 1920 });
  assert.equal(file.filename, 'a.ass');
  assert.equal(file.mimeType, 'text/x-ssa');
  assert.match(file.content, /PlayResY: 1920/);
  assert.match(captionsForClips([clip, clip], 'ass', 'both', 0.5, { width: 1080, height: 1080 }).content, /PlayResX: 1080\nPlayResY: 1080/);
  const dub = captionsAtTimes([{ ...clip, start: 4, speaker: 'Ravi' }], 'ass', 'dub-subtitles', { speakerLabels: true, width: 1080, height: 1920 });
  assert.equal(dub.filename, 'dub-subtitles.ass');
  assert.match(dub.content, /Dialogue: 0,0:00:04\.00,0:00:04\.90,Speaker 1,Ravi,/);
});

test('a clip whose length is missing, NaN or Infinity is captioned from its text, never with NaN or Infinity times', async () => {
  const { captionsAtTimes, captionsForClips, captionsForClip } = await import('./voiceTiming.ts');
  for (const duration of [undefined, Number.NaN, Number.POSITIVE_INFINITY, -3]) {
    const clip = { text: 'Hello there, how are you?', item: { name: 'a.wav', duration } };
    for (const format of ['srt', 'vtt', 'ass'] as const) {
      assert.doesNotMatch(captionsForClip(clip, format).content, /NaN|Infinity|undefined/, 'one clip, ' + format + ', ' + duration);
      assert.doesNotMatch(captionsForClips([clip, clip], format).content, /NaN|Infinity|undefined/, 'two clips, ' + format + ', ' + duration);
      assert.doesNotMatch(captionsAtTimes([{ ...clip, start: 2 }, { ...clip, start: 5 }], format).content, /NaN|Infinity|undefined/, 'at times, ' + format + ', ' + duration);
    }
  }
  assert.doesNotMatch(formatCaptions([{ text: 'Hi.', start: 0, end: 0.4 }], 'ass', { width: Number.POSITIVE_INFINITY, height: Number.NaN }), /NaN|Infinity/, 'a picture size that is not a number is the default');
});

test('a start that is not a finite number is refused by the tools, and a caption placed at one starts at zero', async () => {
  const { captionsAtTimes } = await import('./voiceTiming.ts');
  const clip = { text: 'Hello there.', item: { name: 'a.wav', duration: 2 } };
  assert.doesNotMatch(captionsAtTimes([{ ...clip, start: Number.NaN }, { ...clip, start: Number.POSITIVE_INFINITY }], 'srt').content, /NaN|Infinity/);
  assert.match(captionsAtTimes([{ ...clip, start: Number.NaN }], 'srt').content, /^1\n00:00:00,/);
});
