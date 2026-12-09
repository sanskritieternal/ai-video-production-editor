// Offline transcription with Whisper (research E2): Whisper reads at most 30 seconds at a time and gives the words of a stretch without a
// time for each word. So a recording is cut into stretches of speech at its pauses, each stretch is read, and the words of a stretch are
// placed on the speech found in its sound (the same placing a script gets in voiceTiming.ts, "sound" timing). The word times are therefore
// estimates (a word is usually within a fraction of a second of where it is said), not times the model measured; they are labelled so.
// Pure code, so it runs under node's test runner.
import { devanagariToGujarati } from './gujaratiScript.ts';
import { tidyRuns, type SpeechRun } from './voiceSpeechMap.ts';
import { estimateFromRuns, type TimedWord } from './voiceTiming.ts';

export const WHISPER_CHUNK = {
  /** A stretch is at most this long (Whisper takes 30 s; the padding below is added to it). */
  maxSeconds: 28,
  /** A little quiet is kept before and after the speech of a stretch, so a word is never clipped. */
  padSeconds: 0.25,
} as const;

export type WhisperChunk = {
  /** Where the stretch starts and ends in the recording, with its padding. */
  start: number;
  end: number;
  /** The speech found inside it, in the recording's own seconds. */
  runs: SpeechRun[];
};

/** A run longer than the limit is cut into pieces of at most `limit` (a speaker who does not pause for half a minute). */
const splitLongRuns = (runs: SpeechRun[], limit: number): SpeechRun[] => runs.flatMap((run) => {
  const pieces: SpeechRun[] = [];
  for (let start = run.start; start < run.end - 1e-6; start += limit) pieces.push({ start, end: Math.min(run.end, start + limit) });
  return pieces;
});

/**
 * Groups the speech of a recording into stretches of at most `maxSeconds`, each ending at a pause. `runs` come from analyzeSpeechRuns;
 * `duration` is the length of the recording in seconds.
 */
export const planChunks = (runs: SpeechRun[], duration: number, options: { maxSeconds?: number; padSeconds?: number } = {}): WhisperChunk[] => {
  const maxSeconds = options.maxSeconds ?? WHISPER_CHUNK.maxSeconds;
  const pad = options.padSeconds ?? WHISPER_CHUNK.padSeconds;
  const tidy = splitLongRuns(tidyRuns(runs, duration), Math.max(1, maxSeconds - 2 * pad));
  const groups: SpeechRun[][] = [];
  for (const run of tidy) {
    const current = groups[groups.length - 1];
    if (current && run.end - current[0].start + 2 * pad <= maxSeconds) current.push(run);
    else groups.push([run]);
  }
  return groups.map((group) => ({
    start: Math.max(0, group[0].start - pad),
    end: Math.min(Number.isFinite(duration) ? duration : Infinity, group[group.length - 1].end + pad),
    runs: group,
  }));
};

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** The words of one stretch, placed on its speech and moved to the recording's own time. */
export const placeChunkWords = (text: string, chunk: WhisperChunk): TimedWord[] => {
  const relative = chunk.runs.map((run) => ({ start: run.start - chunk.start, end: run.end - chunk.start }));
  return estimateFromRuns(text, relative, chunk.end - chunk.start).map((word) => ({ ...word, start: round3(word.start + chunk.start), end: round3(word.end + chunk.start) }));
};

export type ChunkReading = { chunk: WhisperChunk; text: string; lang?: string };

/**
 * The words of every stretch in order, the transcript, and the language most of the speech was in (by seconds of speech). `language` is the one
 * asked for, when one was: speech asked for or heard as Gujarati is written in Gujarati letters (Whisper writes it in Devanagari ones).
 */
