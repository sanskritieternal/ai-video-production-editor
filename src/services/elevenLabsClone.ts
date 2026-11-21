// Make an ElevenLabs voice from voice samples ("Instant Voice Cloning"). The request follows ElevenLabs' reference
// (read 2026-11-21): POST /v1/voices/add as multipart form data with a required `name` and `files`, and optional
// `description` and `remove_background_noise`; it answers with `voice_id`, `requires_verification` and, when the samples
// match a protected voice in its library, `library_voice_match`.
// What the reference does not say, this file does not guess: file limits (the app keeps samples to 90 s in one WAV
// of about 4 MB) and how to delete a voice (the Voice page tells the user to do it in their ElevenLabs account).
// The sample leaves this computer, so the page asks the user and records who agreed (characterVoice.checkConsent) first.
// No browser imports: the key and fetch are passed in or read lazily, so this runs under node's test runner.

export const ELEVENLABS_API_BASE = 'https://api.elevenlabs.io/v1';
export const ELEVENLABS_KEY_STORAGE = 'elevenlabs_api_key';
const MAX_SAMPLE_BYTES = 10 * 1024 * 1024;

export class CloneError extends Error {
  code: string;
  status?: number;
  constructor(message: string, code: string, status?: number) { super(message); this.name = 'CloneError'; this.code = code; this.status = status; }
}

export type CloneInput = {
  /** The voice's name in the ElevenLabs account. */
  name: string;
  /** One WAV file: the tidied, joined samples. */
  wav: Uint8Array;
  description?: string;
  /** ElevenLabs' own noise removal. Off by default: the samples are tidied here, and the option can make clean audio worse. */
  removeBackgroundNoise?: boolean;
};

export type CloneRequest = { url: string; headers: Record<string, string>; form: FormData };

/** The request, or a CloneError saying what is wrong with the input. The key goes in the header only. */
export const buildCloneRequest = (input: CloneInput, apiKey: string, base: string = ELEVENLABS_API_BASE): CloneRequest => {
  const name = String(input.name || '').trim().replace(/\s+/g, ' ');
  if (!name) throw new CloneError('Give the voice a name.', 'BAD_INPUT');
  if (name.length > 80) throw new CloneError('The voice name is too long (80 characters at most).', 'BAD_INPUT');
  if (!input.wav?.length) throw new CloneError('There is no audio to make a voice from.', 'BAD_INPUT');
  if (input.wav.length > MAX_SAMPLE_BYTES) throw new CloneError('The samples are too large to send. Use fewer or shorter clips.', 'BAD_INPUT');
  const key = String(apiKey || '').trim();
  if (!key) throw new CloneError('Add your ElevenLabs key in Settings first.', 'NO_KEY');
  const form = new FormData();
  form.append('name', name);
  form.append('files', new Blob([input.wav as BlobPart], { type: 'audio/wav' }), 'voice-sample.wav');
  if (input.description?.trim()) form.append('description', input.description.trim().slice(0, 500));
  if (input.removeBackgroundNoise) form.append('remove_background_noise', 'true');
  return { url: `${base.replace(/\/+$/, '')}/voices/add`, headers: { 'xi-api-key': key }, form };
};

export type CloneResult = { voiceId: string; requiresVerification: boolean; libraryMatch: boolean };

/** ElevenLabs' error bodies: { detail: { status, message } }, { detail: [{ msg }] }, { detail: "…" } or { message }. */
export const extractElevenLabsMessage = (text: string | undefined): string => {
  const raw = String(text || '').trim();
  if (!raw) return '';
  try {
    const json = JSON.parse(raw) as Record<string, unknown>;
    const detail = json.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) return detail.map((entry) => (entry && typeof entry === 'object' ? String((entry as Record<string, unknown>).msg ?? '') : String(entry))).filter(Boolean).join('; ');
    if (detail && typeof detail === 'object') {
      const record = detail as Record<string, unknown>;
      if (typeof record.message === 'string') return record.message;
      if (typeof record.status === 'string') return record.status;
    }
    if (typeof json.message === 'string') return json.message;
    return '';
  } catch { /* not JSON */ }
  return raw.startsWith('<') ? '' : raw.replace(/\s+/g, ' ').slice(0, 240);
};

