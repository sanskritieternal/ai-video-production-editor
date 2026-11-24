// The kept answers of the transcription and translation services, wired to the app: the browser's database, its SHA-256 and the switch the
// Voice page shows (voiceRemember.ts). See voiceAnswers.ts for what it does and voiceAnswerStore.ts for what is kept.
import type { TimedTranscript } from './transcriptionService';
import { createAnswerStore, type AnswerStore } from './voiceAnswerStore';
import { createAnswerMemory, transcriptCodec, type RememberOptions, type Remembered } from './voiceAnswers';
import { createIdbAnswerBackend } from './voiceLineStoreIdb';
import { loadRememberLines } from './voiceRemember';

/** The kept answers of earlier sessions. Nothing when the window has no database. */
export const answerStore: AnswerStore | undefined = typeof indexedDB === 'undefined' ? undefined : createAnswerStore({ backend: createIdbAnswerBackend() });
if (answerStore && !loadRememberLines()) answerStore.setEnabled(false);

const sha256 = async (text: string): Promise<string | undefined> => {
  const subtle = typeof globalThis !== 'undefined' ? globalThis.crypto?.subtle : undefined;
  if (!subtle) return undefined;
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

export const answerMemory = createAnswerMemory({ store: answerStore, hash: sha256 });

/**
 * What a transcription service heard in this audio, asked of the service unless the same audio, provider, model and key terms were answered
 * before. The audio is hashed on its own first, so a long clip is not joined to the other parts of the question.
 */
export const rememberTranscript = async (
  audio: { base64: string; mimeType: string; keyTerms?: string[] },
  provider: string,
  model: string,
  work: () => Promise<TimedTranscript>,
  options?: RememberOptions,
): Promise<Remembered<TimedTranscript>> => {
  const digest = await sha256(audio.base64).catch(() => undefined);
  if (!digest) return { value: await work(), kept: false };
  return answerMemory.remember('transcript', [provider, model, audio.mimeType || '', JSON.stringify(audio.keyTerms || []), digest], work, transcriptCodec, options);
};

/** The kept replies of the text model for the Translate box and the translate tool, under the provider and model they were asked of. */
export const translationAnswers = (namespace: string) => answerMemory.promptKeeper('translation', namespace);
