// Clean voice: the safe part of a voice clean-up chain (the research's item I, from hildegard's voice_clean: the parameters, not the code).
//   - Rumble: a 4th-order high-pass at 80 Hz takes out what a voice does not have (wind, handling, traffic, a desk knock).
//   - Mains hum: a recording made near mains power has a steady tone at 50 or 60 Hz and its harmonics. It is looked for only in the
//     quiet stretches, where a voice cannot be mistaken for it (a voice's own harmonics often fall on 100, 120, 150 Hz), and each
//     line that stands out from its surroundings gets a narrow notch.
//   - Level: the clip is brought to a loudness (ITU-R BS.1770 integrated, gated), never past a peak ceiling and never by more than 12 dB.
// Not here, on purpose: noise reduction, gating, compression, de-clicking. They change a voice in ways that need listening to judge.
// Pure code on purpose: it runs under node's test runner.

export type CleanOptions = {
  /** High-pass corner in Hz (default 80; 0 = off). */
  highPassHz?: number;
  /** Look for mains hum (default true). */
  hum?: boolean;
  /** Integrated loudness to bring the clip to, in LUFS (default -16; null = leave the level alone). */
  targetLufs?: number | null;
  /** Highest sample peak after the level change, in dBFS (default -1). */
  ceilingDb?: number;
};

export type HumLine = { frequency: number; aboveBackgroundDb: number };

export type CleanReport = {
  highPassHz: number;
  /** Share of the sound's energy that was below the corner, in dB (-25 is a quarter of a percent; above -20 is a lot of rumble). */
  rumbleDb: number | null;
  /** The mains hum lines that were notched (empty when none, or when no quiet stretch was long enough to tell). */
  hum: HumLine[];
  /** The mains frequency the lines belong to, when there was hum. */
  mains?: 50 | 60;
  /** Why hum could not be looked for, when it could not. */
  humNote?: string;
  before: { lufs: number | null; peakDb: number };
  after: { lufs: number | null; peakDb: number };
  gainDb: number;
  /** True when the level change was held back by the peak ceiling or the 12 dB limit. */
  limited: boolean;
  notes: string[];
};

type Biquad = { b0: number; b1: number; b2: number; a1: number; a2: number };

const normalize = (b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): Biquad => ({ b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 });

/** RBJ cookbook filters. */
const highPass = (rate: number, hz: number, q: number): Biquad => {
  const w = (2 * Math.PI * hz) / rate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  return normalize((1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha);
};
const notch = (rate: number, hz: number, q: number): Biquad => {
  const w = (2 * Math.PI * hz) / rate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  return normalize(1, -2 * cos, 1, 1 + alpha, -2 * cos, 1 - alpha);
};

/** Runs a chain of biquads over the samples (direct form I, in double precision). Non-numbers count as silence. */
const filter = (samples: Float32Array, chain: Biquad[]): Float32Array => {
  let current = samples;
  for (const c of chain) {
    const out = new Float32Array(current.length);
    let x1 = 0; let x2 = 0; let y1 = 0; let y2 = 0;
    for (let i = 0; i < current.length; i += 1) {
      const x0 = Number.isFinite(current[i]) ? current[i] : 0;
      const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
      out[i] = y0;
      x2 = x1; x1 = x0; y2 = y1; y1 = y0;
    }
    current = out;
  }
  return current;
};

const toDb = (value: number) => (value > 0 ? 20 * Math.log10(value) : -120);
const round1 = (value: number) => Math.round(value * 10) / 10;

export const peakOf = (samples: Float32Array): number => {
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) { const value = Math.abs(samples[i]); if (Number.isFinite(value) && value > peak) peak = value; }
  return peak;
};

// ---- Loudness (ITU-R BS.1770-4: K-weighting, 400 ms blocks every 100 ms, absolute gate -70 LUFS, relative gate -10 LU) ----------------

// The two filters of BS.1770-4 exactly as the standard gives them for 48 kHz (+0.691 dB at 997 Hz, which is where the -0.691 comes from). A clip at
// another rate is brought to 48 kHz by linear interpolation first, for the measurement only: a filter derived for another rate would not match.
const K_WEIGHTING_48K: Biquad[] = [
  { b0: 1.53512485958697, b1: -2.69169618940638, b2: 1.19839281085285, a1: -1.69065929318241, a2: 0.73248077421585 },
  { b0: 1, b1: -2, b2: 1, a1: -1.99004745483398, a2: 0.99007225036621 },
];

