// Plan 57, stage 6: a character the video model voices from the prompt is described to it in words. When the character's own voice
// type or voice notes are empty, they are filled from the voice locked for them: Edge gives gender and locale, ElevenLabs gives
// labels (gender, accent), every other engine gives nothing and the prompt stays as it is. Pure: the voice lists are passed in.
import { resolveVoiceType, type NarrationSpeaker, type VoiceType } from './videoNarrationPrompt.ts';

export type VoiceFacts = { gender?: 'male' | 'female'; accent?: string; locale?: string };

const gender = (value: unknown): VoiceFacts['gender'] => {
  const text = String(value || '').toLowerCase();
  return text === 'male' ? 'male' : text === 'female' ? 'female' : undefined;
};

/** From an Edge voice name ("en-IN-NeerjaNeural") and, when the list is known, its gender. */
export const factsFromEdgeVoice = (voiceName: string, voices: Array<{ name: string; locale?: string; gender?: string }> = []): VoiceFacts => {
  const entry = voices.find((voice) => voice.name === voiceName);
  const locale = entry?.locale || /^([a-z]{2,3}-[A-Za-z]{2,4})-/.exec(voiceName)?.[1];
  const found = gender(entry?.gender);
  return { ...(found ? { gender: found } : {}), ...(locale ? { locale } : {}) };
};

/** From ElevenLabs' labels for a voice ({ gender: "female", accent: "indian", ... }). */
export const factsFromElevenLabsVoice = (voiceId: string, voices: Array<{ voice_id: string; labels?: Record<string, string> }> = []): VoiceFacts => {
  const labels = voices.find((voice) => voice.voice_id === voiceId)?.labels || {};
  const found = gender(labels.gender);
  const accent = String(labels.accent || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  return { ...(found ? { gender: found } : {}), ...(accent ? { accent } : {}) };
};

/** "English as spoken in India" from "en-IN"; the accent label is used as it is when there is one. */
export const describeAccent = (facts: VoiceFacts): string => {
  if (facts.accent) return `${facts.accent} accent`;
  if (!facts.locale) return '';
  const [language, region] = facts.locale.split('-');
  try {
    const languageName = new Intl.DisplayNames(['en'], { type: 'language' }).of(language);
    const regionName = region ? new Intl.DisplayNames(['en'], { type: 'region' }).of(region.toUpperCase()) : '';
    if (languageName && regionName && languageName !== language && regionName !== region.toUpperCase()) return `${languageName} as spoken in ${regionName}`;
    if (languageName && languageName !== language) return languageName;
  } catch { /* an unknown code: no note */ }
  return '';
};

/** The voice type a locked voice implies. Only man and woman: no engine's gender label says "child". */
export const voiceTypeFromFacts = (facts: VoiceFacts): VoiceType | null => (facts.gender === 'male' ? 'man' : facts.gender === 'female' ? 'woman' : null);

/**
 * The speaker with what the locked voice says filled in. What the character's own text already says is never replaced: the voice type
 * only when none can be read, the notes only when empty. Returns the same speaker when the voice has nothing to add.
 */
export const completeSpeakerFromVoice = (speaker: NarrationSpeaker, facts: VoiceFacts | null | undefined): NarrationSpeaker => {
  if (!facts) return speaker;
  const out: NarrationSpeaker = { ...speaker };
  if (!resolveVoiceType(speaker)) {
    const type = voiceTypeFromFacts(facts);
    if (type) out.voiceType = type;
  }
  if (!String(speaker.voiceNotes || '').trim()) {
    const accent = describeAccent(facts);
    if (accent) out.voiceNotes = accent;
  }
  return out.voiceType === speaker.voiceType && out.voiceNotes === speaker.voiceNotes ? speaker : out;
};
