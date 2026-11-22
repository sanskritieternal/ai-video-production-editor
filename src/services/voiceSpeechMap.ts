// Where the speech is in a clip's sound: the stretches that are louder than the quiet around them, found from the loudness of
// 10 ms windows (the idea of remotion-voiceover's analyzeSpeech). A clip whose voice gave no word times gets its captions placed
// on these stretches instead of spread over the whole file, so the silence a voice leaves before and after the words, and a
// written [pause], no longer move every caption. Pure code on purpose: it runs under node's test runner.
export type SpeechRun = { start: number; end: number };

const WINDOW_SECONDS = 0.01;
/** A quiet stretch this long or longer is a pause between two runs; a shorter dip is inside the speech. */
export const MIN_PAUSE_SECONDS = 0.12;
/** A loud stretch shorter than this is a click or a breath, not speech. */
export const MIN_SPEECH_SECONDS = 0.06;
/** What counts as speech, relative to the loud part of the clip: a tenth of its level (-20 dB). */
const RELATIVE_THRESHOLD = 0.1;
/** Nothing quieter than this is speech, however quiet the clip is (about -54 dBFS). */
const ABSOLUTE_FLOOR = 0.002;
/** A clip with more runs than this has its shortest pauses closed, so the list stays small. */
export const MAX_RUNS = 400;

const round = (value: number) => Math.round(value * 1000) / 1000;

const mergeGaps = (runs: SpeechRun[], minGap: number): SpeechRun[] => {
  const out: SpeechRun[] = [];
  for (const run of runs) {
    const last = out[out.length - 1];
    if (last && run.start - last.end < minGap) last.end = Math.max(last.end, run.end);
    else out.push({ ...run });
  }
  return out;
};

/**
 * Cleans a list of runs: finite times only, inside [0, seconds], in order, runs closer than a pause joined, runs too short for speech
 * dropped, and no more than MAX_RUNS. Used on what the analysis found and on runs that were saved with a clip.
 */
export const tidyRuns = (runs: unknown, seconds = Number.POSITIVE_INFINITY): SpeechRun[] => {
  if (!Array.isArray(runs)) return [];
  const limit = Number.isFinite(seconds) && seconds > 0 ? seconds : Number.POSITIVE_INFINITY;
  let list = runs
    .filter((run): run is SpeechRun => Boolean(run) && Number.isFinite((run as SpeechRun).start) && Number.isFinite((run as SpeechRun).end))
    .map((run) => ({ start: Math.max(0, run.start), end: Math.min(limit, run.end) }))
    .filter((run) => run.end > run.start)
    .sort((a, b) => a.start - b.start);
  let gap = MIN_PAUSE_SECONDS;
  list = mergeGaps(list, gap).filter((run) => run.end - run.start >= MIN_SPEECH_SECONDS);
  while (list.length > MAX_RUNS && gap < 10) {
    gap *= 1.5;
    list = mergeGaps(list, gap);
  }
  return list.map((run) => ({ start: round(run.start), end: round(run.end) }));
};

/**
 * The stretches of a clip where someone speaks, in seconds from its start. The level that counts is relative to the loud part of the
 * clip, so a quiet voice and a loud one are found alike, and a hiss below -54 dBFS never counts. Returns nothing for a silent clip.
 */
export const analyzeSpeechRuns = (samples: Float32Array, rate: number): SpeechRun[] => {
  if (!samples || !samples.length || !Number.isFinite(rate) || !(rate > 0)) return [];
  const window = Math.max(1, Math.round(rate * WINDOW_SECONDS));
  const count = Math.ceil(samples.length / window);
  const level = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const from = index * window;
    const to = Math.min(samples.length, from + window);
    let sum = 0;
    for (let at = from; at < to; at += 1) {
      const value = samples[at];
      if (Number.isFinite(value)) sum += value * value;
    }
    level[index] = Math.sqrt(sum / (to - from));
  }
  // The loud part: the 90th percentile of the windows above the floor, so a clip that is mostly silence is judged by its speech.
  const above = Array.from(level).filter((value) => value > ABSOLUTE_FLOOR).sort((a, b) => a - b);
  if (!above.length) return [];
  const loud = above[Math.min(above.length - 1, Math.floor(above.length * 0.9))];
  const threshold = Math.max(ABSOLUTE_FLOOR, loud * RELATIVE_THRESHOLD);
  const windowSeconds = window / rate;
  const raw: SpeechRun[] = [];
  let open = -1;
  for (let index = 0; index <= count; index += 1) {
    const loudHere = index < count && level[index] >= threshold;
    if (loudHere && open < 0) open = index;
    else if (!loudHere && open >= 0) { raw.push({ start: open * windowSeconds, end: index * windowSeconds }); open = -1; }
  }
  return tidyRuns(raw, samples.length / rate);
};

/** Where speech starts and where it stops, or null when no speech was found. */
export const speechSpan = (runs: SpeechRun[] | undefined): SpeechRun | null => {
  const list = tidyRuns(runs);
  return list.length ? { start: list[0].start, end: list[list.length - 1].end } : null;
};
