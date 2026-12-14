/**
 * Which audio clip counts as a voice, for the pacing numbers on the Export page. The export itself lowers the music under the same
 * clips (`audioRoleOf` in electron/export-autoduck.js, which cannot be imported from here because it is a CommonJS file the desktop
 * app loads). The rule is written twice on purpose and `voiceClip.test.ts` fails when the two disagree, so the "Voices speak for"
 * line and the lowering always mean the same clips.
 *
 * A voice is an audio clip with word times or speech runs, or one whose maker is a voice maker (voice, narration, speech, tts, dub,
 * dialogue, ElevenLabs, Edge).
 */
import type { MediaItem } from '../../types';

export const VOICE_MAKER = /\b(voice|voiceover|narrat|speech|tts|dub|dialog|elevenlabs|edge)/i;

export const isVoiceMedia = (item: Pick<MediaItem, 'type' | 'wordTimings' | 'speechRuns' | 'generatedBy'> | undefined | null): boolean => {
  if (!item || item.type !== 'audio') return false;
  if ((Array.isArray(item.wordTimings) && item.wordTimings.length > 0) || (Array.isArray(item.speechRuns) && item.speechRuns.length > 0)) return true;
  return typeof item.generatedBy === 'string' && VOICE_MAKER.test(item.generatedBy);
};
