import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_RATE, SAMPLE_RULES, SAMPLE_TIPS, analyzeSample, encodeWav16, joinSamples, prepareReference, resampleLinear, speechLevelDb, tidySample, totalAdvice,
} from './voiceSample.ts';

const RATE = SAMPLE_RATE;
const db = (x: number) => 20 * Math.log10(x);

/** A steady tone. */
const tone = (seconds: number, amplitude = 0.3, frequency = 220, rate = RATE) => {
  const out = new Float32Array(Math.round(seconds * rate));
  for (let i = 0; i < out.length; i += 1) out[i] = amplitude * Math.sin((2 * Math.PI * frequency * i) / rate);
  return out;
};
/** Silence. */
const silence = (seconds: number, rate = RATE) => new Float32Array(Math.round(seconds * rate));
const concat = (...parts: Float32Array[]) => { const out = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0)); let at = 0; for (const part of parts) { out.set(part, at); at += part.length; } return out; };
/** Speech-like: bursts of tone with short pauses, as words and breaths. */
const speechLike = (seconds: number, amplitude = 0.3, rate = RATE) => {
  const parts: Float32Array[] = [];
  let total = 0;
  while (total < seconds) { parts.push(tone(0.35, amplitude, 180 + (parts.length % 3) * 40, rate), silence(0.12, rate)); total += 0.47; }
  return concat(...parts).slice(0, Math.round(seconds * rate));
};
/** Deterministic noise. */
const noise = (seconds: number, amplitude: number, rate = RATE) => {
  let state = 12345;
  const out = new Float32Array(Math.round(seconds * rate));
  for (let i = 0; i < out.length; i += 1) { state = (state * 1664525 + 1013904223) >>> 0; out[i] = amplitude * ((state / 0xffffffff) * 2 - 1); }
  return out;
};
const add = (a: Float32Array, b: Float32Array) => { const out = a.slice(); for (let i = 0; i < out.length; i += 1) out[i] += b[i] || 0; return out; };
const peakOf = (samples: Float32Array) => samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);

test('a clean voice clip passes with no advice', () => {
  const analysis = analyzeSample(speechLike(8), RATE);
  assert.deepEqual(analysis.problems, []);
  assert.equal(analysis.refuse, null);
  assert.ok(analysis.seconds > 7.9 && analysis.seconds <= 8);
  assert.ok(analysis.speechRatio > 0.6);
  assert.ok(analysis.snrDb > 30);
});

test('too short, too long and silent clips are refused with a reason', () => {
  assert.equal(analyzeSample(speechLike(0.5), RATE).refuse, 'too-short');
  assert.equal(analyzeSample(speechLike(61), RATE).refuse, 'too-long');
  const nothing = analyzeSample(silence(5), RATE);
  assert.equal(nothing.refuse, 'silent');
  assert.deepEqual(nothing.problems, ['silent'], 'a silent clip gets no other advice');
  assert.equal(analyzeSample(noise(5, 0.0005), RATE).refuse, 'silent');
  assert.ok(analyzeSample(speechLike(0.5), RATE).tips[0].includes('at least 1 second'));
});

test('clipping, quiet voices, background noise and little speech are advice, not refusals', () => {
  const hot = speechLike(6, 1.5).map((value) => Math.max(-1, Math.min(1, value)));
  const clipped = analyzeSample(hot, RATE);
  assert.ok(clipped.problems.includes('clipping'));
  assert.equal(clipped.refuse, null);

  const quiet = analyzeSample(speechLike(6, 0.01), RATE);
  assert.ok(quiet.problems.includes('quiet'));
  assert.equal(quiet.refuse, null);

  // Background as loud as the voice: no gap between loud and quiet.
  const steady = analyzeSample(add(speechLike(6, 0.2), noise(6, 0.2)), RATE);
  assert.ok(steady.problems.includes('noisy'), JSON.stringify(steady));

  const mostlyQuiet = analyzeSample(concat(tone(1.2, 0.3), silence(6)), RATE);
  assert.ok(mostlyQuiet.problems.includes('little-speech'));
  for (const problem of ['clipping', 'quiet', 'noisy', 'little-speech'] as const) assert.ok(SAMPLE_TIPS[problem].length > 20);
});

test('resampling keeps length and pitch', () => {
  const at48 = tone(1, 0.3, 300, 48000);
  const at24 = resampleLinear(at48, 48000, 24000);
  assert.equal(at24.length, 24000);
  let crossings = 0;
  for (let i = 1; i < at24.length; i += 1) if (at24[i - 1] < 0 && at24[i] >= 0) crossings += 1;
  assert.ok(Math.abs(crossings - 300) <= 2, `crossings ${crossings}`);
  assert.deepEqual([...resampleLinear(tone(0.1), RATE, RATE)], [...tone(0.1)]);
});

