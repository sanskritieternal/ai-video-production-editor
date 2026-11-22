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

/**
 * What the user set on the Voice page for an ElevenLabs voice: only the fields that were moved, each replacing the voice's own value for
 * every line spoken with the page's engine; a field that was not moved is the voice's own. A mood or speed in a line is then added on top.
 */
export type ElevenTuning = Partial<ElevenVoiceSettings>;

const TUNING_FIELDS = ['speed', 'stability', 'similarity_boost', 'style', 'use_speaker_boost'] as const;
const TUNING_LABELS: Record<(typeof TUNING_FIELDS)[number], string> = { stability: 'stability', similarity_boost: 'similarity', style: 'style', speed: 'speed', use_speaker_boost: 'speaker boost' };

/** The tuning with everything that is not a number in its range (or a true/false) dropped, and undefined when nothing is left. */
export const sanitizeTuning = (raw: unknown): ElevenTuning | undefined => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const source = raw as Record<string, unknown>;
  const out: ElevenTuning = {};
  const number = (key: 'stability' | 'similarity_boost' | 'style' | 'speed', low: number, high: number) => {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = round2(clamp(value, low, high));
  };
  number('stability', 0, 1);
  number('similarity_boost', 0, 1);
  number('style', 0, 1);
  number('speed', ELEVEN_SPEED_RANGE.low, ELEVEN_SPEED_RANGE.high);
  if (typeof source.use_speaker_boost === 'boolean') out.use_speaker_boost = source.use_speaker_boost;
  return Object.keys(out).length ? out : undefined;
};

/** True when the tuning sets anything. */
export const hasTuning = (tuning: unknown): boolean => Boolean(sanitizeTuning(tuning));

/** The tuning of each voice that has one of its own, by voice id (on top of the tuning every ElevenLabs voice gets). */
export type ElevenVoiceTunings = Record<string, ElevenTuning>;
const MAX_VOICE_TUNINGS = 40;

/** The per-voice tunings with every entry cleaned (and the empty ones dropped); undefined when none is left. */
export const sanitizeVoiceTunings = (raw: unknown): ElevenVoiceTunings | undefined => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: ElevenVoiceTunings = {};
  for (const [voice, tuning] of Object.entries(raw as Record<string, unknown>).slice(0, MAX_VOICE_TUNINGS)) {
    const id = voice.trim();
    const clean = sanitizeTuning(tuning);
    if (id && id.length <= 200 && clean) out[id] = clean;
  }
  return Object.keys(out).length ? out : undefined;
};

/** The map with one voice's tuning put in (or taken out when it sets nothing). */
export const withVoiceTuning = (map: unknown, voiceId: string, tuning: unknown): ElevenVoiceTunings | undefined => {
  const next: Record<string, unknown> = { ...(sanitizeVoiceTunings(map) || {}) };
  const id = String(voiceId ?? '').trim();
  if (!id) return sanitizeVoiceTunings(next);
  if (sanitizeTuning(tuning)) next[id] = tuning; else delete next[id];
  return sanitizeVoiceTunings(next);
};

/**
 * What a line spoken with this voice gets: the tuning every ElevenLabs voice gets, with the tuning of this voice over it (a field this voice
 * sets replaces the shared one). Undefined when neither sets anything.
 */
export const effectiveTuning = (settings: { voice?: string; elevenSettings?: unknown; elevenVoiceSettings?: unknown } | undefined): ElevenTuning | undefined => {
  if (!settings) return undefined;
  const shared = sanitizeTuning(settings.elevenSettings);
  const own = sanitizeVoiceTunings(settings.elevenVoiceSettings)?.[String(settings.voice ?? '').trim()];
  const merged: ElevenTuning = { ...(shared || {}), ...(own || {}) };
  return Object.keys(merged).length ? merged : undefined;
};

/** The voice's settings with the user's tuning put over them. */
export const applyTuning = (stored: ElevenVoiceSettings, tuning: unknown): ElevenVoiceSettings => ({ ...stored, ...(sanitizeTuning(tuning) || {}) });

/** The tuning as one short text, the same for the same tuning: part of what makes a recording another recording in the memory. */
export const tuningKey = (tuning: unknown): string => {
  const clean = sanitizeTuning(tuning);
  return clean ? TUNING_FIELDS.filter((key) => key in clean).map((key) => `${key}=${clean[key]}`).join(',') : '';
};

/** The tuning in words for people ("speed 0.9, stability 0.3, speaker boost off"), or '' when it sets nothing. */
export const describeTuning = (tuning: unknown): string => {
  const clean = sanitizeTuning(tuning);
  if (!clean) return '';
  return TUNING_FIELDS.filter((key) => key in clean).map((key) => (key === 'use_speaker_boost' ? `${TUNING_LABELS[key]} ${clean[key] ? 'on' : 'off'}` : `${TUNING_LABELS[key]} ${clean[key]}`)).join(', ');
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
 * The `voice_settings` to send with a line for a voice and a change: the stored settings with the user's tuning put over them and the
 * change of the line added, or nothing when neither asks for anything (the request is then exactly what it always was).
 */
export const voiceSettingsFor = async (voiceId: string, expression: Expression | undefined, options: SettingsOptions & { tuning?: ElevenTuning } = {}): Promise<ElevenVoiceSettings | undefined> => {
  const tuning = sanitizeTuning(options.tuning);
  if (!hasExpression(expression) && !tuning) return undefined;
  const { settings } = await fetchVoiceSettings(voiceId, options);
  // The user's tuning replaces the voice's own values; a mood or speed in the line is then added to the result.
  const base = tuning ? applyTuning(settings, tuning) : settings;
  return hasExpression(expression) ? applyExpression(base, expression) : base;
};
