// Joins pieces of speech and silence into one clip: a [pause] is real silence, and a long text spoken in pieces
// sounds like one take. Defaults follow what the voice projects read in 2026-11 do when they stitch (see
// future-improve/voice-repos-research.md, C8): quiet ends trimmed to a little air, a few milliseconds of fade at every join.
// Pure code on samples (Float32 mono, -1..1): no browser, so it runs under node's test runner.
import { encodeWav16, resampleLinear } from './voiceSample.ts';
import type { TimedWord } from './voiceTiming.ts';

export const JOIN_RULES = {
  /** A piece of speech is trimmed where it is quieter than this at its start and end. */
  trimDb: -50,
  frameSeconds: 0.005,
  /** Kept on each side of the speech after trimming, so a word never starts or ends abruptly. */
  airSeconds: 0.04,
  fadeSeconds: 0.008,
  /** Rate of a clip that is only silence. */
  silenceRate: 24000,
} as const;

const round = (value: number) => Math.round(value * 1000) / 1000;

/** Cuts the quiet start and end of a piece of speech (keeping a little air). A piece with nothing above the level stays whole. */
export const trimSilence = (samples: Float32Array, rate: number, options: { thresholdDb?: number; airSeconds?: number } = {}): { samples: Float32Array; lead: number; trail: number } => {
  const threshold = 10 ** ((options.thresholdDb ?? JOIN_RULES.trimDb) / 20);
  const frame = Math.max(1, Math.round(rate * JOIN_RULES.frameSeconds));
  const frames = Math.ceil(samples.length / frame);
  let first = -1;
  let last = -1;
  for (let f = 0; f < frames; f += 1) {
    const from = f * frame;
    const to = Math.min(samples.length, from + frame);
    let sum = 0;
    for (let i = from; i < to; i += 1) sum += samples[i] * samples[i];
    if (Math.sqrt(sum / Math.max(1, to - from)) >= threshold) {
      if (first < 0) first = f;
      last = f;
    }
  }
  if (first < 0) return { samples: samples.slice(), lead: 0, trail: 0 };
  const air = Math.round(rate * (options.airSeconds ?? JOIN_RULES.airSeconds));
  const start = Math.max(0, first * frame - air);
  const end = Math.min(samples.length, (last + 1) * frame + air);
  return { samples: samples.slice(start, end), lead: start / rate, trail: (samples.length - end) / rate };
};

/** A copy with a short fade in and out, so a join never clicks. */
export const fadeEnds = (samples: Float32Array, rate: number, seconds: number = JOIN_RULES.fadeSeconds): Float32Array => {
  const out = samples.slice();
  const length = Math.min(Math.floor(out.length / 2), Math.round(rate * seconds));
  for (let i = 0; i < length; i += 1) {
    const gain = i / length;
    out[i] *= gain;
    out[out.length - 1 - i] *= gain;
  }
  return out;
};

export const makeSilence = (rate: number, seconds: number): Float32Array => new Float32Array(Math.max(0, Math.round(rate * seconds)));

export type JoinSpeech = { kind: 'speech'; samples: Float32Array; rate: number; piece: number; words?: TimedWord[] };
export type JoinSilence = { kind: 'silence'; seconds: number };
export type JoinPart = JoinSpeech | JoinSilence;

export type JoinResult = {
  samples: Float32Array;
  rate: number;
  seconds: number;
  /** The words of each piece (the piece number is the one given with the speech), with times in the joined clip. */
  pieceWords: Map<number, TimedWord[]>;
  /** True when every piece of speech came with its word times. */
  timed: boolean;
};

/**
 * Joins the parts in order. Every piece of speech is trimmed to a little air, faded at both ends and, when its rate
 * differs, resampled to the rate of the first piece. A silence is exactly as long as asked. Word times move with their piece.
 */
export const joinParts = (parts: JoinPart[], options: { rate?: number } = {}): JoinResult => {
  const firstSpeech = parts.find((part): part is JoinSpeech => part.kind === 'speech');
  const rate = options.rate ?? firstSpeech?.rate ?? JOIN_RULES.silenceRate;
  const chunks: Float32Array[] = [];
  const pieceWords = new Map<number, TimedWord[]>();
  let length = 0;
  let timed = Boolean(firstSpeech);
  for (const part of parts) {
    if (part.kind === 'silence') {
      const silence = makeSilence(rate, part.seconds);
      chunks.push(silence);
      length += silence.length;
      continue;
    }
    const resampled = part.rate === rate ? part.samples : resampleLinear(part.samples, part.rate, rate);
    const trimmed = trimSilence(resampled, rate);
    const faded = fadeEnds(trimmed.samples, rate);
    const offset = length / rate;
    if (part.words?.length) {
      const shifted = part.words.map((word) => ({
        ...word,
        start: round(Math.max(0, word.start - trimmed.lead) + offset),
        end: round(Math.max(0, word.end - trimmed.lead) + offset),
      }));
      pieceWords.set(part.piece, [...(pieceWords.get(part.piece) || []), ...shifted]);
    } else {
      timed = false;
    }
    chunks.push(faded);
    length += faded.length;
  }
  const samples = new Float32Array(length);
  let at = 0;
  for (const chunk of chunks) { samples.set(chunk, at); at += chunk.length; }
  return { samples, rate, seconds: length / rate, pieceWords, timed };
};

/** A clip of nothing but silence, as WAV bytes. */
export const silenceWav = (seconds: number, rate: number = JOIN_RULES.silenceRate): Uint8Array => encodeWav16(makeSilence(rate, seconds), rate);
