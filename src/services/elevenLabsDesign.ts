// Design a voice from a description with ElevenLabs ("Text to Voice"), for a character who has no recording to copy.
// The requests follow ElevenLabs' API reference (read 2026-11-21):
//   POST /v1/text-to-voice/design  JSON { voice_description (20–1000 characters, required), text (100–1000 characters) or
//     auto_generate_text } with the query output_format; it answers { previews: [{ audio_base_64, generated_voice_id, media_type,
//     duration_secs, language }], text }: a few voices that fit the description, each as a preview.
//   POST /v1/text-to-voice  JSON { voice_name, voice_description (20–1000), generated_voice_id }; it answers the new voice with its
//     voice_id, which then speaks like any voice of the account.
// What the reference does not say, this file does not guess: how many previews come back, what they cost, and how many voices the
// plan allows (the failure sentences name a refusal, they do not predict one). A designed voice is not a real person's, so there is
// no one to ask for agreement; it stays in the user's ElevenLabs account until they delete it there.
// No browser imports: the key and fetch are passed in or read lazily, so this runs under node's test runner.
import { ELEVENLABS_API_BASE, ELEVENLABS_KEY_STORAGE, extractElevenLabsMessage } from './elevenLabsClone.ts';

export const DESIGN_RULES = { minDescription: 20, maxDescription: 1000, minText: 100, maxText: 1000 } as const;

/** Previews are short; a smaller audio format keeps the answer light. */
const PREVIEW_FORMAT = 'mp3_44100_64';

export class DesignError extends Error {
  code: string;
  status?: number;
  constructor(message: string, code: string, status?: number) { super(message); this.name = 'DesignError'; this.code = code; this.status = status; }
}

export type DesignInput = {
  /** The voice in words: who, how old, how it sounds, how it speaks. */
  description: string;
  /** What the previews say (100–1000 characters), in the language to be heard; empty lets ElevenLabs write a text that fits. */
  text?: string;
};

export type DesignRequest = { url: string; headers: Record<string, string>; body: string };

const tidy = (value: string) => String(value || '').replace(/\s+/g, ' ').trim();
const storedKey = (): string => {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem(ELEVENLABS_KEY_STORAGE) || '' : ''; } catch { return ''; }
};

/** The words for the voice, checked against the reference's limits, or a DesignError that says what to change. */
export const checkDescription = (description: string): string => {
  const text = tidy(description);
  if (text.length < DESIGN_RULES.minDescription) throw new DesignError(`Describe the voice in at least ${DESIGN_RULES.minDescription} characters (it has ${text.length}): who speaks, how old, how the voice sounds.`, 'BAD_INPUT');
  if (text.length > DESIGN_RULES.maxDescription) throw new DesignError(`The description is too long: ${DESIGN_RULES.maxDescription} characters at most (it has ${text.length}).`, 'BAD_INPUT');
  return text;
};

/** The request for the previews. The key goes in the header only. */
export const buildDesignRequest = (input: DesignInput, apiKey: string, base: string = ELEVENLABS_API_BASE): DesignRequest => {
  const description = checkDescription(input.description);
  const text = String(input.text || '').trim();
  if (text && (text.length < DESIGN_RULES.minText || text.length > DESIGN_RULES.maxText)) {
    throw new DesignError(`The text the previews say must be ${DESIGN_RULES.minText} to ${DESIGN_RULES.maxText} characters (it has ${text.length}), or empty to let ElevenLabs write one.`, 'BAD_INPUT');
  }
  const key = String(apiKey || '').trim();
  if (!key) throw new DesignError('Add your ElevenLabs key in Settings first.', 'NO_KEY');
  return {
    url: `${base.replace(/\/+$/, '')}/text-to-voice/design?output_format=${PREVIEW_FORMAT}`,
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ voice_description: description, ...(text ? { text } : { auto_generate_text: true }) }),
  };
};

export type VoicePreview = { generatedVoiceId: string; mediaType: string; base64: string; seconds?: number; language?: string };

/** The previews in an answer, or a DesignError when it holds none. */
export const parsePreviews = (json: unknown): { previews: VoicePreview[]; text: string } => {
  const record = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  const list = Array.isArray(record.previews) ? record.previews : [];
  const previews = list.flatMap((entry): VoicePreview[] => {
    const item = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    if (typeof item.generated_voice_id !== 'string' || !item.generated_voice_id || typeof item.audio_base_64 !== 'string' || !item.audio_base_64) return [];
    return [{
      generatedVoiceId: item.generated_voice_id,
      mediaType: typeof item.media_type === 'string' && item.media_type ? item.media_type : 'audio/mpeg',
      base64: item.audio_base_64,
      ...(typeof item.duration_secs === 'number' && Number.isFinite(item.duration_secs) ? { seconds: item.duration_secs } : {}),
      ...(typeof item.language === 'string' && item.language ? { language: item.language } : {}),
    }];
  });
  if (!previews.length) throw new DesignError('ElevenLabs answered without any voice to listen to. Describe the voice differently and try again.', 'NO_PREVIEWS');
  return { previews, text: typeof record.text === 'string' ? record.text : '' };
};