test('tidy removes an offset, trims quiet ends with a little air, and never makes a clip louder', () => {
  const body = speechLike(3, 0.2);
  const padded = concat(silence(1), body, silence(1)).map((value) => value + 0.05);
  const tidy = tidySample(padded, RATE);
  const mean = tidy.reduce((sum, value) => sum + value, 0) / tidy.length;
  assert.ok(Math.abs(mean) < 0.005, `offset left: ${mean}`);
  // The two seconds of silence are gone except for about 0.15 s of air at each end.
  const seconds = tidy.length / RATE;
  assert.ok(seconds > 3 && seconds < 3 + 2 * 0.2 + 0.1, `length ${seconds}`);
  assert.ok(peakOf(tidy) <= peakOf(padded), 'no boost');
  // A quiet clip is not made louder: it is only shifted and trimmed, so its peak stays within a hair of what it was.
  const quiet = speechLike(3, 0.02);
  assert.ok(peakOf(tidySample(quiet, RATE)) <= peakOf(quiet) * 1.02);
  assert.ok(peakOf(tidySample(quiet, RATE)) >= peakOf(quiet) * 0.9, 'and not made quieter either');
});

test('a hot peak is lowered to the ceiling, only that', () => {
  const hot = concat(silence(0.3), tone(2, 1.0), silence(0.3));
  const tidy = tidySample(hot, RATE);
  assert.ok(peakOf(tidy) <= 10 ** (SAMPLE_RULES.peakCeilingDb / 20) + 1e-4);
  assert.ok(peakOf(tidy) > 0.97);
  // A clip with nothing above the threshold is returned for analyze to refuse.
  assert.ok(tidySample(silence(2), RATE).length === silence(2).length);
});

test('joining brings clips toward the middle loudness, adds gaps, and keeps peaks under the ceiling', () => {
  const soft = speechLike(4, 0.05);
  const medium = speechLike(4, 0.15);
  const loud = speechLike(4, 0.45);
  const joined = joinSamples([soft, medium, loud], RATE);
  assert.equal(joined.length, soft.length + medium.length + loud.length + 2 * Math.round(RATE * SAMPLE_RULES.joinGapSeconds));
  const part = (index: number) => joined.slice(index * (4 * RATE + Math.round(RATE * 0.3)), index * (4 * RATE + Math.round(RATE * 0.3)) + 4 * RATE);
  const levels = [0, 1, 2].map((index) => speechLevelDb(part(index), RATE));
  assert.ok(Math.max(...levels) - Math.min(...levels) < 1.5, `levels ${levels.join(', ')}`);
  assert.ok(peakOf(joined) <= 10 ** (SAMPLE_RULES.peakCeilingDb / 20) + 1e-4);
  // The gap is silent.
  const gapStart = 4 * RATE + 10;
  assert.equal(joined[gapStart], 0);
  assert.equal(joinSamples([], RATE).length, 0);
  assert.equal(joinSamples([soft], RATE).length, soft.length);
});

test('levelling never moves a clip more than 12 dB, even when the clips are far apart', () => {
  const whisper = speechLike(3, 0.002);
  const shout = speechLike(3, 0.6);
  const joined = joinSamples([whisper, shout, shout], RATE);
  const first = joined.slice(0, 3 * RATE);
  const moved = speechLevelDb(first, RATE) - speechLevelDb(whisper, RATE);
  assert.ok(moved <= SAMPLE_RULES.maxLevelMoveDb + 0.1, `moved ${moved}`);
});

test('WAV output is 16-bit mono at the given rate and holds the samples', () => {
  const wav = encodeWav16(Float32Array.from([0, 0.5, -0.5, 1, -1, 2]), RATE);
  const view = new DataView(wav.buffer);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...wav.slice(8, 12)), 'WAVE');
  assert.equal(view.getUint16(20, true), 1);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), RATE);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), 12);
  assert.equal(wav.length, 44 + 12);
  assert.equal(view.getInt16(44 + 2, true), Math.round(0.5 * 32767));
  assert.equal(view.getInt16(44 + 4, true), Math.round(-0.5 * 32768));
  assert.equal(view.getInt16(44 + 10, true), 32767, 'values over 1 are clamped');
});

test('prepareReference tidies, levels and joins clips into one 24 kHz file, with advice on the total', () => {
  const clips = [
    { name: 'a.wav', samples: concat(silence(0.5, 44100), speechLike(6, 0.1, 44100), silence(0.5, 44100)), rate: 44100 },
    { name: 'b.wav', samples: speechLike(5, 0.4), rate: RATE },
  ];
  const prepared = prepareReference(clips);
  assert.equal(prepared.ok, true, prepared.error);
  assert.equal(prepared.rate, RATE);
  assert.equal(prepared.clips.length, 2);
  assert.ok(prepared.seconds > 10 && prepared.seconds < 12.5, `seconds ${prepared.seconds}`);
  assert.equal(new DataView(prepared.wav!.buffer).getUint32(24, true), RATE);
  assert.match(prepared.advice || '', /will work; 30 or more/);
  assert.equal(prepared.wav!.length, 44 + prepared.samples!.length * 2);
});