const at48k = (samples: Float32Array, rate: number): Float32Array => {
  if (rate === 48000) return samples;
  const length = Math.max(1, Math.round((samples.length * 48000) / rate));
  const out = new Float32Array(length);
  const step = rate / 48000;
  for (let i = 0; i < length; i += 1) {
    const position = i * step;
    const left = Math.min(samples.length - 1, Math.floor(position));
    const right = Math.min(samples.length - 1, left + 1);
    const mix = position - Math.floor(position);
    const a = Number.isFinite(samples[left]) ? samples[left] : 0;
    const b = Number.isFinite(samples[right]) ? samples[right] : 0;
    out[i] = a * (1 - mix) + b * mix;
  }
  return out;
};

/** Integrated loudness of a mono clip in LUFS, or null when there is nothing above the gate (silence). */
export const integratedLoudness = (samples: Float32Array, rate: number): number | null => {
  if (!samples.length || !(rate > 0)) return null;
  const weighted = filter(at48k(samples, rate), K_WEIGHTING_48K);
  const block = 19200;
  const hop = 4800;
  // Running sums of squares make every block O(1).
  const sums = new Float64Array(weighted.length + 1);
  for (let i = 0; i < weighted.length; i += 1) sums[i + 1] = sums[i] + weighted[i] * weighted[i];
  const powers: number[] = [];
  if (weighted.length < block) powers.push(sums[weighted.length] / weighted.length);
  else for (let start = 0; start + block <= weighted.length; start += hop) powers.push((sums[start + block] - sums[start]) / block);
  const loudness = (power: number) => -0.691 + 10 * Math.log10(power);
  const aboveAbsolute = powers.filter((power) => power > 0 && loudness(power) > -70);
  if (!aboveAbsolute.length) return null;
  const relativeGate = loudness(aboveAbsolute.reduce((sum, power) => sum + power, 0) / aboveAbsolute.length) - 10;
  const gated = aboveAbsolute.filter((power) => loudness(power) > relativeGate);
  if (!gated.length) return null;
  return loudness(gated.reduce((sum, power) => sum + power, 0) / gated.length);
};

// ---- Mains hum -------------------------------------------------------------------------------------------------------------------

/** The Hann window of a stretch of n samples. It depends only on n, so the hum search makes it once and uses it for every frequency. */
const hannWindow = (n: number): Float64Array => {
  const window = new Float64Array(Math.max(0, n));
  for (let i = 0; i < window.length; i += 1) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  return window;
};

/** Amplitude of one frequency in a stretch, with a Hann window (Goertzel). Returned relative to a full-scale sine (1 = 0 dBFS). */
const toneAmplitude = (samples: Float32Array, from: number, to: number, rate: number, hz: number, hann: Float64Array): number => {
  const n = to - from;
  const coefficient = 2 * Math.cos((2 * Math.PI * hz) / rate);
  let s1 = 0; let s2 = 0; let windowSum = 0;
  for (let i = 0; i < n; i += 1) {
    const window = hann[i];
    const value = (Number.isFinite(samples[from + i]) ? samples[from + i] : 0) * window;
    windowSum += window;
    const s0 = value + coefficient * s1 - s2;
    s2 = s1; s1 = s0;
  }
  const power = s1 * s1 + s2 * s2 - coefficient * s1 * s2;
  return windowSum > 0 ? (2 * Math.sqrt(Math.max(0, power))) / windowSum : 0;
};

const FRAME_SECONDS = 0.02;
export const HUM_RULES = {
  /** A stretch this long and this quiet is where hum is looked for. */
  minQuietSeconds: 0.4,
  quietBelowDb: -35,
  /** A line must stand out from its surroundings by this much, in dB, and be at least this loud, to be hum. */
  standOutDb: 15,
  loudestFloorDb: -75,
  /** The harmonics notched: up to this frequency, because above it a voice has too much to lose. */
  upToHz: 400,
  q: 35,
} as const;

