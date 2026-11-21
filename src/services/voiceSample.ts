// Voice samples for a character: check a clip, tidy it, and join several into one reference file.
// The rules come from what the voice projects read in 2026-11 do before they clone (see
// future-improve/voice-repos-research.md, B1 and B2): a clip is 1–60 s, all clips together at most 90 s, a nearly
// silent clip is refused, tidying never makes a clip louder or changes its tone, clips are brought to the same
// loudness and joined with a short gap, and a joined file gets a new name each time so no cache replays an old one.
// Pure code on samples (Float32 mono, -1..1): no browser, so it runs under node's test runner.
import { cleanVoice, describeClean } from './voiceClean.ts';

export const SAMPLE_RATE = 24000;

export const SAMPLE_RULES = {
  /** A clip shorter than this is refused. */
  minSeconds: 1,
  /** A clip longer than this is refused: trim it to the best part. */
  maxSeconds: 60,
  /** All clips together; more than this does not help a clone ("past that, models stop listening"). */
  maxTotalSeconds: 90,
  /** Overall level below this means nothing is there. */
  silentDb: -50,
  /** Tidying cuts the start and end where the clip is quieter than this, and keeps a little air. */
  tidyTrimDb: -45,
  tidyPadSeconds: 0.15,
  /** Tidying only ever lowers a hot peak to this; it never makes a clip louder. */
  peakCeilingDb: -0.2,
  /** Silence between joined clips. */
  joinGapSeconds: 0.3,
  /** Levelling never moves a clip more than this many dB. */
  maxLevelMoveDb: 12,
  /** A good total, shown as advice. */
  goodTotalSeconds: 30,
} as const;

export type SampleProblem = 'too-short' | 'too-long' | 'silent' | 'clipping' | 'quiet' | 'noisy' | 'little-speech';

export type SampleAnalysis = {
  seconds: number;
  peakDb: number;
  rmsDb: number;
  noiseFloorDb: number;
  /** Difference between loud and quiet parts: low means the background is as loud as the voice. */
  snrDb: number;
  clippedRatio: number;
  /** Share of the clip that is clearly above the background. */
  speechRatio: number;
  problems: SampleProblem[];
  /** A problem that makes the clip unusable (the others are advice). */
  refuse: SampleProblem | null;
  tips: string[];
};

const FRAME_SECONDS = 0.02;
const round = (value: number, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;
const toDb = (amplitude: number) => (amplitude > 1e-9 ? 20 * Math.log10(amplitude) : -180);
const fromDb = (db: number) => 10 ** (db / 20);

/** RMS level in dB of each frame of `seconds`. */
const frameLevels = (samples: Float32Array, rate: number, seconds = FRAME_SECONDS): number[] => {
  const size = Math.max(1, Math.round(rate * seconds));
  const levels: number[] = [];
  for (let start = 0; start + size <= samples.length; start += size) {
    let sum = 0;
    for (let i = start; i < start + size; i += 1) sum += samples[i] * samples[i];
    levels.push(toDb(Math.sqrt(sum / size)));
  }
  return levels;
};

const percentile = (sorted: number[], fraction: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(fraction * sorted.length))] : -180);

export const SAMPLE_TIPS: Record<SampleProblem, string> = {
  'too-short': `Too short: a clip needs at least ${SAMPLE_RULES.minSeconds} second.`,
  'too-long': `Too long: keep a clip under ${SAMPLE_RULES.maxSeconds} seconds. Cut it to the clearest part.`,
  silent: 'Nothing can be heard in this clip. Check that it has a voice and is not muted.',
  clipping: 'The loudest parts are cut off (clipped). Record a little further from the microphone or lower the input level.',
  quiet: 'The voice is very quiet. Move closer to the microphone.',
  noisy: 'The background is nearly as loud as the voice. A quieter room, or a clip without music, gives a better voice.',
  'little-speech': 'Little of this clip is speech. Use a part where the person talks.',
};

