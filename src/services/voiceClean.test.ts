import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanVoice, describeClean, findHum, integratedLoudness, peakOf } from './voiceClean.ts';

const RATE = 24000;

/** A voice-like sound: harmonics of a wandering fundamental with a syllable-rate envelope, in segments with pauses between. */
const speechLike = (segments: Array<['voice' | 'pause', number]>, options: { f0?: number; amplitude?: number; rate?: number } = {}): Float32Array => {
  const rate = options.rate ?? RATE;
  const f0 = options.f0 ?? 140;
  const amplitude = options.amplitude ?? 0.2;
  const total = segments.reduce((sum, [, seconds]) => sum + Math.round(seconds * rate), 0);
  const out = new Float32Array(total);
  let at = 0;
  let phase = 0;
  for (const [kind, seconds] of segments) {
    const length = Math.round(seconds * rate);
    for (let i = 0; i < length; i += 1) {
      if (kind === 'voice') {
        const t = (at + i) / rate;
        phase += (2 * Math.PI * (f0 + 0.1 * f0 * Math.sin(2 * Math.PI * 2 * t))) / rate;
        let value = 0;
        for (let k = 1; k <= 20; k += 1) value += Math.sin(k * phase) / k;
        out[at + i] = amplitude * value * (0.55 + 0.45 * Math.sin(2 * Math.PI * 4 * t));
      }
    }
    at += length;
  }
  return out;
};
const SENTENCES: Array<['voice' | 'pause', number]> = [['voice', 1.2], ['pause', 0.9], ['voice', 1.5], ['pause', 0.7], ['voice', 1]];
/** Adds a steady tone (and its harmonics) at a given amplitude. */
const addTones = (samples: Float32Array, rate: number, tones: Array<[number, number]>): Float32Array => {
  const out = samples.slice();
  for (const [hz, amplitude] of tones) for (let i = 0; i < out.length; i += 1) out[i] += amplitude * Math.sin((2 * Math.PI * hz * i) / rate + hz);
  return out;
};
const noise = (samples: Float32Array, amplitude: number): Float32Array => {
  const out = samples.slice();
  let seed = 11;
  for (let i = 0; i < out.length; i += 1) { seed = (seed * 1664525 + 1013904223) % 4294967296; out[i] += amplitude * (seed / 4294967296 - 0.5) * 2; }
  return out;
};
const sine = (hz: number, seconds: number, amplitude: number, rate = RATE): Float32Array => Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => amplitude * Math.sin((2 * Math.PI * hz * i) / rate));

/** The amplitude of one frequency in a stretch by a plain correlation with a Hann window: a measurement that shares no code with the cleaner's. */
const amplitudeAt = (samples: Float32Array, rate: number, hz: number, from = 0, to = samples.length): number => {
  let re = 0; let im = 0; let windowSum = 0;
  const n = to - from;
  for (let i = 0; i < n; i += 1) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    const angle = (2 * Math.PI * hz * (from + i)) / rate;
    re += samples[from + i] * w * Math.cos(angle);
    im += samples[from + i] * w * Math.sin(angle);
    windowSum += w;
  }
  return (2 * Math.hypot(re, im)) / windowSum;
};
const db = (value: number) => 20 * Math.log10(Math.max(value, 1e-12));
const rms = (samples: Float32Array, from = 0, to = samples.length) => { let sum = 0; for (let i = from; i < to; i += 1) sum += samples[i] * samples[i]; return Math.sqrt(sum / Math.max(1, to - from)); };
const near = (actual: number, expected: number, tolerance: number, message = '') => assert.ok(Math.abs(actual - expected) <= tolerance, `${message} ${actual} is not within ${tolerance} of ${expected}`);

