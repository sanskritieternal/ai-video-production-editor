// One narrator voice for the whole film. With "Video model speaks" every clip is generated on its own,
// so its voice is chosen again each time. A recorded voiceover is made once per line with the same
// provider and voice, then laid over clips that are filmed silent.

export type NarrationProvider = 'elevenlabs' | 'gemini' | 'minimax';
export const NARRATION_PROVIDERS: NarrationProvider[] = ['elevenlabs', 'gemini', 'minimax'];
export const NARRATION_PROVIDER_LABELS: Record<NarrationProvider, string> = { elevenlabs: 'ElevenLabs', gemini: 'Gemini voice', minimax: 'MiniMax voice' };

export type NarratorVoice = {
  provider: NarrationProvider;
  /** ElevenLabs voice id, a Gemini voice name (e.g. "Kore") or a MiniMax voice id. Empty uses the provider's default. */
  voice?: string;
};

export const isNarratorVoice = (value: unknown): value is NarratorVoice =>
  Boolean(value) && typeof value === 'object' && NARRATION_PROVIDERS.includes((value as NarratorVoice).provider);

export const GEMINI_VOICE_NAMES = ['Kore', 'Charon', 'Puck', 'Fenrir', 'Aoede', 'Orus', 'Zephyr', 'Leda'];

export type NarrationShot = { shot: number; voiceoverText?: string; voiceoverUrl?: string; voiceSource?: string; speakerType?: string };

/** Lines to record: shots that have text and no recording yet (or all of them when `redo` is set). */
export const shotsToRecord = (shots: NarrationShot[], redo = false): NarrationShot[] =>
  shots.filter((shot) => Boolean(shot.voiceoverText?.trim()) && (redo || !shot.voiceoverUrl));

/**
 * The warning for the "Video model speaks" mode: more than a few spoken clips will each get a voice of
 * the model's choosing. Null when the project already uses recordings or has few spoken lines.
 */
export const modelVoiceWarning = (shots: NarrationShot[], projectSource: string | undefined, threshold = 3): string | null => {
  const spoken = shots.filter((shot) => {
    if (!shot.voiceoverText?.trim()) return false;
    const source = shot.voiceSource || projectSource || 'auto';
    if (source === 'provider' || source === 'none') return false;
    return source === 'model' || !shot.voiceoverUrl;
  });
  if (spoken.length <= threshold) return null;
  return `${spoken.length} clips will be spoken by the video model, each generated alone, so the voice can differ from clip to clip. For one steady voice, record the narration once and film the clips silent.`;
};

/** Seconds a line is expected to take at a calm documentary pace, for a quick check against the clip length. */
export const estimateSpeechSeconds = (text: string, wordsPerMinute = 150): number => {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.round((words / wordsPerMinute) * 600) / 10;
};