export const assembleTranscript = (readings: ChunkReading[], options: { language?: string } = {}): { words: TimedWord[]; transcript: string; languageCode?: string } => {
  const words: TimedWord[] = [];
  const seconds = new Map<string, number>();
  for (const reading of readings) {
    const lang = String(reading.lang || '').trim().toLowerCase();
    const heard = String(reading.text || '').trim();
    const text = (options.language || lang) === 'gu' ? devanagariToGujarati(heard) : heard;
    if (!text) continue;
    words.push(...placeChunkWords(text, reading.chunk));
    if (lang) seconds.set(lang, (seconds.get(lang) || 0) + reading.chunk.runs.reduce((sum, run) => sum + (run.end - run.start), 0));
  }
  const languageCode = [...seconds.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return { words, transcript: words.map((word) => word.text).join(' '), ...(languageCode ? { languageCode } : {}) };
};

/** The words Whisper made of a recording that it hears only as noise: the repeats and stock phrases it invents on silence. */
export const looksLikeNoise = (text: string): boolean => {
  const clean = String(text || '').trim();
  if (!clean) return true;
  if (/^[\s.,!?…♪\-–—*()[\]]*$/.test(clean)) return true;
  const tokens = clean.toLowerCase().split(/\s+/);
  return tokens.length >= 6 && new Set(tokens).size <= Math.max(1, Math.floor(tokens.length / 6));
};

// ---- which model, and which language -------------------------------------------------------------------------------------------

/** The Whisper sizes the app can install, smallest first (see electron/local-voice-core.js for what each is). */
export const WHISPER_MODEL_KEYS = ['base', 'small', 'turbo'] as const;
export type WhisperModelKey = typeof WHISPER_MODEL_KEYS[number];
export const isWhisperModelKey = (value: unknown): value is WhisperModelKey => typeof value === 'string' && (WHISPER_MODEL_KEYS as readonly string[]).includes(value);

/** The languages offered for the offline transcription: none (the model decides for each stretch, from the sound) or one. Whisper knows about a hundred. */
export const WHISPER_LANGUAGES: Array<{ code: string; label: string }> = [
  { code: '', label: 'Detect the language' }, { code: 'en', label: 'English' }, { code: 'hi', label: 'Hindi' }, { code: 'gu', label: 'Gujarati' }, { code: 'mr', label: 'Marathi' },
  { code: 'bn', label: 'Bengali' }, { code: 'ta', label: 'Tamil' }, { code: 'te', label: 'Telugu' }, { code: 'ur', label: 'Urdu' }, { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' }, { code: 'de', label: 'German' }, { code: 'pt', label: 'Portuguese' }, { code: 'ar', label: 'Arabic' }, { code: 'ja', label: 'Japanese' }, { code: 'zh', label: 'Chinese' },
];
export const isWhisperLanguage = (value: unknown): value is string => typeof value === 'string' && WHISPER_LANGUAGES.some((entry) => entry.code === value);

/**
 * A sentence for a choice of model and language that was measured to read badly (2026-11-27, synthetic voices), or '' when there is nothing to say.
 * Base: Hindi and Gujarati came out in the wrong letters, about every character wrong. Turbo: Hindi repeated one syllable until it ran out.
 * Small and turbo: Gujarati came out in Devanagari letters (the Hindi alphabet; the app changes the letters), with mistakes. Other languages were not measured, so nothing is said.
 */
export const whisperChoiceWarning = (model: string, language: string): string => {
  if (model === 'base' && (language === 'hi' || language === 'gu')) return 'Whisper base cannot read this language: the words come out in the wrong letters. Install and choose Whisper small.';
  if (model === 'turbo' && language === 'hi') return 'Whisper turbo repeats one syllable until it runs out on Hindi in the tests. Choose Whisper small for Hindi.';
  if ((model === 'small' || model === 'turbo') && language === 'gu') return 'Whisper small and turbo cannot read Gujarati speech: on 10 real recorded sentences the words came out wrong, and 9 of 10 repeated one word until it ran out. Use another transcription provider for Gujarati.';
  return '';
};

/** The error when every stretch came out as noise or nothing. For a choice measured to read badly it says so, instead of blaming the recording (APP-480). */
export const whisperNoWordsMessage = (model: string, language: string): string => {
  const warning = whisperChoiceWarning(model, language);
  return warning ? `The offline transcription heard no words. ${warning}` : 'The offline transcription heard no words. Check that the recording has clear speech.';
};
