// Word timings for a voice clip that did not come with them: the clip is transcribed once and the recognised
// words (with their times) are kept on the clip. Browser only; the caption files themselves are built in voiceTiming.
import type { MediaItem } from '../types';
import { getBase64FromUrl } from '../utils/helpers';
import { getTranscriptionProvider, transcribeAudioWithSelectedProvider } from './transcriptionService';
import { keyTermsForTranscription, keyTermsNote } from './voiceKeyTerms';

/** `keyTerms`: the names and words to spell as given for this request. Left out, the user's key terms setting decides (the pronunciation list only). */
export type TranscribeOptions = { keyTerms?: string[] };

/**
 * Transcribes a clip once and returns its word times. The transcription provider chosen in Settings
 * (Gemini or ElevenLabs Scribe) does this and may use credits, so the caller asks the user first.
 */
export const transcribeClipWordTimings = async (item: MediaItem, options: TranscribeOptions = {}): Promise<Pick<MediaItem, 'wordTimings' | 'wordTimingSource'> & { provider: string }> => {
  const audio = await getBase64FromUrl(item.url);
  const result = await transcribeAudioWithSelectedProvider({ ...audio, durationSeconds: item.duration, keyTerms: options.keyTerms ?? keyTermsForTranscription() });
  const words = result.words
    .filter((word) => word && String(word.text || '').trim() && Number.isFinite(word.start) && Number.isFinite(word.end))
    .map((word) => ({ text: word.text, start: word.start, end: word.end, ...(word.speakerId ? { speakerId: word.speakerId } : {}) }));
  if (!words.length) throw new Error('The transcription came back without word times. Try the other transcription provider in Settings.');
  return { wordTimings: words, wordTimingSource: 'transcript', provider: result.provider };
};

/**
 * Transcribes an audio or video clip once for dubbing: every word with its time and, when the provider tells, who says it (ElevenLabs
 * Scribe does; Gemini usually does not), and the language it detected. Uses credits, so the caller asks the user first.
 */
export const transcribeForDubbing = async (item: MediaItem, options: TranscribeOptions = {}): Promise<{ words: NonNullable<MediaItem['wordTimings']>; languageCode?: string; provider: string }> => {
  const audio = await getBase64FromUrl(item.url);
  const result = await transcribeAudioWithSelectedProvider({ ...audio, durationSeconds: item.duration, keyTerms: options.keyTerms ?? keyTermsForTranscription() });
  const words = result.words
    .filter((word) => word && String(word.text || '').trim() && Number.isFinite(word.start) && Number.isFinite(word.end))
    .map((word) => ({ text: word.text, start: word.start, end: word.end, ...(word.speakerId ? { speakerId: word.speakerId } : {}) }));
  if (!words.length) throw new Error('The transcription came back without word times. Try the other transcription provider in Settings.');
  return { words, languageCode: result.languageCode, provider: result.provider };
};

/** The sentence that tells the user how many key terms a transcription will carry and what that costs with the provider chosen now. */
export const transcriptionKeyTermsNote = (count: number) => keyTermsNote(getTranscriptionProvider(), count);

/** Name of the transcription provider that "Get word timings" will use. */
export const transcriptionProviderLabel = () => (getTranscriptionProvider() === 'elevenlabs-scribe-v3' ? 'ElevenLabs Scribe' : 'Gemini');