test('loudness follows BS.1770: a 1 kHz sine at -23 dBFS RMS is about -23 LUFS, whatever the sample rate, and silence has none', () => {
  for (const rate of [16000, 24000, 44100, 48000, 96000]) near(integratedLoudness(sine(1000, 3, 0.1, rate), rate)!, -23, 0.15, String(rate)); // within 0.15 LU: the clip is brought to 48 kHz by linear interpolation for the measurement
  near(integratedLoudness(sine(1000, 3, 0.2, RATE), RATE)! - integratedLoudness(sine(1000, 3, 0.1, RATE), RATE)!, 6.02, 0.05, 'twice the amplitude is 6 dB more');
  assert.equal(integratedLoudness(new Float32Array(RATE * 3), RATE), null);
  assert.equal(integratedLoudness(new Float32Array(0), RATE), null);
  assert.equal(integratedLoudness(sine(1000, 1, 0.1), 0), null);
  // Silence around the sound is gated out: the loudness is the sound's.
  const padded = new Float32Array(RATE * 8); padded.set(sine(1000, 2, 0.1), RATE * 3);
  // The blocks that only partly cover the sound at its two edges are in the average, as the standard has it: a short sound reads a little lower.
  near(integratedLoudness(padded, RATE)!, -23, 0.8, 'gated');
  // A clip shorter than a block is measured whole.
  near(integratedLoudness(sine(1000, 0.2, 0.1), RATE)!, -23, 0.5, 'short');
});

test('rumble below the corner is taken out and the voice band is left alone', () => {
  const mixed = Float32Array.from(sine(1000, 3, 0.1), (v, i) => v + 0.1 * Math.sin((2 * Math.PI * 30 * i) / RATE) + 0.1 * Math.sin((2 * Math.PI * 200 * i) / RATE));
  const { samples, report } = cleanVoice(mixed, RATE, { hum: false, targetLufs: null });
  const lowBefore = db(amplitudeAt(mixed, RATE, 30)); const lowAfter = db(amplitudeAt(samples, RATE, 30));
  assert.ok(lowBefore - lowAfter >= 25, `30 Hz down ${lowBefore - lowAfter} dB`);
  near(db(amplitudeAt(samples, RATE, 1000)) - db(amplitudeAt(mixed, RATE, 1000)), 0, 0.1, '1 kHz');
  near(db(amplitudeAt(samples, RATE, 200)) - db(amplitudeAt(mixed, RATE, 200)), 0, 0.3, '200 Hz');
  assert.equal(report.highPassHz, 80);
  assert.ok(report.rumbleDb !== null && report.rumbleDb > -20, 'a third of the energy was rumble: ' + report.rumbleDb);
  assert.match(report.notes.join(' '), /low rumble/);
  assert.equal(cleanVoice(mixed, RATE, { hum: false, targetLufs: null, highPassHz: 0 }).report.highPassHz, 0, 'the high-pass can be turned off');
});

test('mains hum is found in the pauses and notched out, and the voice is left alone', () => {
  const clean = speechLike(SENTENCES);
  const humming = noise(addTones(clean, RATE, [[50, 0.012], [100, 0.01], [150, 0.008]]), 0.0008);
  const found = findHum(humming, RATE);
  assert.deepEqual(found.lines.map((line) => line.frequency), [50, 100, 150]);
  assert.equal(found.mains, 50);
  assert.ok(found.lines.every((line) => line.aboveBackgroundDb >= 15));
  const { samples, report } = cleanVoice(humming, RATE, { targetLufs: null });
  assert.equal(report.mains, 50);
  // In the first pause (1.2 s to 2.1 s) the hum is a tone at -38 dBFS; afterwards it is far below.
  const pause = [Math.round(1.3 * RATE), Math.round(2.0 * RATE)] as const;
  for (const hz of [50, 100, 150]) {
    const reduction = db(amplitudeAt(humming, RATE, hz, ...pause)) - db(amplitudeAt(samples, RATE, hz, ...pause));
    assert.ok(reduction >= 20, `${hz} Hz down only ${reduction} dB`);
  }
  // The voice: the first voiced stretch keeps its level to within a dB.
  const voice = [Math.round(0.1 * RATE), Math.round(1.1 * RATE)] as const;
  // A notch at 150 Hz touches a voice whose fundamental wanders through it (this one, 126 to 154 Hz): a dB is the most that costs.
  near(db(rms(samples, ...voice)) - db(rms(humming, ...voice)), 0, 1.2, 'voice level');
  assert.match(report.notes.join(' '), /Hum at 50 Hz, 100 Hz, 150 Hz was notched out/);
  assert.match(describeClean(report), /50 Hz hum notched \(3 lines\)/);
});

