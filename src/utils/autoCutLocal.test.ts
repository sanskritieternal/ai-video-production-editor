import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCleanSpeechSegments, computeLoudnessEnvelope } from './autoCutLocal.ts';

const w = (text: string, start: number, end: number) => ({ text, start, end });

test('buildCleanSpeechSegments cuts filler words out and keeps the speech around them (audit E-020)', () => {
  const words = [w('Hello', 0, 0.5), w('um', 1, 1.3), w('world', 2, 2.5)];
  const result = buildCleanSpeechSegments(words, 3);
  assert.equal(result.segments.length, 2);
  assert.ok(result.segments[0].end < 1 && result.segments[1].start > 1.3);
  assert.ok(result.removedSeconds > 0.3 && result.removedSeconds < 0.5);
  assert.match(result.notes[0], /1 filler/);
});

test('buildCleanSpeechSegments removes a two-word filler and a long pause when asked', () => {
  const words = [w('So', 0, 0.3), w('it', 5, 5.2), w('you', 5.5, 5.7), w('know', 5.7, 6)];
  const plain = buildCleanSpeechSegments(words, 7);
  assert.match(plain.notes[0], /1 filler/);
  const paused = buildCleanSpeechSegments(words, 7, { maxPauseSeconds: 1 });
  assert.ok(paused.removedSeconds > plain.removedSeconds, 'the pause before "it" is cut too');
  assert.match(paused.notes[0], /long pause/);
});

test('a long pause right after a two-word filler is cut as well', () => {
  const words = [w('you', 0, 0.2), w('know', 0.2, 0.5), w('next', 4, 4.4)];
  const result = buildCleanSpeechSegments(words, 5, { maxPauseSeconds: 1 });
  assert.match(result.notes[0], /1 long pause/);
  assert.ok(result.removedSeconds > 3, `removed ${result.removedSeconds}`);
});

test('buildCleanSpeechSegments with no fillers keeps the whole clip, and ignores words without times', () => {
  const result = buildCleanSpeechSegments([w('Fine', 0, 1), { text: 'bad', start: NaN, end: NaN }], 2);
  assert.deepEqual(result.segments.map((s) => [s.start, s.end]), [[0, 2]]);
  assert.equal(result.removedSeconds, 0);
});

test('computeLoudnessEnvelope: quiet then loud windows (audit E-020)', () => {
  const rate = 1000;
  const data = new Float32Array(rate * 2);
  for (let i = rate; i < data.length; i += 1) data[i] = Math.sin(i / 5) * 0.8;
  const buffer = { sampleRate: rate, length: data.length, numberOfChannels: 1, getChannelData: () => data } as unknown as AudioBuffer;
  const { envelope: values, windowSeconds } = computeLoudnessEnvelope(buffer, 0.5);
  assert.equal(windowSeconds, 0.5);
  assert.ok(values.length >= 3, `windows: ${values.length}`);
  assert.ok(values[values.length - 1] > values[0] + 20, 'the loud half is much louder than the silent half');
});
