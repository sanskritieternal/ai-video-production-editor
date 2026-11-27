// Getting sound ready for the offline speaker tools (research B4 and D8): a stretch of speech for a fingerprint, and a recording at the rate
// the diarization wants. Pure code, so it runs under node's test runner.
import { analyzeSpeechRuns, speechSpan } from './voiceSpeechMap.ts';

/** The rate the speaker models work at. A recording is brought to it before it is sent, which also makes it a third of the size. */
export const SPEAKER_RATE = 16000;

/** Linear resampling: enough for sound that is only going to be analysed, never played. */
export const resampleLinear = (samples: Float32Array, from: number, to: number): Float32Array => {
  if (!(from > 0) || !(to > 0) || from === to || !samples.length) return samples;
  const count = Math.floor((samples.length * to) / from);
  const out = new Float32Array(count);
  const last = samples.length - 1;
  for (let i = 0; i < count; i += 1) {
    const x = (i * from) / to;
    const i0 = Math.min(last, Math.floor(x));
    const fraction = x - i0;
    out[i] = samples[i0] * (1 - fraction) + samples[Math.min(last, i0 + 1)] * fraction;
  }
  return out;
};

/** The longest a stretch is when a voice is fingerprinted: a few seconds say who it is, more only costs time. */
export const FINGERPRINT_SECONDS = 20;

/**
 * The part of a clip that is speech, for a fingerprint: from where the speech starts to where it stops, at most `maxSeconds` of it.
 * A clip where no speech is found is used whole (and the fingerprint will say so by being unreliable).
 */
export const stretchForFingerprint = (samples: Float32Array, rate: number, maxSeconds: number = FINGERPRINT_SECONDS): { samples: Float32Array; seconds: number } => {
  if (!samples.length || !(rate > 0)) return { samples: new Float32Array(0), seconds: 0 };
  const span = speechSpan(analyzeSpeechRuns(samples, rate));
  const from = span ? Math.max(0, Math.floor(span.start * rate)) : 0;
  const to = span ? Math.min(samples.length, Math.ceil(span.end * rate)) : samples.length;
  const capped = Math.min(to, from + Math.floor(maxSeconds * rate));
  const part = samples.slice(from, Math.max(from, capped));
  return { samples: part, seconds: part.length / rate };
};

/** A range of a recording in seconds, as samples (clamped to the recording). */
export const cutSamples = (samples: Float32Array, rate: number, start: number, end: number): Float32Array => {
  const from = Math.max(0, Math.min(samples.length, Math.floor(start * rate)));
  const to = Math.max(from, Math.min(samples.length, Math.ceil(end * rate)));
  return samples.slice(from, to);
};