const PLAN_WORDS = /subscription|plan\b|upgrade|tier|instant.?voice.?clon|can_not_use|not available (on|for) your/i;
const SLOT_WORDS = /voice.?limit|too many voices|maximum number of voices|limit.*voices|voices.*limit/i;

/** A failure in plain words, with what to do. */
export const explainCloneFailure = (status: number, bodyText: string): string => {
  const said = extractElevenLabsMessage(bodyText);
  const tail = said ? ` ElevenLabs said: ${said}` : '';
  // The reason can sit in a machine-readable status ("can_not_use_instant_voice_cloning") while the message is a sentence,
  // so the plan and room checks look at the start of the whole body, not only the sentence.
  const body = String(bodyText || '').slice(0, 2000);
  if (status === 401) return `ElevenLabs refused the key (HTTP 401). Check your ElevenLabs key in Settings.${tail}`;
  if (SLOT_WORDS.test(body)) return `Your ElevenLabs account has no room for another voice. Delete one you do not need at elevenlabs.io, then try again.${tail}`;
  if (status === 402 || PLAN_WORDS.test(body)) return `Your ElevenLabs plan does not allow this (HTTP ${status}). Instant voice cloning needs a plan that includes it.${tail}`;
  if (status === 403) return `ElevenLabs refused the request (HTTP 403). The key may lack access to voices.${tail}`;
  if (status === 400 || status === 422) return `ElevenLabs could not use the samples (HTTP ${status}). Use a few clear clips of one person speaking, without music.${tail}`;
  if (status === 413) return 'The samples are too large for ElevenLabs (HTTP 413). Use fewer or shorter clips.';
  if (status === 429) return 'ElevenLabs is rate-limiting this key (HTTP 429). Wait a minute and try again.';
  if (status >= 500) return `ElevenLabs had a problem (HTTP ${status}). Try again later.${tail}`;
  return `ElevenLabs answered HTTP ${status}.${tail}`;
};

/** The answer to a successful request, or a CloneError when it holds no voice. */
export const parseCloneResponse = (json: unknown): CloneResult => {
  const record = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  const voiceId = typeof record.voice_id === 'string' ? record.voice_id.trim() : '';
  if (!voiceId) throw new CloneError('ElevenLabs answered without a voice id, so no voice was made.', 'NO_VOICE');
  return { voiceId, requiresVerification: record.requires_verification === true, libraryMatch: Boolean(record.library_voice_match) };
};

export type CloneOptions = { apiKey?: string; fetchImpl?: typeof fetch; base?: string; timeoutMs?: number };

const storedKey = (): string => {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem(ELEVENLABS_KEY_STORAGE) || '' : ''; } catch { return ''; }
};

/**
 * Sends the samples to ElevenLabs and returns the new voice. Only the direct key is used: the managed proxy has no
 * route for uploads. Every failure is a CloneError whose message says what to do.
 */
export const cloneVoiceWithElevenLabs = async (input: CloneInput, options: CloneOptions = {}): Promise<CloneResult> => {
  const request = buildCloneRequest(input, options.apiKey ?? storedKey(), options.base);
  const doFetch = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 180_000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await doFetch(request.url, { method: 'POST', headers: request.headers, body: request.form, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) throw new CloneError(`ElevenLabs did not answer within ${Math.round(timeoutMs / 1000)} seconds. The voice may still have been made; check your ElevenLabs account before trying again.`, 'TIMEOUT');
    throw new CloneError(`Could not reach ElevenLabs (${error instanceof Error ? error.message : String(error)}). Check your internet connection.`, 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
  const text = await response.text().catch(() => '');
  if (!response.ok) throw new CloneError(explainCloneFailure(response.status, text), `HTTP_${response.status}`, response.status);
  let json: unknown;
  try { json = JSON.parse(text); } catch { json = undefined; }
  return parseCloneResponse(json);
};
