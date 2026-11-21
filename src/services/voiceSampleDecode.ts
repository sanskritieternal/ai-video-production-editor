// Reads an audio or video file (or a Media Bin item) into mono samples for the voice sample checks in voiceSample.ts.
// Browser only: it uses the browser's own decoder, which reads the audio of common audio and video files.
import type { MediaItem } from '../types';
import { getBase64FromUrl } from '../utils/helpers';
import { sliceRanges, type SampleInput } from './voiceSample';

/** Larger files are refused before decoding: the whole file is decoded into memory. */
export const MAX_SAMPLE_FILE_BYTES = 120 * 1024 * 1024;

const mixToMono = (buffer: AudioBuffer): Float32Array => {
  if (buffer.numberOfChannels === 1) return buffer.getChannelData(0).slice();
  const out = new Float32Array(buffer.length);
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < out.length; i += 1) out[i] += data[i] / buffer.numberOfChannels;
  }
  return out;
};

/** Decodes the bytes of an audio or video file. Throws a sentence naming the file when it cannot be read. */
export const decodeAudioBytes = async (bytes: ArrayBuffer, name: string): Promise<SampleInput> => {
  if (bytes.byteLength > MAX_SAMPLE_FILE_BYTES) throw new Error(`"${name}" is larger than ${Math.round(MAX_SAMPLE_FILE_BYTES / 1024 / 1024)} MB. Cut out the part where the person speaks first.`);
  const Context = (typeof window !== 'undefined' ? (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined);
  if (!Context) throw new Error('This browser cannot read audio files here.');
  const context = new Context();
  try {
    const buffer = await context.decodeAudioData(bytes.slice(0));
    return { name, samples: mixToMono(buffer), rate: buffer.sampleRate };
  } catch {
    throw new Error(`"${name}" could not be read as audio. Use a WAV, MP3, M4A or MP4 file with the voice in it.`);
  } finally {
    void context.close().catch(() => undefined);
  }
};

export const decodeAudioFile = async (file: File): Promise<SampleInput> => decodeAudioBytes(await file.arrayBuffer(), file.name);

const base64ToBuffer = (base64: string): ArrayBuffer => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
};

/** The sound of a Media Bin item (an audio clip, or the soundtrack of a video). */
export const decodeMediaItem = async (item: MediaItem): Promise<SampleInput> => {
  const { base64 } = await getBase64FromUrl(item.url);
  return decodeAudioBytes(base64ToBuffer(base64), item.name);
};

/** Several pieces of one clip as samples: the clip is decoded once and each range (seconds in the clip's own time) is cut out. */
export const decodeMediaRanges = async (item: MediaItem, ranges: Array<{ start: number; end: number; name: string }>): Promise<SampleInput[]> =>
  sliceRanges(await decodeMediaItem(item), ranges);