/** The longest quiet stretch of the clip, in samples, or null when there is none long enough. */
const quietStretch = (samples: Float32Array, rate: number): { from: number; to: number } | null => {
  const frame = Math.max(1, Math.round(rate * FRAME_SECONDS));
  const count = Math.floor(samples.length / frame);
  if (count < 2) return null;
  const levels = new Float64Array(count);
  for (let f = 0; f < count; f += 1) {
    let sum = 0;
    for (let i = f * frame; i < (f + 1) * frame; i += 1) { const value = Number.isFinite(samples[i]) ? samples[i] : 0; sum += value * value; }
    levels[f] = toDb(Math.sqrt(sum / frame));
  }
  const sorted = Array.from(levels).sort((a, b) => a - b);
  const floor = sorted[Math.floor(count * 0.1)];
  const quiet = (level: number) => level <= floor + 6 && level < HUM_RULES.quietBelowDb;
  let best: { from: number; to: number } | null = null;
  let start = -1;
  for (let f = 0; f <= count; f += 1) {
    const isQuiet = f < count && quiet(levels[f]);
    if (isQuiet && start < 0) start = f;
    else if (!isQuiet && start >= 0) {
      if (!best || f - start > best.to - best.from) best = { from: start, to: f };
      start = -1;
    }
  }
  if (!best || (best.to - best.from) * FRAME_SECONDS < HUM_RULES.minQuietSeconds) return null;
  // Eight seconds of quiet are plenty to look in, and keep a long recording quick.
  return { from: best.from * frame, to: Math.min(best.to * frame, best.from * frame + Math.round(rate * 8)) };
};

/**
 * The mains hum lines in a clip: the lines of 50 Hz or 60 Hz and their harmonics up to 400 Hz that stand out from their surroundings in
 * the longest quiet stretch. Nothing is claimed when there is no quiet stretch of 0.4 s to look in.
 */
export const findHum = (samples: Float32Array, rate: number): { lines: HumLine[]; mains?: 50 | 60; note?: string } => {
  if (!(rate > 1000)) return { lines: [] };
  // Which parts are quiet is judged without the rumble below 40 Hz, which a quiet pause can be full of and which says nothing about hum.
  const stretch = quietStretch(filter(samples, [highPass(rate, 40, 0.5412), highPass(rate, 40, 1.3066)]), rate);
  if (!stretch) return { lines: [], note: 'No pause of 0.4 s was quiet enough to tell hum from the voice, so none was looked for.' };
  const seconds = (stretch.to - stretch.from) / rate;
  // The window's main lobe is about 2 / seconds wide on each side: the background is measured clear of it.
  const lobe = Math.max(2, 2 / seconds);
  const offsets = [1.2, 1.6, 2, 2.4].map((factor) => factor * lobe + 2);
  // The same window serves all 154 tone measurements below: making it again for each one was about 60 to 80 percent of the cleaning time (APP-209).
  const hann = hannWindow(stretch.to - stretch.from);
  const lineAt = (hz: number): HumLine | null => {
    if (hz >= rate / 2 - 10) return null;
    const peak = Math.max(...[-0.3, 0, 0.3].map((drift) => toneAmplitude(samples, stretch.from, stretch.to, rate, hz + drift, hann)));
    const around = offsets.flatMap((offset) => [-offset, offset]).map((offset) => toneAmplitude(samples, stretch.from, stretch.to, rate, hz + offset, hann));
    const background = around.reduce((sum, value) => sum + value, 0) / around.length;
    const standOut = toDb(peak) - toDb(Math.max(background, 1e-9));
    return standOut >= HUM_RULES.standOutDb && toDb(peak) >= HUM_RULES.loudestFloorDb ? { frequency: hz, aboveBackgroundDb: round1(standOut) } : null;
  };
  const series = (base: number) => Array.from({ length: Math.floor(HUM_RULES.upToHz / base) }, (_, index) => base * (index + 1))
    .map(lineAt).filter((line): line is HumLine => Boolean(line));
  const fifty = series(50);
  const sixty = series(60);
  // 300 Hz belongs to both series; the series with more lines is the mains frequency.
  const lines = sixty.length > fifty.length ? sixty : fifty;
  return lines.length ? { lines, mains: sixty.length > fifty.length ? 60 : 50 } : { lines };
};

// ---- The chain ---------------------------------------------------------------------------------------------------------------------

const LEVEL_LIMIT_DB = 12;

/**
 * Cleans a mono clip: high-pass, hum notches, then a level change. Returns new samples (the input is not changed) and a report of what
 * was found and done. A silent clip comes back as it is.
 */
