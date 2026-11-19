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
};

/** Models that write their own soundtrack, speech included, from the prompt alone. */
export const modelSpeaksFromPrompt = (modelId: string | null | undefined, customProtocol?: string | null): boolean => {
  const id = String(modelId || '').toLowerCase();
  if (id === 'custom-video') return customProtocol === 'veo-studio';
  return id.startsWith('veo');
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
  if (unseen) {
    return `Audio: an off-screen narrator says in voice-over: ${quoteLine(spoken)}${voiceClause(speaker.voiceNotes)} `
      + 'The narrator is never seen and nobody on screen speaks or moves their lips. Keep music and ambience quiet under the voice. No subtitles, no on-screen text.';
  }
  return `Audio: ${name || 'The character'} says: ${quoteLine(spoken)}${voiceClause(speaker.voiceNotes)} No subtitles, no on-screen text.`;
};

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