test('prepareReference stops with a message naming the clip, and refuses too much audio', () => {
  const silent = prepareReference([{ name: 'quiet.wav', samples: silence(4), rate: RATE }]);
  assert.equal(silent.ok, false);
  assert.match(silent.error!, /"quiet\.wav": Nothing can be heard/);
  const short = prepareReference([{ name: 'a.wav', samples: speechLike(8), rate: RATE }, { name: 'tiny.wav', samples: speechLike(0.4), rate: RATE }]);
  assert.match(short.error!, /"tiny\.wav": Too short/);
  assert.equal(prepareReference([]).ok, false);
  // 3 x 40 s is over the 90 s total.
  const long = prepareReference([0, 1, 2].map((index) => ({ name: `c${index}.wav`, samples: speechLike(40), rate: RATE })));
  assert.equal(long.ok, false);
  assert.match(long.error!, /more than the 90 that help/);
  assert.equal(long.wav, undefined);
  // A clip that only has a short voice between long silences can be too short after tidying.
  const trimmed = prepareReference([{ name: 'edge.wav', samples: concat(silence(2), tone(0.2, 0.3), silence(2)), rate: RATE }]);
  assert.equal(trimmed.ok, false);
  assert.match(trimmed.error!, /once its quiet ends are trimmed/);
});

test('total length advice', () => {
  assert.equal(totalAdvice(0), null);
  assert.match(totalAdvice(5)!, /short/);
  assert.match(totalAdvice(20)!, /will work/);
  assert.equal(totalAdvice(45), null);
  assert.match(totalAdvice(120)!, /more than the 90/);
  assert.ok(db(0.5) < 0);
});

test('pieces are cut out of a decoded clip by seconds, kept in order, and empty ones are left out', async () => {
  const { sliceRanges } = await import('./voiceSample.ts');
  const whole = { name: 'clip', rate: 10, samples: Float32Array.from({ length: 100 }, (_, i) => i) };
  const pieces = sliceRanges(whole, [{ start: 1, end: 2.5, name: 'a' }, { start: 9, end: 12, name: 'b' }, { start: 20, end: 21, name: 'gone' }, { start: 3, end: 3, name: 'empty' }]);
  assert.deepEqual(pieces.map((piece) => [piece.name, piece.samples.length, piece.samples[0], piece.rate]), [['a', 15, 10, 10], ['b', 10, 90, 10]]);
});

test('resampling with a rate that is not a positive number returns the samples as they are', () => {
  const samples = Float32Array.from([0.1, 0.2, 0.3]);
  for (const [from, to] of [[0, 24000], [24000, 0], [Number.NaN, 24000], [24000, Number.POSITIVE_INFINITY], [-1, 24000]]) {
    assert.deepEqual(Array.from(resampleLinear(samples, from, to)), [0.1, 0.2, 0.3].map((value) => Math.fround(value)), from + ' to ' + to);
  }
});

test('reference samples can be cleaned before they are joined, and what was done is reported for each clip', () => {
  const rate = 24000;
  const speechy = (hum: boolean) => {
    const out = new Float32Array(rate * 12);
    for (let i = 0; i < out.length; i += 1) {
      const t = i / rate;
      const voiced = (t % 3) < 2.2;
      out[i] = (voiced ? 0.25 * Math.sin(2 * Math.PI * 160 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 3 * t)) + 0.1 * Math.sin(2 * Math.PI * 1200 * t) : 0)
        + (hum ? 0.012 * Math.sin(2 * Math.PI * 50 * t) + 0.01 * Math.sin(2 * Math.PI * 100 * t) + 0.03 * Math.sin(2 * Math.PI * 25 * t) : 0);
    }
    return out;
  };
  const plain = prepareReference([{ name: 'a.wav', samples: speechy(true), rate }], {});
  assert.equal(plain.ok, true);
  assert.equal(plain.cleanedNotes, undefined, 'not asked for, not done');
  const cleaned = prepareReference([{ name: 'a.wav', samples: speechy(true), rate }, { name: 'b.wav', samples: speechy(false), rate }], { clean: true });
  assert.equal(cleaned.ok, true);
  assert.equal(cleaned.cleanedNotes?.length, 2);
  assert.match(String(cleaned.clips[0].cleaned), /^a\.wav: rumble below 80 Hz removed, 50 Hz hum notched/);
  assert.match(String(cleaned.clips[1].cleaned), /^b\.wav: rumble below 80 Hz removed, no hum found/);
});