test('60 Hz hum is told from 50 Hz hum', () => {
  const humming = noise(addTones(speechLike(SENTENCES), RATE, [[60, 0.012], [120, 0.01], [180, 0.008]]), 0.0008);
  const found = findHum(humming, RATE);
  assert.deepEqual(found.lines.map((line) => line.frequency), [60, 120, 180]);
  assert.equal(found.mains, 60);
  assert.match(describeClean(cleanVoice(humming, RATE, { targetLufs: null }).report), /60 Hz hum notched/);
});

test('a voice whose harmonics fall on 100, 120 or 150 Hz is not taken for hum, because hum is looked for only in the quiet', () => {
  for (const f0 of [100, 120, 150]) {
    const voice = noise(speechLike(SENTENCES, { f0 }), 0.0008);
    assert.deepEqual(findHum(voice, RATE).lines, [], `f0 ${f0}`);
  }
  // Continuous speech with no pause leaves nothing to look in: nothing is claimed, and the reason is said.
  const continuous = noise(speechLike([['voice', 4]], { f0: 120 }), 0.0008);
  const result = findHum(continuous, RATE);
  assert.deepEqual(result.lines, []);
  assert.match(String(result.note), /No pause of 0\.4 s/);
  assert.match(cleanVoice(continuous, RATE, { targetLufs: null }).report.notes.join(' '), /No pause of 0\.4 s/);
});

test('the level is brought to the target, never raised past the ceiling or by more than 12 dB, and never lowered for the ceiling', () => {
  const base = noise(speechLike(SENTENCES, { amplitude: 0.05 }), 0.0005);
  const quiet = integratedLoudness(base, RATE)!;
  const result = cleanVoice(base, RATE, { hum: false });
  assert.ok(Math.abs(result.report.after.lufs! - -16) < 0.4 || result.report.limited, JSON.stringify(result.report));
  assert.ok(result.report.gainDb > 0 && result.report.gainDb <= 12);
  assert.ok(peakOf(result.samples) <= 10 ** (-1 / 20) + 1e-6, 'under the ceiling');
  near(result.report.before.lufs!, quiet, 0.1);
  // A loud clip is turned down to the target.
  const loud = cleanVoice(noise(speechLike(SENTENCES, { amplitude: 0.35 }), 0.0005), RATE, { hum: false, targetLufs: -23 });
  assert.ok(loud.report.gainDb < 0 || loud.report.after.lufs! <= loud.report.before.lufs!);
  // Far too quiet: the boost stops at 12 dB and says why.
  const faint = cleanVoice(speechLike(SENTENCES, { amplitude: 0.002 }), RATE, { hum: false });
  assert.equal(faint.report.gainDb, 12);
  assert.equal(faint.report.limited, true);
  assert.match(faint.report.notes.join(' '), /raised by 12 dB at most/);
  // A clip with a high peak and a low loudness is raised only as far as the ceiling allows, and a clip already over it is not turned down.
  const peaky = new Float32Array(RATE * 4); peaky.set(sine(1000, 3, 0.02), 0); peaky[RATE * 3 + 100] = 0.95;
  const held = cleanVoice(peaky, RATE, { hum: false, highPassHz: 0 });
  assert.ok(held.report.limited);
  assert.ok(held.report.gainDb >= 0);
  assert.ok(peakOf(held.samples) <= 0.95 + 1e-6, 'a clip over the ceiling is never made louder');
  // Level off: the level is untouched.
  const kept = cleanVoice(base, RATE, { hum: false, targetLufs: null });
  assert.equal(kept.report.gainDb, 0);
});