/** Checks one clip. */
export const analyzeSample = (samples: Float32Array, rate: number): SampleAnalysis => {
  const seconds = samples.length / rate;
  let peak = 0;
  let sum = 0;
  let clipped = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const value = Math.abs(samples[i]);
    if (value > peak) peak = value;
    sum += value * value;
    if (value >= 0.999) clipped += 1;
  }
  const rmsDb = samples.length ? toDb(Math.sqrt(sum / samples.length)) : -180;
  const levels = frameLevels(samples, rate).slice().sort((a, b) => a - b);
  const noiseFloorDb = Math.max(percentile(levels, 0.1), -90);
  const speechLevelDb = percentile(levels, 0.9);
  const snrDb = speechLevelDb - noiseFloorDb;
  const speechRatio = levels.length ? levels.filter((level) => level > noiseFloorDb + 12).length / levels.length : 0;
  const clippedRatio = samples.length ? clipped / samples.length : 0;

  const problems: SampleProblem[] = [];
  if (seconds < SAMPLE_RULES.minSeconds) problems.push('too-short');
  if (seconds > SAMPLE_RULES.maxSeconds) problems.push('too-long');
  if (rmsDb < SAMPLE_RULES.silentDb) problems.push('silent');
  if (!problems.includes('silent')) {
    if (clippedRatio > 0.005) problems.push('clipping');
    if (speechLevelDb < -32) problems.push('quiet');
    if (snrDb < 20) problems.push('noisy');
    if (speechRatio < 0.35) problems.push('little-speech');
  }
  const refuse = (['too-short', 'too-long', 'silent'] as SampleProblem[]).find((problem) => problems.includes(problem)) ?? null;
  return {
    seconds: round(seconds, 2), peakDb: round(toDb(peak)), rmsDb: round(rmsDb), noiseFloorDb: round(noiseFloorDb), snrDb: round(snrDb),
    clippedRatio: round(clippedRatio, 4), speechRatio: round(speechRatio, 2), problems, refuse, tips: problems.map((problem) => SAMPLE_TIPS[problem]),
  };
};

/** Linear resampling (enough for speech references). */
export const resampleLinear = (samples: Float32Array, fromRate: number, toRate: number): Float32Array => {
  // A rate that is not a positive number cannot be converted from or to: the samples come back as they are.
  if (fromRate === toRate || !samples.length || !(fromRate > 0) || !(toRate > 0) || !Number.isFinite(fromRate) || !Number.isFinite(toRate)) return samples.slice();
  const length = Math.max(1, Math.round((samples.length * toRate) / fromRate));
  const out = new Float32Array(length);
  const step = fromRate / toRate;
  for (let i = 0; i < length; i += 1) {
    const position = i * step;
    const left = Math.floor(position);
    const right = Math.min(samples.length - 1, left + 1);
    const mix = position - left;
    out[i] = samples[Math.min(left, samples.length - 1)] * (1 - mix) + samples[right] * mix;
  }
  return out;
};

/** Tidies one clip: removes any constant offset, trims quiet ends (keeping a little air) and lowers a hot peak. Never boosts. */
export const tidySample = (samples: Float32Array, rate: number): Float32Array => {
  if (!samples.length) return samples.slice();
  let mean = 0;
  for (let i = 0; i < samples.length; i += 1) mean += samples[i];
  mean /= samples.length;
  const centered = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) centered[i] = samples[i] - mean;

  const frame = Math.max(1, Math.round(rate * 0.01));
  const threshold = SAMPLE_RULES.tidyTrimDb;
  const loud = (start: number) => {
    let sum = 0;
    const end = Math.min(centered.length, start + frame);
    for (let i = start; i < end; i += 1) sum += centered[i] * centered[i];
    return toDb(Math.sqrt(sum / Math.max(1, end - start))) > threshold;
  };
  let first = 0;
  while (first < centered.length && !loud(first)) first += frame;
  if (first >= centered.length) return centered; // nothing above the threshold: leave it for analyzeSample to refuse
  let last = centered.length - 1;
  while (last > first && !loud(Math.max(0, last - frame + 1))) last -= frame;
  const pad = Math.round(rate * SAMPLE_RULES.tidyPadSeconds);
  const from = Math.max(0, first - pad);
  const to = Math.min(centered.length, last + 1 + pad);
  const trimmed = centered.slice(from, to);

  let peak = 0;
  for (let i = 0; i < trimmed.length; i += 1) peak = Math.max(peak, Math.abs(trimmed[i]));
  const ceiling = fromDb(SAMPLE_RULES.peakCeilingDb);
  if (peak > ceiling) {
    const gain = ceiling / peak;
    for (let i = 0; i < trimmed.length; i += 1) trimmed[i] *= gain;
  }
  return trimmed;
};

