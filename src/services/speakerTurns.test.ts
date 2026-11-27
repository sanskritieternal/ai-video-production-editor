import test from 'node:test';
import assert from 'node:assert/strict';
import { cutSamples, resampleLinear, stretchForFingerprint } from './speakerAudio.ts';
import { describeTurns, labelWordsWithTurns, speakerIdOf, summarizeTurns, tidyTurns } from './speakerTurns.ts';

const w = (text: string, start: number, end: number, speakerId?: string) => ({ text, start, end, ...(speakerId ? { speakerId } : {}) });

test('turns are sorted, speakers numbered in the order they first speak, near turns joined and slivers dropped', () => {
  const turns = tidyTurns([
    { start: 5, end: 8, speaker: 2 }, { start: 0, end: 3, speaker: 7 }, { start: 3.1, end: 4, speaker: 7 },
    { start: 8.05, end: 9, speaker: 2 }, { start: 4.2, end: 4.25, speaker: 9 }, { start: 10, end: 9, speaker: 1 }, { start: 'x', end: 5, speaker: 1 }, null,
  ]);
  assert.deepEqual(turns, [{ start: 0, end: 4, speaker: 0 }, { start: 5, end: 9, speaker: 1 }]);
  assert.deepEqual(tidyTurns('nonsense'), []);
  assert.deepEqual(tidyTurns([{ start: -2, end: 50, speaker: 0 }], 10), [{ start: 0, end: 10, speaker: 0 }], 'clamped to the recording');
});

test('a short gap does not join two turns when someone else speaks in it', () => {
  const turns = tidyTurns([{ start: 0, end: 2, speaker: 0 }, { start: 2.05, end: 2.2, speaker: 1 }, { start: 2.25, end: 4, speaker: 0 }]);
  assert.deepEqual(turns.map((turn) => turn.speaker), [0, 1, 0].slice(0, turns.length));
  assert.ok(turns.length >= 2);
});

test('speakers are summarized by time and number of turns', () => {
  const summary = summarizeTurns([{ start: 0, end: 4, speaker: 0 }, { start: 4, end: 6.5, speaker: 1 }, { start: 7, end: 10, speaker: 0 }]);
  assert.deepEqual(summary, [
    { speaker: 0, label: 'Speaker 1', seconds: 7, turns: 2, first: 0 },
    { speaker: 1, label: 'Speaker 2', seconds: 2.5, turns: 1, first: 4 },
  ]);
  assert.equal(describeTurns([{ start: 0, end: 4, speaker: 0 }, { start: 4, end: 6, speaker: 1 }]), '2 speakers: Speaker 1 4 s in 1 turn, Speaker 2 2 s in 1 turn.');
  assert.equal(describeTurns([]), 'No speech was found.');
  assert.equal(speakerIdOf(3), 'speaker_3');
});

test('each word takes the speaker whose turn it overlaps most', () => {
  const turns = [{ start: 0, end: 3, speaker: 0 }, { start: 3, end: 6, speaker: 1 }];
  const { words, labelled, unlabelled } = labelWordsWithTurns([w('Hello', 0.2, 0.6), w('there', 2.8, 3.4), w('yes', 3.6, 4), w('ok', 5.5, 5.9)], turns);
  assert.deepEqual(words.map((word) => word.speakerId), ['speaker_0', 'speaker_1', 'speaker_1', 'speaker_1']);
  assert.equal(labelled, 4);
  assert.equal(unlabelled, 0);
});

test('a word in a gap takes a turn close to it, else the speaker before it', () => {
  const turns = [{ start: 0, end: 2, speaker: 0 }, { start: 6, end: 8, speaker: 1 }];
  const { words } = labelWordsWithTurns([w('a', 0.5, 1), w('b', 2.2, 2.4), w('c', 4, 4.2), w('d', 5.8, 5.9), w('e', 7, 7.5)], turns);
  assert.deepEqual(words.map((word) => word.speakerId), ['speaker_0', 'speaker_0', 'speaker_0', 'speaker_1', 'speaker_1']);
  assert.equal(words[2].speakerId, 'speaker_0', 'far from every turn: the speaker before it');
});

test('words are returned untouched when there are no turns, and the transcript\'s own words are not mutated', () => {
  const input = [w('x', 0, 1, 'speaker_9')];
  const none = labelWordsWithTurns(input, []);
  assert.equal(none.words, input);
  assert.equal(none.unlabelled, 1);
  const relabelled = labelWordsWithTurns(input, [{ start: 0, end: 2, speaker: 0 }]);
  assert.equal(relabelled.words[0].speakerId, 'speaker_0');
  assert.equal(input[0].speakerId, 'speaker_9');
});

test('resampling keeps the length in seconds and the shape of the sound', () => {
  const rate = 48000;
  const sine = Float32Array.from({ length: rate }, (_v, i) => Math.sin((2 * Math.PI * 200 * i) / rate));
  const down = resampleLinear(sine, rate, 16000);
  assert.equal(down.length, 16000);
  assert.ok(Math.abs(down[20] - Math.sin((2 * Math.PI * 200 * 20) / 16000)) < 0.05);
  assert.equal(resampleLinear(sine, rate, rate), sine, 'the same rate is returned as it is');
  assert.equal(resampleLinear(new Float32Array(0), 44100, 16000).length, 0);
});

test('the stretch for a fingerprint is the speech without the quiet round it, and at most the length asked', () => {
  const rate = 16000;
  const sound = new Float32Array(rate * 12);
  for (let i = rate * 2; i < rate * 10; i += 1) sound[i] = 0.3 * Math.sin((2 * Math.PI * 180 * i) / rate);
  const whole = stretchForFingerprint(sound, rate);
  assert.ok(whole.seconds > 7.5 && whole.seconds < 8.5, `got ${whole.seconds}`);
  const capped = stretchForFingerprint(sound, rate, 3);
  assert.ok(Math.abs(capped.seconds - 3) < 0.05);
  const silent = stretchForFingerprint(new Float32Array(rate * 2), rate);
  assert.equal(silent.seconds, 2, 'no speech found: the whole clip is used');
  assert.equal(stretchForFingerprint(new Float32Array(0), rate).seconds, 0);
});

test('a range of a recording is cut out in seconds and clamped', () => {
  const samples = Float32Array.from({ length: 100 }, (_v, i) => i);
  assert.deepEqual(Array.from(cutSamples(samples, 10, 2, 4)), Array.from({ length: 20 }, (_v, i) => 20 + i));
  assert.equal(cutSamples(samples, 10, 8, 50).length, 20);
  assert.equal(cutSamples(samples, 10, 30, 40).length, 0);
});
