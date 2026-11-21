// A mood or a speed for an ElevenLabs voice: changes to the voice's own settings, sent with one line.
// The speech request takes `voice_settings` (stability, similarity_boost, style, use_speaker_boost, speed) that override the voice's
// stored settings for that request only (ElevenLabs' API reference, read 2026-11-21), and GET /v1/voices/{voice_id}/settings gives
// the stored ones. The reference does not say whether a field left out keeps the stored value or falls back to its default, so a
// full set is always sent: the stored settings with the change added. A voice that was tuned or cloned keeps its character.
// Ranges: stability and similarity_boost are 0–1 in the reference; it gives none for style and speed, so style is kept to 0–1 and
// speed to 0.7–1.2, a range that is never refused.
// No browser imports: the key and fetch are passed in or read lazily, so this runs under node's test runner.
import { ELEVENLABS_API_BASE, ELEVENLABS_KEY_STORAGE } from './elevenLabsClone.ts';
import type { Expression } from './voiceMood.ts';

export type ElevenVoiceSettings = { stability: number; similarity_boost: number; style: number; speed: number; use_speaker_boost: boolean };

/** What the reference says is used for a field that is not given. */
export const DEFAULT_ELEVEN_SETTINGS: ElevenVoiceSettings = { stability: 0.5, similarity_boost: 0.75, style: 0, speed: 1, use_speaker_boost: true };

export const ELEVEN_SPEED_RANGE = { low: 0.7, high: 1.2 } as const;

const num = (value: unknown, fallback: number): number => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const round2 = (value: number) => Math.round(value * 100) / 100;

/** The settings in an answer of GET /voices/{id}/settings; a missing or empty field is the default. */
export const parseVoiceSettings = (json: unknown): ElevenVoiceSettings => {
  const record = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  return {
    stability: clamp(num(record.stability, DEFAULT_ELEVEN_SETTINGS.stability), 0, 1),
    similarity_boost: clamp(num(record.similarity_boost, DEFAULT_ELEVEN_SETTINGS.similarity_boost), 0, 1),
    style: clamp(num(record.style, DEFAULT_ELEVEN_SETTINGS.style), 0, 1),
    speed: clamp(num(record.speed, DEFAULT_ELEVEN_SETTINGS.speed), ELEVEN_SPEED_RANGE.low, ELEVEN_SPEED_RANGE.high),
    use_speaker_boost: typeof record.use_speaker_boost === 'boolean' ? record.use_speaker_boost : DEFAULT_ELEVEN_SETTINGS.use_speaker_boost,
  };
};

/** True when the change asks for anything. */
export const hasExpression = (expression: Expression | undefined): expression is Expression =>
  Boolean(expression && (expression.rate || expression.stability || expression.style));

/** The voice's settings with the change added: speed by a percentage, stability and style by their steps, all kept in range. */
export const applyExpression = (stored: ElevenVoiceSettings, expression: Expression): ElevenVoiceSettings => ({
  ...stored,
  speed: round2(clamp(stored.speed * (1 + expression.rate / 100), ELEVEN_SPEED_RANGE.low, ELEVEN_SPEED_RANGE.high)),
  stability: round2(clamp(stored.stability + expression.stability, 0, 1)),
  style: round2(clamp(stored.style + expression.style, 0, 1)),
});

export type SettingsOptions = { apiKey?: string; fetchImpl?: typeof fetch; base?: string; timeoutMs?: number };

const storedKey = (): string => {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem(ELEVENLABS_KEY_STORAGE) || '' : ''; } catch { return ''; }
};

const remembered = new Map<string, Promise<{ settings: ElevenVoiceSettings; stored: boolean }>>();

/** Forgets the remembered settings (after the user changes a voice at ElevenLabs, and in tests). */
export const resetVoiceSettingsMemory = () => remembered.clear();

/**
 * The stored settings of a voice, read once per session and voice. It never fails: when they cannot be read (no key, no network, a
 * refusal) the defaults of the reference are used and `stored` is false, so a mood still works and a line is never lost for it.
 */
export const fetchVoiceSettings = (voiceId: string, options: SettingsOptions = {}): Promise<{ settings: ElevenVoiceSettings; stored: boolean }> => {
  const key = String(options.apiKey ?? storedKey()).trim();
  const base = (options.base ?? ELEVENLABS_API_BASE).replace(/\/+$/, '');
  const id = String(voiceId || '').trim();
  const fallback = { settings: { ...DEFAULT_ELEVEN_SETTINGS }, stored: false };
  if (!key || !id) return Promise.resolve(fallback);
  const memoryKey = `${base}|${key}|${id}`;
  const cached = !options.fetchImpl ? remembered.get(memoryKey) : undefined;
  if (cached) return cached;
  const job = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 30_000);
    try {
      const response = await (options.fetchImpl ?? fetch)(`${base}/voices/${encodeURIComponent(id)}/settings`, { method: 'GET', headers: { 'xi-api-key': key }, signal: controller.signal });
      if (!response.ok) return fallback;
      return { settings: parseVoiceSettings(JSON.parse(await response.text())), stored: true };
    } catch {
      return fallback;
    } finally {
      clearTimeout(timer);
    }
  })();
  if (!options.fetchImpl) {
    remembered.set(memoryKey, job);
    // A failed read is tried again next time.
    job.then((result) => { if (!result.stored && remembered.get(memoryKey) === job) remembered.delete(memoryKey); });
  }
  return job;
};

/**
 * The `voice_settings` to send with a line for a voice and a change: the stored settings with the change added, or nothing when the
 * line asks for no change (the request is then exactly what it always was).
 */
export const voiceSettingsFor = async (voiceId: string, expression: Expression | undefined, options: SettingsOptions = {}): Promise<ElevenVoiceSettings | undefined> => {
  if (!hasExpression(expression)) return undefined;
  const { settings } = await fetchVoiceSettings(voiceId, options);
  return applyExpression(settings, expression);
};