/** How loud the voice is in a clip: the level of the frames that are clearly above the background. */
export const speechLevelDb = (samples: Float32Array, rate: number): number => {
  const levels = frameLevels(samples, rate);
  if (!levels.length) return -180;
  const floor = Math.max(percentile(levels.slice().sort((a, b) => a - b), 0.1), -90);
  const voiced = levels.filter((level) => level > floor + 12);
  const use = voiced.length ? voiced : levels;
  const meanPower = use.reduce((sum, level) => sum + fromDb(level) ** 2, 0) / use.length;
  return toDb(Math.sqrt(meanPower));
};

/**
 * Joins clips (already at the same rate): each is brought toward the middle loudness of the group, never by more than
 * maxLevelMoveDb, and no peak goes over the ceiling. A gap of silence sits between clips.
 */
export const joinSamples = (clips: Float32Array[], rate: number, gapSeconds: number = SAMPLE_RULES.joinGapSeconds): Float32Array => {
  if (!clips.length) return new Float32Array(0);
  const levels = clips.map((clip) => speechLevelDb(clip, rate));
  const middle = levels.slice().sort((a, b) => a - b)[Math.floor((levels.length - 1) / 2)];
  const gap = Math.round(rate * gapSeconds);
  const ceiling = fromDb(SAMPLE_RULES.peakCeilingDb);
  const total = clips.reduce((sum, clip) => sum + clip.length, 0) + gap * (clips.length - 1);
  const out = new Float32Array(total);
  let at = 0;
  clips.forEach((clip, index) => {
    const move = Math.max(-SAMPLE_RULES.maxLevelMoveDb, Math.min(SAMPLE_RULES.maxLevelMoveDb, middle - levels[index]));
    let gain = fromDb(move);
    let peak = 0;
    for (let i = 0; i < clip.length; i += 1) peak = Math.max(peak, Math.abs(clip[i]));
    if (peak * gain > ceiling) gain = ceiling / peak;
    for (let i = 0; i < clip.length; i += 1) out[at + i] = clip[i] * gain;
    at += clip.length + gap;
  });
  return out;
};

/** 16-bit mono WAV. */
export const encodeWav16 = (samples: Float32Array, rate: number): Uint8Array => {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const tag = (offset: number, text: string) => { for (let i = 0; i < text.length; i += 1) bytes[offset + i] = text.charCodeAt(i); };
  tag(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); tag(8, 'WAVE'); tag(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  tag(36, 'data'); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) {
    const value = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(value < 0 ? value * 32768 : value * 32767), true);
  }
  return bytes;
};

export type SampleInput = { name: string; samples: Float32Array; rate: number };
export type PreparedSample = { name: string; seconds: number; analysis: SampleAnalysis; /** What Clean voice found and did to this clip, when it was asked for. */ cleaned?: string };
export type PreparedReference = {
  ok: boolean;
  error?: string;
  clips: PreparedSample[];
  seconds: number;
  samples?: Float32Array;
  wav?: Uint8Array;
  rate: number;
  /** Advice about the total length, or null. */
  advice: string | null;
  /** What Clean voice did, one sentence for each clip that was cleaned. */
  cleanedNotes?: string[];
};

