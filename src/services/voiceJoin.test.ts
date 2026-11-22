import test from 'node:test';
import assert from 'node:assert/strict';
import { fadeEnds, joinParts, makeSilence, silenceWav, trimSilence, type JoinPart } from './voiceJoin.ts';

const RATE = 24000;
const tone = (seconds: number, amplitude = 0.5, rate = RATE) => Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => amplitude * Math.sin((2 * Math.PI * 220 * i) / rate));
const padded = (lead: number, body: number, trail: number, rate = RATE) => {
  const out = new Float32Array(Math.round((lead + body + trail) * rate));
  out.set(tone(body, 0.5, rate), Math.round(lead * rate));
  return out;
};
const near = (actual: number, expected: number, tolerance = 0.01) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test('trimming cuts the quiet ends and keeps a little air', () => {
  const result = trimSilence(padded(0.5, 0.5, 0.5), RATE);
  near(result.samples.length / RATE, 0.5 + 0.08);
  near(result.lead, 0.46);
  near(result.trail, 0.46);
});

test('a piece with nothing above the level is left whole', () => {
  const quiet = new Float32Array(RATE);
  const result = trimSilence(quiet, RATE);
  assert.equal(result.samples.length, RATE);
  assert.equal(result.lead, 0);
});

test('speech that starts at the very beginning is not cut at its start', () => {
  const result = trimSilence(padded(0, 0.5, 0.5), RATE);
  assert.equal(result.lead, 0);
  near(result.samples.length / RATE, 0.5 + 0.04);
});

test('fading ends at silence without changing the middle, and leaves the input alone', () => {
  const input = tone(0.2, 0.5);
  const copy = input.slice();
  const out = fadeEnds(input, RATE);
  assert.equal(out[0], 0);
  assert.ok(Math.abs(out[out.length - 1]) < 0.01);
  assert.equal(out[2400], input[2400]);
  assert.deepEqual(input, copy);
});

test('silence is exactly as long as asked', () => {
  assert.equal(makeSilence(RATE, 1.5).length, 36000);
  assert.equal(makeSilence(RATE, 0).length, 0);
  assert.equal(silenceWav(2).length, 44 + 2 * 48000);
});

test('speech, a pause and speech make one clip of the right length', () => {
  const parts: JoinPart[] = [
    { kind: 'speech', samples: tone(1), rate: RATE, piece: 0 },
    { kind: 'silence', seconds: 0.5 },
    { kind: 'speech', samples: tone(1), rate: RATE, piece: 2 },
  ];
  const joined = joinParts(parts);
  assert.equal(joined.rate, RATE);
  near(joined.seconds, 2.5, 0.002);
  assert.equal(joined.samples.length, Math.round(joined.seconds * RATE));
  // The pause is silence: the middle of it holds nothing.
  assert.equal(Math.max(...joined.samples.slice(Math.round(1.1 * RATE), Math.round(1.4 * RATE)).map(Math.abs)), 0);
});

test('quiet ends of each piece are trimmed so a [pause 500ms] is about 500 ms', () => {
  const joined = joinParts([
    { kind: 'speech', samples: padded(0.3, 1, 0.3), rate: RATE, piece: 0 },
    { kind: 'silence', seconds: 0.5 },
    { kind: 'speech', samples: padded(0.3, 1, 0.3), rate: RATE, piece: 2 },
  ]);
  near(joined.seconds, 1.08 + 0.5 + 1.08, 0.02);
});

test('word times move with their piece, minus what was trimmed from its start', () => {
  const joined = joinParts([
    { kind: 'speech', samples: padded(0.3, 1, 0.3), rate: RATE, piece: 0, words: [{ text: 'a', start: 0.3, end: 0.6 }] },
    { kind: 'silence', seconds: 0.5 },
    { kind: 'speech', samples: padded(0.3, 1, 0.3), rate: RATE, piece: 2, words: [{ text: 'b', start: 0.3, end: 0.6 }] },
  ]);
  assert.equal(joined.timed, true);
  const first = joined.pieceWords.get(0)!;
  const second = joined.pieceWords.get(2)!;
  near(first[0].start, 0.04);
  near(first[0].end, 0.34);
  near(second[0].start, 1.08 + 0.5 + 0.04, 0.02);
  assert.ok(second[0].start > first[0].end + 0.5);
});

test('pieces cut from one piece of text keep their words together, in order', () => {
  const joined = joinParts([
    { kind: 'speech', samples: tone(1), rate: RATE, piece: 0, words: [{ text: 'one', start: 0, end: 0.5 }] },
    { kind: 'silence', seconds: 0.25 },
    { kind: 'speech', samples: tone(1), rate: RATE, piece: 0, words: [{ text: 'two', start: 0, end: 0.5 }] },
  ]);
  assert.deepEqual(joined.pieceWords.get(0)!.map((word) => word.text), ['one', 'two']);
  assert.ok(joined.pieceWords.get(0)![1].start >= 1.25 - 0.001);
});

test('a piece without word times means the clip has none', () => {
  const joined = joinParts([
    { kind: 'speech', samples: tone(0.5), rate: RATE, piece: 0, words: [{ text: 'a', start: 0, end: 0.5 }] },
    { kind: 'speech', samples: tone(0.5), rate: RATE, piece: 1 },
  ]);
  assert.equal(joined.timed, false);
});

test('a piece at another sample rate is brought to the first one', () => {
  const joined = joinParts([
    { kind: 'speech', samples: tone(1, 0.5, 24000), rate: 24000, piece: 0 },
    { kind: 'speech', samples: tone(1, 0.5, 48000), rate: 48000, piece: 1 },
  ]);
  assert.equal(joined.rate, 24000);
  near(joined.seconds, 2, 0.002);
});

test('only silence makes a clip of silence at the default rate', () => {
  const joined = joinParts([{ kind: 'silence', seconds: 2 }]);
  assert.equal(joined.rate, 24000);
  assert.equal(joined.samples.length, 48000);
  assert.equal(joined.timed, false);
});