export const cleanVoice = (samples: Float32Array, rate: number, options: CleanOptions = {}): { samples: Float32Array; report: CleanReport } => {
  const highPassHz = options.highPassHz === undefined ? 80 : Math.max(0, options.highPassHz);
  const target = options.targetLufs === undefined ? -16 : options.targetLufs;
  const ceiling = options.ceilingDb ?? -1;
  const notes: string[] = [];
  const beforePeak = peakOf(samples);
  const beforeLufs = integratedLoudness(samples, rate);
  const empty = (): { samples: Float32Array; report: CleanReport } => ({
    samples: samples.map((value) => (Number.isFinite(value) ? value : 0)),
    report: { highPassHz: 0, rumbleDb: null, hum: [], before: { lufs: beforeLufs, peakDb: round1(toDb(beforePeak)) }, after: { lufs: beforeLufs, peakDb: round1(toDb(beforePeak)) }, gainDb: 0, limited: false, notes: ['There is no sound to clean.'] },
  });
  if (!samples.length || !(rate > 0) || beforePeak < 1e-4) return empty();

  const chain: Biquad[] = [];
  const corner = highPassHz > 0 && highPassHz < rate / 8 ? highPassHz : 0;
  if (corner) chain.push(highPass(rate, corner, 0.5412), highPass(rate, corner, 1.3066));
  const hum: { lines: HumLine[]; mains?: 50 | 60; note?: string } = options.hum === false ? { lines: [] } : findHum(samples, rate);
  for (const line of hum.lines) chain.push(notch(rate, line.frequency, HUM_RULES.q));
  let cleaned = chain.length ? filter(samples, chain) : samples.slice();

  let rumbleDb: number | null = null;
  if (corner) {
    let total = 0; let low = 0;
    for (let i = 0; i < samples.length; i += 1) { const x = Number.isFinite(samples[i]) ? samples[i] : 0; total += x * x; const d = x - cleaned[i]; low += d * d; }
    // The energy removed is not only below the corner (the notches take a little), but it is what was taken out.
    rumbleDb = total > 0 ? round1(10 * Math.log10(Math.max(low, 1e-18) / total)) : null;
    if (rumbleDb !== null && rumbleDb > -20) notes.push(`A lot of the sound (${rumbleDb} dB) was low rumble below ${corner} Hz.`);
  }
  if (hum.lines.length) notes.push(`Hum at ${hum.lines.map((line) => `${line.frequency} Hz`).join(', ')} was notched out.`);
  else if (hum.note && options.hum !== false) notes.push(hum.note);

  let gainDb = 0;
  let limited = false;
  if (target !== null && Number.isFinite(target)) {
    const measured = integratedLoudness(cleaned, rate);
    if (measured !== null) {
      let wanted = target - measured;
      if (wanted > LEVEL_LIMIT_DB) { wanted = LEVEL_LIMIT_DB; limited = true; notes.push(`The level was raised by ${LEVEL_LIMIT_DB} dB at most: the clip is far quieter than ${target} LUFS, and a bigger boost would raise its noise as much as its voice.`); }
      const peak = peakOf(cleaned);
      const room = ceiling - toDb(peak);
      // Asked to raise the level, never past the ceiling, and never turned down for it: a clip that is already over is left as it is.
      if (wanted > 0 && wanted > room) { wanted = Math.max(0, room); limited = true; notes.push(`The level was raised by ${round1(wanted)} dB only, so the peak stays at ${ceiling} dBFS.`); }
      gainDb = round1(wanted);
      if (gainDb !== 0) { const gain = 10 ** (gainDb / 20); for (let i = 0; i < cleaned.length; i += 1) cleaned[i] *= gain; }
    }
  }
  cleaned = cleaned.map((value) => (Number.isFinite(value) ? value : 0)) as Float32Array;
  return {
    samples: cleaned,
    report: {
      highPassHz: corner, rumbleDb, hum: hum.lines, ...(hum.mains ? { mains: hum.mains } : {}), ...(hum.note && !hum.lines.length && options.hum !== false ? { humNote: hum.note } : {}),
      before: { lufs: beforeLufs === null ? null : round1(beforeLufs), peakDb: round1(toDb(beforePeak)) },
      after: { lufs: (() => { const v = integratedLoudness(cleaned, rate); return v === null ? null : round1(v); })(), peakDb: round1(toDb(peakOf(cleaned))) },
      gainDb, limited, notes,
    },
  };
};

/** One sentence for people: what was found and what was done. */
export const describeClean = (report: CleanReport): string => {
  const parts: string[] = [];
  if (report.highPassHz) parts.push(`rumble below ${report.highPassHz} Hz removed`);
  parts.push(report.hum.length ? `${report.mains ?? 50} Hz hum notched (${report.hum.length} line${report.hum.length === 1 ? '' : 's'})` : 'no hum found');
  if (report.gainDb) parts.push(`level ${report.before.lufs ?? '?'} to ${report.after.lufs ?? '?'} LUFS${report.limited ? ' (held back by the peak ceiling or the 12 dB limit)' : ''}`);
  return `${parts.join(', ')}.`;
};
