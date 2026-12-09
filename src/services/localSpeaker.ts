// The offline speaker tools in the page (research B4 and D8): what the desktop app reports about their models, and the two things they do
// with a clip from the Media Bin: fingerprint its voice and find who speaks when. The models run in the desktop app (electron/local-speaker.js).
// The sound is decoded here (the browser reads every format), cut down to what is needed and sent as plain numbers.
import type { MediaItem } from '../types';
import { decodeMediaItem } from './voiceSampleDecode';
import { cutSamples, resampleLinear, SPEAKER_RATE, stretchForFingerprint } from './speakerAudio';
import { tidyTurns, type Turn } from './speakerTurns';
import { checkDrift, describeDrift, type DriftInput, type ExternalReference } from './voiceDrift';
import { compareWithReference, makeReference, type ReferenceCheck, type VoiceReference } from './voiceReference';

export type LocalSpeakerStatus = {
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
  limits: { embedSeconds: number; diarizeSeconds: number; maxSpeakers: number };
};

let knownInstalled: boolean | undefined;
export const knownSpeakerToolsInstalled = (): boolean | undefined => knownInstalled;
export const rememberSpeakerToolsInstalled = (installed: boolean): void => { knownInstalled = installed; };

export const isSpeakerBridgeAvailable = (): boolean => typeof window !== 'undefined' && Boolean(window.electron?.localSpeaker);

/** The desktop app's report on the speaker tools, or null in a browser. */
export const fetchLocalSpeakerStatus = async (): Promise<LocalSpeakerStatus | null> => {
  const bridge = typeof window !== 'undefined' ? window.electron?.localSpeaker : undefined;
  if (!bridge) return null;
  const status = await bridge.status();
  rememberSpeakerToolsInstalled(status.installed);
  return status;
};

const bridgeOrThrow = () => {
  const bridge = typeof window !== 'undefined' ? window.electron?.localSpeaker : undefined;
  if (!bridge) throw new Error('The speaker tools run in the desktop app.');
  return bridge;
};

export type Fingerprint = { id: string; name: string; seconds: number; embedding: Float32Array | null; error?: string };

/** Fingerprints the voice of each clip: the part where it speaks, at most 20 s of it. A clip that cannot be read comes back with an error and no fingerprint. */
export const fingerprintClips = async (items: MediaItem[], onProgress?: (done: number, total: number) => void): Promise<Fingerprint[]> => {
  const bridge = bridgeOrThrow();
  const out: Fingerprint[] = [];
  let done = 0;
  for (const item of items) {
    try {
      const decoded = await decodeMediaItem(item);
      const stretch = stretchForFingerprint(decoded.samples, decoded.rate);
      if (!stretch.samples.length) { out.push({ id: item.id, name: item.name, seconds: 0, embedding: null, error: 'No sound in this clip.' }); continue; }
      // At the model's own rate: a third of the numbers to send, and the same answer.
      const rate = decoded.rate > SPEAKER_RATE ? SPEAKER_RATE : decoded.rate;
      const samples = resampleLinear(stretch.samples, decoded.rate, rate);
      const result = await bridge.embed({ clips: [{ samples, rate }] });
      if (!result.ok) throw new Error(result.error || 'The fingerprint failed.');
      out.push({ id: item.id, name: item.name, seconds: stretch.seconds, embedding: result.embeddings?.[0] ?? null });
    } catch (error) {
      out.push({ id: item.id, name: item.name, seconds: 0, embedding: null, error: error instanceof Error ? error.message : String(error) });
    }
    done += 1;
    onProgress?.(done, items.length);
  }
  return out;
};

/** `asked` is the number of speakers the caller said (0 when it did not); `speakers` is how many were found. */
export type DiarizeResult = { turns: Turn[]; speakers: number; asked: number; seconds: number; workMs: number; /** The asked-for count was not reached and the search for it was stopped to stay in time. */ stoppedEarly?: boolean };

/** Who speaks when in a clip (or in a range of it, in the clip's own seconds). `speakers` is how many people speak, when known: it makes the result far better. */
export const diarizeClip = async (item: MediaItem, options: { speakers?: number; threshold?: number; from?: number; to?: number } = {}): Promise<DiarizeResult> => {
  const bridge = bridgeOrThrow();
  const decoded = await decodeMediaItem(item);
  const from = Math.max(0, options.from ?? 0);
  const to = options.to ?? decoded.samples.length / decoded.rate;
  const part = cutSamples(decoded.samples, decoded.rate, from, to);
  const samples = resampleLinear(part, decoded.rate, SPEAKER_RATE);
  const result = await bridge.diarize({ samples, rate: SPEAKER_RATE, ...(options.speakers ? { numSpeakers: options.speakers } : {}), ...(options.threshold ? { threshold: options.threshold } : {}) });
  if (!result.ok) throw new Error(result.error || 'The speaker analysis failed.');
  // The turns are in the range's own time; they are moved back to the clip's.
  const turns = tidyTurns((result.segments || []).map((segment) => ({ ...segment, start: segment.start + from, end: segment.end + from })), decoded.samples.length / decoded.rate);
  return { turns, speakers: new Set(turns.map((turn) => turn.speaker)).size, asked: result.asked ?? 0, seconds: samples.length / SPEAKER_RATE, workMs: result.workMs ?? 0, ...(result.stoppedEarly ? { stoppedEarly: true } : {}) };
};

export type DriftClip = { id: string; name: string; group?: string | null; item: MediaItem };

/** Fingerprints the clips and checks each against its voice's reference (or against `referenceId`). */
export const checkClipsForDrift = async (clips: DriftClip[], options: { referenceId?: string; references?: Record<string, ExternalReference>; onProgress?: (done: number, total: number) => void } = {}) => {
  const prints = await fingerprintClips(clips.map((clip) => clip.item), options.onProgress);
  const inputs: DriftInput[] = clips.map((clip, index) => ({ id: clip.id, name: clip.name, group: clip.group, seconds: prints[index].seconds, embedding: prints[index].embedding }));
  const result = checkDrift(inputs, { referenceId: options.referenceId, references: options.references });
  // A clip that could not be read says why, in place of the generic note.
  const rows = result.rows.map((row, index) => (prints[index].error ? { ...row, note: prints[index].error } : row));
  return { ...result, rows, summary: describeDrift({ ...result, rows }) };
};

/** Keeps the voice of a clip as a character's reference: only its fingerprint is kept, never the clip. */
export const referenceFromClip = async (item: MediaItem, label: string): Promise<ReturnType<typeof makeReference>> => {
  const [print] = await fingerprintClips([item]);
  if (print.error) return { ok: false, message: print.error };
  return makeReference({ embedding: print.embedding, seconds: print.seconds, label });
};

/** How a new line compares with a character's reference (the same bands as the drift check). */
export const checkLineAgainstReference = async (item: MediaItem, reference: VoiceReference): Promise<ReferenceCheck> => {
  const [print] = await fingerprintClips([item]);
  if (print.error) return { verdict: 'too-short', similarity: null, note: print.error };
  return compareWithReference(reference, print.embedding, print.seconds);
};