test('a silent clip, samples that are not numbers and a rate that is not a rate are handled, and the input is never changed', () => {
  const silent = cleanVoice(new Float32Array(RATE), RATE);
  assert.equal(silent.report.gainDb, 0);
  assert.match(silent.report.notes[0], /no sound to clean/);
  assert.equal(silent.samples.length, RATE);
  const broken = speechLike(SENTENCES); broken[500] = Number.NaN; broken[900] = Number.POSITIVE_INFINITY;
  const out = cleanVoice(broken, RATE).samples;
  assert.ok(out.every(Number.isFinite), 'nothing that is not a number comes out');
  const original = speechLike(SENTENCES);
  const copy = original.slice();
  cleanVoice(original, RATE);
  assert.deepEqual(original, copy);
  assert.equal(cleanVoice(new Float32Array(0), RATE).samples.length, 0);
  assert.equal(cleanVoice(sine(1000, 1, 0.1), 0).report.gainDb, 0);
  assert.deepEqual(findHum(sine(1000, 1, 0.1), 500).lines, []);
});

test('a long recording is cleaned in a moment', () => {
  const rate = 48000;
  const long = noise(addTones(speechLike([['voice', 8], ['pause', 20], ['voice', 8], ['pause', 20], ['voice', 4]], { rate }), rate, [[50, 0.01], [100, 0.008]]), 0.0008);
  const started = performance.now();
  const { report } = cleanVoice(long, rate);
  assert.ok(performance.now() - started < 6000, `took ${Math.round(performance.now() - started)} ms`);
  assert.deepEqual(report.hum.map((line) => line.frequency), [50, 100]);
});

test('the hum search gives the lines and levels it gave when every tone measurement made its own window (APP-209)', () => {
  // These numbers were measured with the code before the Hann window was made once for the whole search; making it faster must not move them.
  const at50 = noise(addTones(speechLike(SENTENCES), RATE, [[50, 0.0125], [100, 0.01]]), 0.0006);
  assert.deepEqual(findHum(at50, RATE), { lines: [{ frequency: 50, aboveBackgroundDb: 57.4 }, { frequency: 100, aboveBackgroundDb: 56.7 }], mains: 50 });
  const at60 = noise(addTones(speechLike(SENTENCES), RATE, [[60, 0.0125], [120, 0.01], [180, 0.006]]), 0.0006);
  assert.deepEqual(findHum(at60, RATE), { lines: [{ frequency: 60, aboveBackgroundDb: 56.3 }, { frequency: 120, aboveBackgroundDb: 56.2 }, { frequency: 180, aboveBackgroundDb: 56.6 }], mains: 60 });
});

test('hum is found when the pauses are full of low rumble', () => {
  const rumbly = noise(addTones(speechLike(SENTENCES), RATE, [[50, 0.0125], [100, 0.01], [25, 0.04]]), 0.0006);
  assert.deepEqual(findHum(rumbly, RATE).lines.map((line) => line.frequency), [50, 100], 'a rumble at -31 dBFS in the pause does not hide the hum');
});

test('samples that are not numbers never come out, even when the rate cannot be used', () => {
  const broken = Float32Array.from({ length: 4000 }, (_, i) => (i % 7 === 0 ? Number.NaN : i % 11 === 0 ? Number.POSITIVE_INFINITY : 0.3 * Math.sin(i / 5)));
  for (const rate of [Number.NaN, -1, 0, RATE]) {
    const out = cleanVoice(broken, rate);
    assert.ok(Array.from(out.samples).every(Number.isFinite), String(rate));
    assert.equal(out.samples.length, broken.length);
  }
});

test('the sentence for people says what was found, and when the level was held back', () => {
  const faint = cleanVoice(speechLike(SENTENCES, { amplitude: 0.002 }), RATE, { hum: false });
  assert.match(describeClean(faint.report), /^rumble below 80 Hz removed, no hum found, level -?\d+(\.\d)? to -?\d+(\.\d)? LUFS \(held back by the peak ceiling or the 12 dB limit\)\.$/);
  assert.equal(describeClean(cleanVoice(speechLike(SENTENCES), RATE, { hum: false, targetLufs: null, highPassHz: 0 }).report), 'no hum found.');
});
