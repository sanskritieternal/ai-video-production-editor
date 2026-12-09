// The offline transcription in the page (research E2): what the desktop app reports about its model, and a recording turned into words with
// Whisper base on this computer. The sound is decoded here, cut into stretches of speech of at most 28 s (see whisperChunks.ts), each stretch
// is read by the model in the desktop app, and the words are placed on the speech. Free, offline, no key. English is read well; Hindi is poor
// at this model size, so the result says which language Whisper heard and the Voice page says what to expect.
import type { TimedTranscript } from './transcriptionService';
import { getLocalWhisperLanguage, getLocalWhisperModel, rememberLocalWhisperInstalled } from './transcriptionService';
import { decodeAudioBytes } from './voiceSampleDecode';
import { analyzeSpeechRuns } from './voiceSpeechMap';
import { cutSamples, resampleLinear, SPEAKER_RATE } from './speakerAudio';
import { assembleTranscript, planChunks, whisperNoWordsMessage, type ChunkReading } from './whisperChunks';
import { readStretch, withModelFallback } from './whisperRepeats';
import { startTask } from './taskCenter';

export type LocalWhisperModelInfo = {
  key: string; id: string; label: string; note: string; bytes: number; licence: string; needBytes: number;
  installed: boolean; missing: string[]; installing: boolean; items: Array<{ name: string; bytes: number; url: string }>;
};

export type LocalWhisperStatus = {
  ok: true;
  supported: boolean;
  modelsDir: string;
  folderChosen: boolean;
  installed: boolean;
  missing: string[];
  installing: boolean;
  workerRunning: boolean;
  freeBytes: number | null;
  pack: { id: string; label: string; bytes: number; licence: string; needBytes: number; items: Array<{ name: string; bytes: number; url: string }> };
  /** Every model the app can install, with whether each is installed. */
  models: LocalWhisperModelInfo[];
  limits: { chunkSeconds: number };
};

/** What the transcript's model field says for a model size, e.g. "whisper-small-int8". */
export const localWhisperModelId = (model: string): string => `whisper-${model}-int8`;

export const isLocalWhisperBridgeAvailable = (): boolean => typeof window !== 'undefined' && Boolean(window.electron?.localWhisper);

/** The desktop app's report on the offline transcription, or null in a browser. */
export const fetchLocalWhisperStatus = async (): Promise<LocalWhisperStatus | null> => {
  const bridge = typeof window !== 'undefined' ? window.electron?.localWhisper : undefined;
  if (!bridge) return null;
  const status = await bridge.status();
  // What counts is the model chosen for transcription.
  rememberLocalWhisperInstalled(status.models.find((model) => model.key === getLocalWhisperModel())?.installed ?? status.installed);
  return status;
};

const base64ToBuffer = (base64: string): ArrayBuffer => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
};

/**
 * What Whisper hears in a recording, with the words placed on the speech. `language` is a two-letter code, or left out to let the model
 * decide for each stretch. Shows in the Activity panel while it runs, and can be canceled there between two stretches.
 */
export const transcribeLocally = async (audio: { base64: string; mimeType: string; durationSeconds?: number }, options: { language?: string; model?: string } = {}): Promise<TimedTranscript> => {
  const bridge = typeof window !== 'undefined' ? window.electron?.localWhisper : undefined;
  if (!bridge) throw new Error('The offline transcription runs in the desktop app.');
  let canceled = false;
  // The model and the language are the ones chosen on the Voice page, unless the caller says otherwise.
  const model = options.model || getLocalWhisperModel();
  const language = options.language ?? getLocalWhisperLanguage();
  const task = startTask({ label: `Local transcription (Whisper ${model})`, kind: 'audio', provider: 'local', modelId: localWhisperModelId(model), message: 'Reading the recording…', cancel: () => { canceled = true; }, cancelMessage: 'Transcription canceled.' });
  try {
    const decoded = await decodeAudioBytes(base64ToBuffer(audio.base64), 'recording');
    const samples = resampleLinear(decoded.samples, decoded.rate, SPEAKER_RATE);
    const duration = samples.length / SPEAKER_RATE;
    const chunks = planChunks(analyzeSpeechRuns(samples, SPEAKER_RATE), duration);
    if (!chunks.length) throw new Error('No speech was found in the recording.');
    const readings: ChunkReading[] = [];
    // Small and turbo loop on different stretches: a stretch that looped is read again with the other one when it is installed (APP-543).
    const installed = model === 'base' ? [] : await bridge.status().then((status) => status.models.filter((entry) => entry.installed).map((entry) => entry.key)).catch(() => [] as string[]);
    const others = (['small', 'turbo'] as const).filter((key) => key !== model && installed.includes(key));
    for (const [index, chunk] of chunks.entries()) {
      if (canceled) { task.cancel(); throw new Error('The transcription was canceled.'); }
      task.update({ progress: index / chunks.length, message: `Part ${index + 1} of ${chunks.length}…` });
      // A stretch may be read more than once: a sentence said twice can come out once (see whisperRepeats.ts).
      readings.push(...await readStretch(chunk, withModelFallback(async (stretch, which) => {
        if (canceled) { task.cancel(); throw new Error('The transcription was canceled.'); }
        const result = await bridge.transcribe({ samples: cutSamples(samples, SPEAKER_RATE, stretch.start, stretch.end), rate: SPEAKER_RATE, model: which, ...(language ? { language } : {}) });
        if (!result.ok) {
          if (result.needsInstall) rememberLocalWhisperInstalled(false);
          throw new Error(result.error || 'The offline transcription failed.');
        }
        return { text: result.text || '', lang: result.lang };
      }, model, others)));
    }
    const assembled = assembleTranscript(readings, { language });
    if (!assembled.words.length) throw new Error(whisperNoWordsMessage(model, language));
    task.complete('Transcript ready');
    return { transcript: assembled.transcript, words: assembled.words, ...(assembled.languageCode ? { languageCode: assembled.languageCode } : {}), provider: 'local-whisper', modelId: localWhisperModelId(model) };
  } catch (error) {
    if (!canceled) task.fail(error);
    throw error;
  }
};