export type CreateInput = { name: string; description: string; generatedVoiceId: string };

/** The request that makes a preview into a voice of the account. */
export const buildCreateRequest = (input: CreateInput, apiKey: string, base: string = ELEVENLABS_API_BASE): DesignRequest => {
  const name = tidy(input.name);
  if (!name) throw new DesignError('Give the voice a name.', 'BAD_INPUT');
  if (name.length > 80) throw new DesignError('The voice name is too long (80 characters at most).', 'BAD_INPUT');
  const generatedVoiceId = String(input.generatedVoiceId || '').trim();
  if (!generatedVoiceId) throw new DesignError('Choose one of the previews first.', 'BAD_INPUT');
  const description = checkDescription(input.description);
  const key = String(apiKey || '').trim();
  if (!key) throw new DesignError('Add your ElevenLabs key in Settings first.', 'NO_KEY');
  return {
    url: `${base.replace(/\/+$/, '')}/text-to-voice`,
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ voice_name: name, voice_description: description, generated_voice_id: generatedVoiceId }),
  };
};

/** The id of the new voice in the answer, or a DesignError when there is none. */
export const parseCreatedVoice = (json: unknown): string => {
  const record = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  const voiceId = typeof record.voice_id === 'string' ? record.voice_id.trim() : '';
  if (!voiceId) throw new DesignError('ElevenLabs answered without a voice id, so no voice was made.', 'NO_VOICE');
  return voiceId;
};

const PLAN_WORDS = /subscription|plan\b|upgrade|tier|can_not_use|not available (on|for) your/i;
const SLOT_WORDS = /voice.?limit|too many voices|maximum number of voices|limit.*voices|voices.*limit/i;

/** A failure in plain words, with what to do. */
export const explainDesignFailure = (status: number, bodyText: string): string => {
  const said = extractElevenLabsMessage(bodyText);
  const tail = said ? ` ElevenLabs said: ${said}` : '';
  const body = String(bodyText || '').slice(0, 2000);
  if (status === 401) return `ElevenLabs refused the key (HTTP 401). Check your ElevenLabs key in Settings.${tail}`;
  if (SLOT_WORDS.test(body)) return `Your ElevenLabs account has no room for another voice. Delete one you do not need at elevenlabs.io, then try again.${tail}`;
  if (status === 402 || PLAN_WORDS.test(body)) return `Your ElevenLabs plan or credits do not allow this (HTTP ${status}). Designing a voice needs credits and a plan that includes it.${tail}`;
  if (status === 403) return `ElevenLabs refused the request (HTTP 403). The key may lack access to voices.${tail}`;
  if (status === 409) return `ElevenLabs could not do this now (HTTP 409).${tail || ' The preview may have expired: make the previews again.'}`;
  if (status === 400 || status === 422) return `ElevenLabs did not accept the description (HTTP ${status}). Describe the voice in plain words: who speaks, how old, how it sounds.${tail}`;
  if (status === 429) return 'ElevenLabs is rate-limiting this key (HTTP 429). Wait a minute and try again.';
  if (status >= 500) return `ElevenLabs had a problem (HTTP ${status}). Try again later.${tail}`;
  return `ElevenLabs answered HTTP ${status}.${tail}`;
};

export type DesignOptions = { apiKey?: string; fetchImpl?: typeof fetch; base?: string; timeoutMs?: number };

const post = async (request: DesignRequest, options: DesignOptions, what: string): Promise<unknown> => {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 180_000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(request.url, { method: 'POST', headers: request.headers, body: request.body, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) throw new DesignError(`ElevenLabs did not answer within ${Math.round(timeoutMs / 1000)} seconds. ${what} may still have used credits; check your ElevenLabs account before trying again.`, 'TIMEOUT');
    throw new DesignError(`Could not reach ElevenLabs (${error instanceof Error ? error.message : String(error)}). Check your internet connection.`, 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
  const text = await response.text().catch(() => '');
  if (!response.ok) throw new DesignError(explainDesignFailure(response.status, text), `HTTP_${response.status}`, response.status);
  try { return JSON.parse(text); } catch { return undefined; }
};

/** Asks ElevenLabs for voices that fit the description. Every failure is a DesignError whose message says what to do. */
export const designVoicePreviews = async (input: DesignInput, options: DesignOptions = {}): Promise<{ previews: VoicePreview[]; text: string }> =>
  parsePreviews(await post(buildDesignRequest(input, options.apiKey ?? storedKey(), options.base), options, 'The previews'));

/** Makes the chosen preview a voice of the account and returns its id. */
export const createDesignedVoice = async (input: CreateInput, options: DesignOptions = {}): Promise<string> =>
  parseCreatedVoice(await post(buildCreateRequest(input, options.apiKey ?? storedKey(), options.base), options, 'The voice'));

/** The address an audio element plays a preview from. */
export const previewUrl = (preview: Pick<VoicePreview, 'mediaType' | 'base64'>): string => `data:${preview.mediaType};base64,${preview.base64}`;
