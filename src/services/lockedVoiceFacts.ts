// Plan 57, stage 6: reads what a character's locked voice says about itself (gender, accent) from the engine's own voice list.
// Browser side. Any failure (no desktop app, no key, offline) gives nothing, and the prompt stays as it was.
import type { ReferenceItem } from '../types';
import { profileFromLegacyFields, sanitizeProfile } from './characterVoice';
import { fetchElevenLabsVoices, type ElevenLabsVoice } from './elevenLabsService';
import { fetchEdgeVoices } from './voiceStudio';
import { factsFromEdgeVoice, factsFromElevenLabsVoice, type VoiceFacts } from './voiceTraits';

let elevenVoices: Promise<ElevenLabsVoice[]> | null = null;
const loadElevenVoices = () => {
  if (!elevenVoices) { elevenVoices = fetchElevenLabsVoices(); elevenVoices.catch(() => { elevenVoices = null; }); }
  return elevenVoices;
};

export const lockedVoiceFacts = async (character: ReferenceItem | undefined): Promise<VoiceFacts | null> => {
  if (!character) return null;
  const profile = sanitizeProfile(character.voiceProfile) || profileFromLegacyFields(character);
  if (!profile?.voice) return null;
  try {
    if (profile.engine === 'edge') return factsFromEdgeVoice(profile.voice, await fetchEdgeVoices().catch(() => []));
    if (profile.engine === 'elevenlabs') return factsFromElevenLabsVoice(profile.voice, await loadElevenVoices());
  } catch { /* no list: nothing to add */ }
  return null;
};
