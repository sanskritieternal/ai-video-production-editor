// Which voice speaks a line (plan 55 stage 3). One rule for the Narrator panel and for a shot's voiceover, so a voice locked on the
// Character Sheet or the Voice page is the voice Filming uses. Pure code (no browser), so it runs under node's test runner.
//
// The order, first one that can speak wins:
//   1. a voice endpoint picked in Project Hub (it speaks with its own voice; the cast's voices mean nothing to it),
//   2. the voice locked for the shot's character,
//   3. the narrator: a character's locked voice, or the narrator's own voice,
//   4. the Settings default (ElevenLabs, MiniMax or a voice endpoint).
// The answer says which one was used, and why an earlier one was passed over, so the screen can tell the user.

import { describeProfile, profileFromLegacyFields, profileSettings, profileUnusableReason, sanitizeProfile, type CharacterVoiceProfile, type LegacyVoiceFields, type VoiceSettingsLike } from './characterVoice.ts';
import { DEFAULT_VOICES, type VoiceEngineId } from './voiceDefaults.ts';
import { narratorOwnProfile, type NarratorVoice } from './narratorVoice.ts';

/** The Settings, AI providers, Defaults choice for voice. */
export type DefaultVoiceProvider = VoiceEngineId;

export type VoiceCharacter = { id: string; name: string; type?: string; voiceProfile?: CharacterVoiceProfile } & LegacyVoiceFields;

export type VoiceSource = 'hub-endpoint' | 'character' | 'narrator-character' | 'narrator' | 'default';

export type ResolvedVoice =
  | { via: 'endpoint'; endpoint: string; source: VoiceSource; label: string; notes: string[] }
  | { via: 'engine'; settings: VoiceSettingsLike & { outputFormat?: string }; source: VoiceSource; label: string; characterName?: string; notes: string[] };

export type ResolveInput = {
  /** The character the shot is spoken by, when it has one. */
  character?: VoiceCharacter | null;
  /** Every character, to find the narrator's character. */
  characters?: VoiceCharacter[];
  narrator?: NarratorVoice;
  /** The voice endpoint picked in Project Hub, or ''. */
  hubEndpoint?: string;
  /** The Settings default voice and, under "custom", the voice endpoint model saved with it. */
  defaults: { provider: DefaultVoiceProvider; endpoint?: string };
};

/** The locked voice of a character: its voice profile, or the old ElevenLabs id kept from before voices were locked. */
const profileOf = (character: VoiceCharacter): CharacterVoiceProfile | undefined => sanitizeProfile(character.voiceProfile) || profileFromLegacyFields(character);

const engineVoice = (profile: CharacterVoiceProfile, source: VoiceSource, notes: string[], character?: VoiceCharacter): ResolvedVoice => {
  const outputFormat = profile.engine === 'elevenlabs' ? character?.elevenLabsOutputFormat?.trim() : '';
  return {
    via: 'engine', source, notes, characterName: character?.name,
    settings: { ...profileSettings(profile), ...(outputFormat ? { outputFormat } : {}) },
    label: describeProfile(profile),
  };
};

/** The character's voice if it has one that can speak; otherwise why not. */
const characterVoice = (character: VoiceCharacter): { profile: CharacterVoiceProfile } | { why: string } => {
  const profile = profileOf(character);
  if (!profile) return { why: `${character.name} has no voice chosen.` };
  const unusable = profileUnusableReason(profile);
  return unusable ? { why: `${character.name}'s voice cannot be used: ${unusable}` } : { profile };
};

export const resolveVoice = (input: ResolveInput): ResolvedVoice => {
  const notes: string[] = [];
  if (input.hubEndpoint) return { via: 'endpoint', endpoint: input.hubEndpoint, source: 'hub-endpoint', label: 'Your voice endpoint', notes };

  if (input.character) {
    const found = characterVoice(input.character);
    if ('profile' in found) return engineVoice(found.profile, 'character', notes, input.character);
    notes.push(found.why);
  }

  const narrator = input.narrator;
  if (narrator?.characterId) {
    const person = (input.characters || []).find((entry) => entry.id === narrator.characterId);
    if (!person) notes.push('The character chosen as narrator is not in this project any more.');
    else {
      const found = characterVoice(person);
      if ('profile' in found) return engineVoice(found.profile, 'narrator-character', notes, person);
      notes.push(`The narrator: ${found.why}`);
    }
  } else {
    const own = narratorOwnProfile(narrator);
    if (own) {
      const unusable = profileUnusableReason(own);
      if (!unusable) return engineVoice(own, 'narrator', notes);
      notes.push(`The narrator's voice cannot be used: ${unusable}`);
    }
  }

  const { provider, endpoint } = input.defaults;
  if (provider === 'custom' && endpoint) return { via: 'endpoint', endpoint, source: 'default', label: 'The voice endpoint saved as the default', notes };
  const base: VoiceSettingsLike = { engine: provider, voice: DEFAULT_VOICES[provider] ?? '', rate: 0, pitch: 0, volume: 0 };
  return { via: 'engine', source: 'default', notes, settings: base, label: describeProfile({ ...base, lockedAt: '' }) };
};

/** The voice that speaks and whose it is: "Edge · Madhur (the narrator, Ravi's voice)". */
export const describeVoiceUsed = (resolved: ResolvedVoice): string => {
  const whose = resolved.source === 'hub-endpoint' ? 'the voice endpoint picked for this project'
    : resolved.source === 'character' ? `${resolved.via === 'engine' ? resolved.characterName : ''}'s voice`
      : resolved.source === 'narrator-character' ? `the narrator, ${resolved.via === 'engine' ? resolved.characterName : ''}'s voice`
        : resolved.source === 'narrator' ? 'the narrator voice'
          : 'the default voice from Settings';
  return `${resolved.label} (${whose})`;
};

/** The voice used, then a sentence for each choice that was passed over: "Edge · Madhur (Ravi's voice). Maya has no voice chosen." */
export const describeResolved = (resolved: ResolvedVoice): string => {
  const used = describeVoiceUsed(resolved);
  const notes = resolved.notes.map((note) => (note.endsWith('.') ? note.slice(0, -1) : note));
  return notes.length ? `${used}. ${notes.join('. ')}.` : used;
};
