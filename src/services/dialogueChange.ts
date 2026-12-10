// Plan 57, stage 4: after a clip is filmed with the model speaking, the voice is changed to the character's locked ElevenLabs voice.
// Pure: which filmed shots are changed and which are left with the model's voice, and why. The work (reading the clip's sound,
// the voice changer request, taking the model's sound off the clip) is in the page.
import type { ReferenceItem, ShotPrompt } from '../types';
import { profileFromLegacyFields, sanitizeProfile } from './characterVoice.ts';
import { dialogueCapability, hasElevenLabsVoice, isOnScreenSpeaker, resolveDialogueVoice, shotVoiceCharacter } from './dialogueRoute.ts';
import { resolveVoiceSource, type SpeakingModelOptions } from './videoNarrationPrompt.ts';
import { speechTurnsOf } from './dialogueSequences.ts';

/**
 * The languages ElevenLabs' multilingual voice changer model lists (its models page, read in stage 0). Gujarati, Bengali, Telugu,
 * Kannada, Malayalam and Punjabi are not on it, so a film in one of those keeps the model's voice, with a sentence saying so.
 */
export const VOICE_CHANGER_LANGUAGES = new Set([
  'en', 'ja', 'zh', 'de', 'hi', 'fr', 'ko', 'pt', 'it', 'es', 'id', 'nl', 'tr', 'fil', 'pl', 'sv', 'bg', 'ro', 'ar', 'cs', 'el', 'fi', 'hr', 'ms', 'sk', 'da', 'ta', 'uk', 'ru',
]);

export type ChangeShot = Pick<ShotPrompt, 'shot' | 'speakerType' | 'voiceoverText' | 'voiceoverUrl' | 'voiceSource' | 'videoUrl' | 'audioRemoved'> & {
  dialogueVoice?: unknown; voiceCharacterId?: string; characters?: string[];
};

export type VoiceChangeJob = { shot: number; characterName: string; voiceId: string; label: string };
export type VoiceChangeSkip = { shot: number; reason: string };
export type VoiceChangePlan = { jobs: VoiceChangeJob[]; skipped: VoiceChangeSkip[] };

export type VoiceChangeInput = {
  shots: ChangeShot[];
  modelId: string | null | undefined;
  options?: SpeakingModelOptions;
  projectSource?: unknown;
  filmChoice?: unknown;
  references?: ReferenceItem[];
  /** The language code of the film's lines ("hi"), or '' when it is not known. */
  language?: string;
};

const engineName = (character: ReferenceItem): string => {
  const profile = sanitizeProfile(character.voiceProfile) || profileFromLegacyFields(character);
  return profile?.engine ? profile.engine.charAt(0).toUpperCase() + profile.engine.slice(1) : '';
};

/** The filmed speaking shots whose voice is changed, and the ones that keep the model's voice (each with the reason). Nothing is changed here. */
export const planVoiceChange = (input: VoiceChangeInput): VoiceChangePlan => {
  const jobs: VoiceChangeJob[] = [];
  const skipped: VoiceChangeSkip[] = [];
  const capability = dialogueCapability(input.modelId, input.options);
  const language = String(input.language || '').toLowerCase().split(/[-_]/)[0];
  for (const shot of [...input.shots].sort((a, b) => a.shot - b.shot)) {
    if (!isOnScreenSpeaker(shot) || !shot.videoUrl) continue;
    if (resolveVoiceSource(shot.voiceSource, input.projectSource) === 'none') continue;
    // Two speakers in one clip cannot be changed into one character's voice; the page names the shot.
    if (speechTurnsOf(shot, input.references).problem) continue;
    // Only a clip the model spoke itself is changed: a shot that was recorded, or that was told to speak or to take a recording, is left as it is.
    const choice = resolveDialogueVoice(shot.dialogueVoice, input.filmChoice);
    if (capability !== 'speaks' || (choice !== 'auto' && choice !== 'change')) continue;
    // Already changed (a recording was kept for it) or already stripped of the model's sound.
    if (shot.voiceoverUrl || shot.audioRemoved) continue;
    const character = shotVoiceCharacter(shot, input.references || []);
    if (!character) { skipped.push({ shot: shot.shot, reason: 'No character is set for this shot, so the model\'s voice was kept.' }); continue; }
    if (!hasElevenLabsVoice(character)) {
      const engine = engineName(character);
      skipped.push({ shot: shot.shot, reason: engine ? `${character.name}'s voice is on ${engine}, and only an ElevenLabs voice can replace a clip's voice, so the model's voice was kept.` : `${character.name} has no voice chosen, so the model's voice was kept.` });
      continue;
    }
    if (language && !VOICE_CHANGER_LANGUAGES.has(language)) {
      skipped.push({ shot: shot.shot, reason: `The voice changer does not list this film's language ("${language}"), so the model's voice was kept.` });
      continue;
    }
    const profile = (sanitizeProfile(character.voiceProfile) || profileFromLegacyFields(character))!;
    jobs.push({ shot: shot.shot, characterName: character.name, voiceId: profile.voice.trim(), label: character.name });
  }
  return { jobs, skipped };
};
