// Clean voice for a clip of the Media Bin or the Voice page: the clip is decoded, cleaned (see voiceClean.ts) and made into a new clip, with
// what was found and done. Browser only. The new clip keeps the words, their timing and where the speech is: nothing here changes its length.
import type { MediaItem } from '../types';
import { decodeMediaItem } from './voiceSampleDecode';
import { encodeWav16 } from './voiceSample';
import { bytesToUrl } from './voiceStudio';
import { cleanVoice, describeClean, type CleanOptions, type CleanReport } from './voiceClean';

const baseName = (name: string) => (name || 'voice').replace(/\.[a-z0-9]{2,4}$/i, '') || 'voice';

export type CleanedClip = { item: MediaItem; report: CleanReport; summary: string };

/** A cleaned copy of an audio clip, or a sentence saying why it cannot be cleaned. The original is not touched. */
export const cleanMediaItem = async (item: MediaItem, options: CleanOptions = {}): Promise<CleanedClip> => {
  const decoded = await decodeMediaItem(item);
  const { samples, report } = cleanVoice(decoded.samples, decoded.rate, options);
  if (!samples.length || report.notes.some((note) => /no sound to clean/i.test(note))) throw new Error(`"${item.name}" has no sound to clean.`);
  const wav = encodeWav16(samples, decoded.rate);
  const cleaned: MediaItem = {
    ...item,
    id: `voice-clean-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${baseName(item.name)}_clean.wav`,
    url: bytesToUrl(wav, 'audio/wav'),
    duration: Math.round((samples.length / decoded.rate) * 1000) / 1000,
    source: 'generated',
    generatedBy: `${item.generatedBy ? `${item.generatedBy}, ` : ''}cleaned (Clean voice)`,
  };
  return { item: cleaned, report, summary: describeClean(report) };
};
