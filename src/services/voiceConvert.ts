// Changing the voice of a finished clip into a character's locked voice (the ElevenLabs voice changer, see elevenLabsConvert.ts).
// A line spoken by any engine, in any language it speaks, can be given one voice per character this way: the words, timing and
// delivery of the clip stay, the voice becomes the character's. Pure planning and naming for the Voice page and the agent tool.
import { ENGINE_NAMES, voiceForSpeaker, type CharacterLike } from './characterVoice.ts';
import { voiceLanguageCode } from './voiceTranslate.ts';

export type ConvertTarget = { voiceId: string; label: string; characterId?: string; characterName?: string };

export type ClipToConvert = {
  id: string;
  speaker: string | null;
  /** The voice the clip was spoken with. */
  voice?: { engine: string; voice: string };
  /** The voice the clip was already changed into, when it was. */
  convertedTo?: string;
};

export type ConversionPlan = {
  items: Array<{ clipId: string; target: ConvertTarget }>;
  skipped: Array<{ clipId: string; speaker: string | null; reason: string }>;
};

/**
 * Which clips to change and into what: a clip whose speaker is a project character with a usable locked ElevenLabs voice, unless
 * the clip already is in that voice. Only an ElevenLabs voice can be the target, so a character locked to another engine is skipped.
 */
export const planCharacterConversions = (clips: ClipToConvert[], characters: CharacterLike[]): ConversionPlan => {
  const plan: ConversionPlan = { items: [], skipped: [] };
  for (const clip of clips) {
    const skip = (reason: string) => plan.skipped.push({ clipId: clip.id, speaker: clip.speaker, reason });
    if (!clip.speaker) { skip('it has no speaker name'); continue; }
    const match = voiceForSpeaker(clip.speaker, characters);
    if (!match) { skip(`${clip.speaker} is not a character with a locked voice`); continue; }
    if (match.profile.engine !== 'elevenlabs') { skip(`${match.character.name}'s locked voice is on ${ENGINE_NAMES[match.profile.engine] || match.profile.engine}; only an ElevenLabs voice can be changed into`); continue; }
    const voiceId = match.profile.voice.trim();
    if ((clip.voice?.engine === 'elevenlabs' && clip.voice.voice === voiceId) || clip.convertedTo === voiceId) { skip('it is already in that voice'); continue; }
    plan.items.push({ clipId: clip.id, target: { voiceId, label: match.character.name, characterId: match.character.id, characterName: match.character.name } });
  }
  return plan;
};

/** "Meera Sharma (2 lines), Ravi (1 line)", in order of first appearance. */
export const describeTargets = (plan: ConversionPlan): string => {
  const counts = new Map<string, number>();
  for (const item of plan.items) counts.set(item.target.label, (counts.get(item.target.label) ?? 0) + 1);
  return [...counts].map(([label, count]) => `${label} (${count} line${count === 1 ? '' : 's'})`).join(', ');
};

/** The language ("hi") of the clip as far as its voice says: Edge and Azure voice names carry it, other voices do not. */
export const clipLanguage = (voice?: { engine: string; voice: string }): string =>
  (voice && (voice.engine === 'edge' || voice.engine === 'azure') ? voiceLanguageCode(voice.voice) : '');

/** True when the changed clip is about as long as the original (within 5%), so the word times of the original still fit it. */
export const keepsWordTimings = (original?: number, changed?: number, tolerance = 0.05): boolean =>
  Number.isFinite(original) && Number.isFinite(changed) && (original as number) > 0 && (changed as number) > 0
  && Math.abs((changed as number) - (original as number)) / (original as number) <= tolerance + 1e-9;

const baseOf = (name: string) => (String(name || '').replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_as_.*$/, '') || 'voice').slice(0, 48);
const slugOf = (label: string) => (String(label || '').replace(/[^\p{L}\p{M}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 24) || 'voice');

/** "Aria_Hello.mp3" changed into Meera: "Aria_Hello_as_Meera.mp3" (changing it again replaces the earlier "_as_…"). */
export const convertedFileName = (name: string, label: string): string => `${baseOf(name)}_as_${slugOf(label)}.mp3`;