/** What the total length of the samples means for the clone. */
export const totalAdvice = (seconds: number): string | null => {
  if (seconds <= 0) return null;
  if (seconds > SAMPLE_RULES.maxTotalSeconds) return `${Math.round(seconds)} seconds is more than the ${SAMPLE_RULES.maxTotalSeconds} that help; remove some clips.`;
  if (seconds < 10) return `${Math.round(seconds)} seconds is short. ${SAMPLE_RULES.goodTotalSeconds} to ${SAMPLE_RULES.maxTotalSeconds} seconds of clean speech gives a steadier voice.`;
  if (seconds < SAMPLE_RULES.goodTotalSeconds) return `${Math.round(seconds)} seconds will work; ${SAMPLE_RULES.goodTotalSeconds} or more gives a steadier voice.`;
  return null;
};

/**
 * Checks every clip, then (optionally tidies and) joins them into one reference: mono, 24 kHz. A refused clip, or too much
 * audio, stops it with a message saying which clip and why.
 */
export const prepareReference = (inputs: SampleInput[], options: { tidy?: boolean; clean?: boolean } = {}): PreparedReference => {
  const clips: PreparedSample[] = [];
  const ready: Float32Array[] = [];
  const cleanedNotes: string[] = [];
  for (const input of inputs) {
    const at24 = resampleLinear(input.samples, input.rate, SAMPLE_RATE);
    const analysis = analyzeSample(at24, SAMPLE_RATE);
    clips.push({ name: input.name, seconds: analysis.seconds, analysis });
    if (analysis.refuse) return { ok: false, error: `"${input.name}": ${SAMPLE_TIPS[analysis.refuse]}`, clips, seconds: 0, rate: SAMPLE_RATE, advice: null };
    // Clean voice first (rumble and mains hum; the level is left to the join below), then the tidy.
    let source = at24;
    if (options.clean) {
      const cleaned = cleanVoice(at24, SAMPLE_RATE, { targetLufs: null });
      source = cleaned.samples;
      const note = `${input.name}: ${describeClean(cleaned.report)}`;
      clips[clips.length - 1].cleaned = note;
      cleanedNotes.push(note);
    }
    const used = options.tidy === false ? source : tidySample(source, SAMPLE_RATE);
    // Tidying can cut a clip below the minimum; check it again after.
    const after = options.tidy === false ? analysis : analyzeSample(used, SAMPLE_RATE);
    if (after.refuse) return { ok: false, error: `"${input.name}" is too short or too quiet once its quiet ends are trimmed: ${SAMPLE_TIPS[after.refuse]}`, clips, seconds: 0, rate: SAMPLE_RATE, advice: null };
    ready.push(used);
  }
  if (!ready.length) return { ok: false, error: 'Add at least one clip.', clips, seconds: 0, rate: SAMPLE_RATE, advice: null };
  const joined = joinSamples(ready, SAMPLE_RATE);
  const seconds = joined.length / SAMPLE_RATE;
  if (seconds > SAMPLE_RULES.maxTotalSeconds) {
    return { ok: false, error: `${totalAdvice(seconds)}`, clips, seconds: round(seconds), rate: SAMPLE_RATE, advice: totalAdvice(seconds) };
  }
  return { ok: true, clips, seconds: round(seconds), samples: joined, wav: encodeWav16(joined, SAMPLE_RATE), rate: SAMPLE_RATE, advice: totalAdvice(seconds), ...(cleanedNotes.length ? { cleanedNotes } : {}) };
};

/** Cuts pieces out of one decoded clip: each range is seconds in the clip's own time. Empty pieces are left out. */
export const sliceRanges = (whole: SampleInput, ranges: Array<{ start: number; end: number; name: string }>): SampleInput[] =>
  ranges
    .map((range) => ({
      name: range.name,
      samples: whole.samples.slice(Math.max(0, Math.round(range.start * whole.rate)), Math.min(whole.samples.length, Math.round(range.end * whole.rate))),
      rate: whole.rate,
    }))
    .filter((entry) => entry.samples.length > 0);
