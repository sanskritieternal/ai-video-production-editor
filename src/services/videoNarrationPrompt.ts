// A shot keeps its spoken line in `voiceoverText`, apart from the motion prompt. Video models
// that make their own sound only speak what the prompt tells them to, so a prompt without the
// line came back with ambience and music and no voice. This adds the line to the prompt that
// is sent; the shot's saved motion prompt is left alone.

export type NarrationSpeaker = {
  /** 'narrator' is an unseen voice; 'character' is someone in the shot. */
  type?: 'narrator' | 'character';
  name?: string;
  /** How the voice sounds, e.g. "Warm mid-range adult English voice, unhurried". */
  voiceNotes?: string;
  /** True for a reference that is never drawn (a narrator). */
  voiceOnly?: boolean;
  /** A man's or a woman's voice. When unset it is read from the voice notes if they say. */
  voiceGender?: VoiceGender;
};

export type VoiceGender = 'male' | 'female';
export const VOICE_GENDER_LABELS: Record<VoiceGender, string> = { male: 'Male voice', female: 'Female voice' };

/** Reads "male", "woman", "baritone" and the like from a voice description; null when it does not say. */
export const inferVoiceGender = (text: string | null | undefined): VoiceGender | null => {
  const value = String(text || '').toLowerCase();
  const female = /\b(female|woman|woman's|women|lady|girl|she|her|feminine|soprano|alto|contralto|mezzo)\b/.test(value);
  const male = /\b(male|man|man's|men|gentleman|boy|he|his|masculine|baritone|bass|tenor)\b/.test(value);
  if (female === male) return null;
  return female ? 'female' : 'male';
};

/** The voice a model is asked for: the chosen gender, else what the notes say, else null. */
export const resolveVoiceGender = (speaker: Pick<NarrationSpeaker, 'voiceGender' | 'voiceNotes'>): VoiceGender | null =>
  (speaker.voiceGender === 'male' || speaker.voiceGender === 'female' ? speaker.voiceGender : inferVoiceGender(speaker.voiceNotes));

export type SpeakingModelOptions = {
  /** Protocol of the self-hosted adapter, for 'custom-video'. */
  customProtocol?: string | null;
  /** The Kling "generate audio" switch on the Filming page. */
  klingAudio?: boolean;
  /** The LTX "generate audio" switch on the Filming page. */
  ltxAudio?: boolean;
  /** True when the model comes from the catalogue and its entry has an audio switch. */
  catalogAudio?: boolean;
};

/** Models that always write their own soundtrack when filmed from the Project pages. */
const ALWAYS_SPEAKING = new Set([
  'gemini-omni-1.1-flash',
  'seedance-2.0-fal', 'seedance-2.5-i2v-fal', 'seedance-2.5-t2v-fal',
  'grok-imagine-video', 'grok-imagine-i2v-fal',
]);
const KLING_WITH_AUDIO = new Set(['kling-v3-pro-t2v-fal', 'kling-v3-pro-i2v-fal', 'kling-o3-pro-fal']);

/**
 * Models that write their own soundtrack, speech included, from the prompt alone. Models that
 * take a recorded voiceover as input (LTX audio-to-video, Seedance Omni, Wan) are not in this
 * list: they speak the recording, not the prompt.
 */
export const modelSpeaksFromPrompt = (modelId: string | null | undefined, options: SpeakingModelOptions | string | null = {}): boolean => {
  const settings: SpeakingModelOptions = typeof options === 'string' ? { customProtocol: options } : (options || {});
  const id = String(modelId || '').toLowerCase();
  if (id === 'custom-video') return settings.customProtocol === 'veo-studio';
  if (id.startsWith('veo')) return true;
  if (ALWAYS_SPEAKING.has(id)) return true;
  if (KLING_WITH_AUDIO.has(id)) return Boolean(settings.klingAudio);
  if (id === 'ltx-2.3-pro') return Boolean(settings.ltxAudio);
  return Boolean(settings.catalogAudio);
};

// ---------------------------------------------------------------------------
// Voice source: who speaks a shot's line.

/**
 * 'auto'     a recorded voiceover wins; without one, a speaking model says the line.
 * 'model'    the video model says the line, even when a recording exists.
 * 'provider' the recorded voiceover is the voice; the clip is filmed without speech.
 * 'none'     no voice at all; ambience and music only.
 */
export type VoiceSource = 'auto' | 'model' | 'provider' | 'none';
export const VOICE_SOURCES: VoiceSource[] = ['auto', 'model', 'provider', 'none'];
export const VOICE_SOURCE_LABELS: Record<VoiceSource, string> = {
  auto: 'Automatic',
  model: 'Video model speaks',
  provider: 'Recorded voiceover',
  none: 'No voice',
};
export const VOICE_SOURCE_HINTS: Record<VoiceSource, string> = {
  auto: 'A shot with a recorded voiceover is filmed without speech; any other shot has its line spoken by the video model.',
  model: 'The video model speaks each shot\'s line. The voice is described in words and can differ from clip to clip.',
  provider: 'Clips are filmed without speech. The voice is the recorded voiceover, the same in every shot.',
  none: 'Clips are filmed with ambience and music only.',
};
export const isVoiceSource = (value: unknown): value is VoiceSource => VOICE_SOURCES.includes(value as VoiceSource);

/** The shot's own choice, else the project's, else automatic. */
export const resolveVoiceSource = (shotSource: unknown, projectSource: unknown): VoiceSource =>
  (isVoiceSource(shotSource) ? shotSource : isVoiceSource(projectSource) ? projectSource : 'auto');

export const NO_SPEECH_SENTENCE = 'Audio: ambience and music only. No voice-over, no dialogue, nobody speaks or moves their lips. No subtitles, no on-screen text.';

export type VoicePlan = {
  /** 'line': the model says the line. 'silent': the model is told not to speak. 'unchanged': the prompt is sent as it is. */
  mode: 'line' | 'silent' | 'unchanged';
  /** Something the user should know about this shot, when the choice cannot be met. */
  note?: string;
};

export const planVoice = (input: { source: VoiceSource; modelSpeaks: boolean; hasLine: boolean; hasRecording: boolean }): VoicePlan => {
  const { source, modelSpeaks, hasLine, hasRecording } = input;
  if (source === 'none') return { mode: modelSpeaks ? 'silent' : 'unchanged' };
  if (source === 'provider') {
    return { mode: modelSpeaks ? 'silent' : 'unchanged', note: hasLine && !hasRecording ? 'No recorded voiceover yet, so this clip has no voice.' : undefined };
  }
  if (source === 'model') {
    if (!hasLine) return { mode: 'unchanged' };
    return modelSpeaks ? { mode: 'line' } : { mode: 'unchanged', note: 'This video model does not speak, so the clip has no voice.' };
  }
  // Automatic: what the editor did before there was a choice.
  if (hasRecording) return { mode: 'unchanged' };
  return modelSpeaks && hasLine ? { mode: 'line' } : { mode: 'unchanged' };
};

const squash = (value: string) => value.replace(/\s+/g, ' ').trim();
const comparable = (value: string) => squash(value).toLowerCase().replace(/[“”"'‘’]/g, '');

/** Quotes inside the line would end the quoted speech early. */
const quoteLine = (line: string) => `"${squash(line).replace(/["“”]/g, "'")}"`;

const voiceClause = (notes?: string) => {
  const text = squash(notes || '').replace(/[.;,\s]+$/, '');
  return text ? ` Voice: ${text.length > 160 ? `${text.slice(0, 160).replace(/\s+\S*$/, '')}` : text}.` : '';
};

export const buildNarrationSentence = (line: string, speaker: NarrationSpeaker = {}): string => {
  const spoken = squash(line);
  if (!spoken) return '';
  const name = squash(speaker.name || '');
  const unseen = speaker.type !== 'character' || speaker.voiceOnly === true;
  // Every clip is generated on its own, so the voice is pinned down as far as words can: its
  // gender is named in the same words each time, and the model is told it is one fixed speaker.
  const gender = resolveVoiceGender(speaker);
  const person = gender === 'male' ? 'man' : gender === 'female' ? 'woman' : 'speaker';
  const fixed = gender
    ? ` The voice is one adult ${person}, the same ${person} in every clip of this film: do not change the voice's gender, age, pitch or accent.`
    : ' The voice is one speaker, the same in every clip of this film: do not change its age, pitch or accent.';
  if (unseen) {
    return `Audio: an off-screen ${gender ? `${gender} ` : ''}narrator says in voice-over: ${quoteLine(spoken)}${voiceClause(speaker.voiceNotes)}${fixed} `
      + 'The narrator is never seen and nobody on screen speaks or moves their lips. Keep music and ambience quiet under the voice. No subtitles, no on-screen text.';
  }
  return `Audio: ${name || 'The character'} says: ${quoteLine(spoken)}${voiceClause(speaker.voiceNotes)}${fixed} No subtitles, no on-screen text.`;
};

/** Tells a model that makes its own sound not to add speech. Returns the prompt unchanged when it already says so. */
export const withoutSpeech = (prompt: string): string => {
  const body = String(prompt || '').trim();
  if (!body || body.includes(NO_SPEECH_SENTENCE)) return body;
  return `${body}${/[.!?"”]$/.test(body) ? '' : '.'} ${NO_SPEECH_SENTENCE}`;
};

/** The prompt to send for a shot, following its voice plan. */
export const applyVoicePlan = (prompt: string, plan: VoicePlan, line: string | null | undefined, speaker: NarrationSpeaker = {}): string => (
  plan.mode === 'line' ? withNarration(prompt, line, speaker) : plan.mode === 'silent' ? withoutSpeech(prompt) : String(prompt || '').trim()
);

/**
 * The prompt to send for a shot with a spoken line. Returns the prompt unchanged when there is
 * no line or the prompt already carries it (a hand-written prompt, or a second pass).
 */
export const withNarration = (prompt: string, line: string | null | undefined, speaker: NarrationSpeaker = {}): string => {
  const body = String(prompt || '').trim();
  const spoken = squash(String(line || ''));
  if (!body || !spoken) return body;
  if (comparable(body).includes(comparable(spoken))) return body;
  const sentence = buildNarrationSentence(spoken, speaker);
  return `${body.replace(/\s+$/, '')}${/[.!?"”]$/.test(body) ? '' : '.'} ${sentence}`;
};
