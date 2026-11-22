import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_RUNS, analyzeSpeechRuns, speechSpan, tidyRuns } from './voiceSpeechMap.ts';

const RATE = 16000;
type Part = ['quiet', number] | ['tone', number, number?] | ['noise', number, number];

/** A test sound: quiet stretches, 200 Hz tones of a given peak (default 0.3) and noise of a given peak, one after the other. */
const sound = (parts: Part[], rate = RATE): Float32Array => {
  const chunks: Float32Array[] = [];
  let seed = 7;
  const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 - 0.5; };
  for (const [kind, seconds, amplitude] of parts) {
    const length = Math.round(seconds * rate);
    const chunk = new Float32Array(length);
    for (let i = 0; i < length; i += 1) {
      if (kind === 'tone') chunk[i] = (amplitude ?? 0.3) * Math.sin((2 * Math.PI * 200 * i) / rate);
      else if (kind === 'noise') chunk[i] = 2 * (amplitude as number) * random();
    }
    chunks.push(chunk);
  }
  const out = new Float32Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let at = 0;
  for (const chunk of chunks) { out.set(chunk, at); at += chunk.length; }
  return out;
};
const near = (actual: number, expected: number, message?: string) => assert.ok(Math.abs(actual - expected) <= 0.03, `${message ?? ''} ${actual} is not near ${expected}`);

test('the silence before and after the speech is not speech', () => {
  const runs = analyzeSpeechRuns(sound([['quiet', 0.5], ['tone', 1.0], ['quiet', 0.8]]), RATE);
  assert.equal(runs.length, 1);
  near(runs[0].start, 0.5, 'start');
  near(runs[0].end, 1.5, 'end');
});

test('a pause of 120 ms or more splits the speech in two, a shorter dip does not', () => {
  const split = analyzeSpeechRuns(sound([['tone', 0.6], ['quiet', 0.4], ['tone', 0.7]]), RATE);
  assert.equal(split.length, 2);
  near(split[0].end, 0.6); near(split[1].start, 1.0); near(split[1].end, 1.7);
  const dip = analyzeSpeechRuns(sound([['tone', 0.5], ['quiet', 0.08], ['tone', 0.5]]), RATE);
  assert.equal(dip.length, 1, 'a dip inside a word is not a pause');
  near(dip[0].end, 1.08);
});

test('a click is not speech', () => {
  const runs = analyzeSpeechRuns(sound([['quiet', 0.5], ['tone', 0.03], ['quiet', 0.5], ['tone', 0.8]]), RATE);
  assert.equal(runs.length, 1);
  near(runs[0].start, 1.03);
});

test('a quiet voice and a loud one are found alike, and a hiss is not speech', () => {
  for (const peak of [0.03, 0.3, 0.9]) {
    const runs = analyzeSpeechRuns(sound([['quiet', 0.4], ['tone', 1.0, peak], ['quiet', 0.4]]), RATE);
    assert.equal(runs.length, 1, 'peak ' + peak);
    near(runs[0].start, 0.4, 'peak ' + peak); near(runs[0].end, 1.4, 'peak ' + peak);
  }
  const withHiss = analyzeSpeechRuns(sound([['noise', 0.6, 0.01], ['tone', 1.0, 0.4], ['noise', 0.6, 0.01]]), RATE);
  assert.equal(withHiss.length, 1, 'the hiss before and after is not speech');
  near(withHiss[0].start, 0.6); near(withHiss[0].end, 1.6);
});

test('a silent clip, a clip of only a faint hiss, and a clip that is mostly silence', () => {
  assert.deepEqual(analyzeSpeechRuns(sound([['quiet', 2]]), RATE), []);
  assert.deepEqual(analyzeSpeechRuns(sound([['noise', 2, 0.002]]), RATE), []);
  const rare = analyzeSpeechRuns(sound([['quiet', 10], ['tone', 0.4], ['quiet', 5]]), RATE);
  assert.equal(rare.length, 1, 'a short word in a long silence is still found');
  near(rare[0].start, 10); near(rare[0].end, 10.4);
});

test('samples and rates that cannot be analysed give no runs and never throw', () => {
  const tone = sound([['tone', 1]]);
  for (const rate of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) assert.deepEqual(analyzeSpeechRuns(tone, rate), [], String(rate));
  assert.deepEqual(analyzeSpeechRuns(new Float32Array(0), RATE), []);
  const broken = sound([['quiet', 0.3], ['tone', 0.6], ['quiet', 0.3]]);
  broken[8000] = Number.NaN; broken[9000] = Number.POSITIVE_INFINITY;
  assert.equal(analyzeSpeechRuns(broken, RATE).length, 1);
});

test('a clip with hundreds of short pauses has them closed until the list is small', () => {
  const parts: Part[] = [];
  for (let i = 0; i < 700; i += 1) parts.push(['tone', 0.08], ['quiet', 0.13]);
  const runs = analyzeSpeechRuns(sound(parts, 8000), 8000);
  assert.ok(runs.length > 0 && runs.length <= MAX_RUNS, String(runs.length));
});

test('runs saved with a clip are cleaned: finite, in order, inside the clip, joined and never shrunk by a run inside another', () => {
  assert.deepEqual(tidyRuns([{ start: 2, end: 3 }, { start: 0.5, end: 1.5 }, { start: 0.6, end: 0.9 }, { start: Number.NaN, end: 4 }, null, { start: 5, end: 5 }]), [{ start: 0.5, end: 1.5 }, { start: 2, end: 3 }]);
  assert.deepEqual(tidyRuns([{ start: 0, end: 5 }, { start: 1, end: 2 }]), [{ start: 0, end: 5 }]);
  assert.deepEqual(tidyRuns([{ start: 0, end: 10 }], 4), [{ start: 0, end: 4 }]);
  assert.deepEqual(tidyRuns([{ start: 0, end: 1 }, { start: 1.05, end: 2 }]), [{ start: 0, end: 2 }], 'a gap under 120 ms is closed');
  assert.deepEqual(tidyRuns('nothing'), []);
  assert.deepEqual(tidyRuns([{ start: -3, end: 1 }]), [{ start: 0, end: 1 }]);
  assert.deepEqual(tidyRuns([{ start: 0, end: Number.POSITIVE_INFINITY }], Number.NaN), [], 'an unbounded run is not a run');
});

test('where the speech starts and stops', () => {
  assert.deepEqual(speechSpan([{ start: 0.5, end: 1 }, { start: 2, end: 3.5 }]), { start: 0.5, end: 3.5 });
  assert.equal(speechSpan([]), null);
  assert.equal(speechSpan(undefined), null);
});
