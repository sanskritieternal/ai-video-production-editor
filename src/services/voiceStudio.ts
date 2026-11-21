// Voice studio: text to speech with one place to pick the engine and voice.
// Engines: free Microsoft Edge neural voices (desktop app only, no key), Gemini voices, ElevenLabs and MiniMax.
import type { MediaItem } from '../types';
import { getVideoDuration } from '../utils/helpers';
import { GEMINI_VOICE_NAMES } from './narratorVoice';

export type VoiceEngine = 'edge' | 'gemini' | 'elevenlabs' | 'minimax';
export const VOICE_ENGINES: VoiceEngine[] = ['edge', 'gemini', 'elevenlabs', 'minimax'];
export const VOICE_ENGINE_LABELS: Record<VoiceEngine, string> = {
  edge: 'Edge neural voices (free)',
  gemini: 'Gemini voices',
  elevenlabs: 'ElevenLabs',
  minimax: 'MiniMax',
};
export const VOICE_ENGINE_NOTES: Record<VoiceEngine, string> = {
  edge: 'Free Microsoft neural voices in 140+ languages. No key needed; desktop app only. Uses an unofficial Microsoft service that can change without notice.',
  gemini: 'Uses your Gemini key. 30 expressive voices that read most languages.',
  elevenlabs: 'Uses your ElevenLabs key and credits. Your own and library voices.',
  minimax: 'Uses your Replicate key (MiniMax Speech 02 HD).',
};

export type EdgeVoice = {
  name: string;
  locale: string;
  gender: 'Female' | 'Male' | 'Neutral';
  friendlyName: string;
  styles: string[];
  categories: string[];
};

export const GEMINI_ALL_VOICES = [...new Set([
  ...GEMINI_VOICE_NAMES,
  'Achernar', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Autonoe', 'Callirrhoe', 'Despina', 'Enceladus', 'Erinome',
  'Gacrux', 'Iapetus', 'Laomedeia', 'Pulcherrima', 'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Sulafat',
  'Umbriel', 'Vindemiatrix', 'Zubenelgenubi',
])];

export type VoiceSettings = {
  engine: VoiceEngine;
  /** Edge ShortName, Gemini voice name, ElevenLabs voice id or MiniMax voice id. */
  voice: string;
  /** Edge: percent change, -50..+100. MiniMax: mapped to speed. */
  rate: number;
  /** Edge: Hz change, -50..+50. */
  pitch: number;
  /** Edge: percent change, -50..+50. */
  volume: number;
};

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = { engine: 'edge', voice: 'en-US-AriaNeural', rate: 0, pitch: 0, volume: 0 };
export const DEFAULT_VOICE_FOR: Record<VoiceEngine, string> = { edge: 'en-US-AriaNeural', gemini: 'Kore', elevenlabs: '', minimax: '' };

/** Language name for a locale like "hi-IN", in English ("Hindi (India)"). */
export const localeLabel = (locale: string): string => {
  try {
    const display = new Intl.DisplayNames(['en'], { type: 'language' });
    return display.of(locale) || locale;
  } catch {
    return locale;
  }
};

/** "en-US-AriaNeural" → "Aria"; multilingual voices keep the word. */
export const edgeVoiceShortLabel = (name: string) =>
  name.split('-').slice(2).join(' ').replace(/Neural$/, '').replace(/Multilingual/, ' Multilingual').trim();

export type VoiceFilter = { query?: string; locale?: string; gender?: string; favoritesOnly?: boolean; favorites?: string[] };

export const filterEdgeVoices = (voices: EdgeVoice[], filter: VoiceFilter): EdgeVoice[] => {
  const query = (filter.query || '').trim().toLowerCase();
  const favorites = new Set(filter.favorites || []);
  return voices.filter((voice) => {
    if (filter.favoritesOnly && !favorites.has(voice.name)) return false;
    if (filter.locale && filter.locale !== 'all') {
      if (filter.locale.length === 2 ? !voice.locale.toLowerCase().startsWith(`${filter.locale.toLowerCase()}-`) : voice.locale !== filter.locale) return false;
    }
    if (filter.gender && filter.gender !== 'all' && voice.gender !== filter.gender) return false;
    if (!query) return true;
    return [voice.name, voice.friendlyName, voice.locale, localeLabel(voice.locale), ...voice.styles].some((part) => part.toLowerCase().includes(query));
  });
};

/** Languages present in the voice list, grouped by base language ("hi") with their count. */
export const edgeLanguages = (voices: EdgeVoice[]) => {
  const counts = new Map<string, number>();
  for (const voice of voices) {
    const base = voice.locale.split('-')[0].toLowerCase();
    counts.set(base, (counts.get(base) || 0) + 1);
  }
  return [...counts.entries()].map(([code, count]) => ({ code, label: localeLabel(code), count })).sort((a, b) => a.label.localeCompare(b.label));
};

export type ClipSplit = 'single' | 'paragraphs' | 'lines';

/** Clips to make: the whole text, one per paragraph, or one per line. */
export const splitIntoClips = (text: string, mode: ClipSplit): string[] => {
  const clean = String(text || '').replace(/\r\n?/g, '\n').trim();
  if (!clean) return [];
  if (mode === 'single') return [clean];
  if (mode === 'lines') return clean.split('\n').map((line) => line.trim()).filter(Boolean);
  return clean.split(/\n\s*\n/).map((block) => block.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
};

export const isEdgeAvailable = () => typeof window !== 'undefined' && Boolean(window.electron?.edgeTts);

const FAVORITES_KEY = 'voice_studio_favorites_v1';
const SETTINGS_KEY = 'voice_studio_settings_v1';

const readStorage = <T,>(key: string, fallback: T): T => {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch { return fallback; }
};
const writeStorage = (key: string, value: unknown) => {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
};

export const loadFavoriteVoices = (): string[] => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(FAVORITES_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((value) => typeof value === 'string') : [];
  } catch { return []; }
};
export const saveFavoriteVoices = (names: string[]) => writeStorage(FAVORITES_KEY, [...new Set(names)]);
export const loadVoiceSettings = (): VoiceSettings => {
  const settings = readStorage<VoiceSettings>(SETTINGS_KEY, DEFAULT_VOICE_SETTINGS);
  return VOICE_ENGINES.includes(settings.engine) ? settings : DEFAULT_VOICE_SETTINGS;
};
export const saveVoiceSettings = (settings: VoiceSettings) => writeStorage(SETTINGS_KEY, settings);

let edgeVoicesPromise: Promise<EdgeVoice[]> | null = null;
export const fetchEdgeVoices = (refresh = false): Promise<EdgeVoice[]> => {
  const bridge = typeof window !== 'undefined' ? window.electron?.edgeTts : undefined;
  if (!bridge) return Promise.reject(new Error('The free Edge voices need the desktop app.'));
  if (!edgeVoicesPromise || refresh) {
    edgeVoicesPromise = bridge.listVoices({ refresh }).then((result) => {
      if (!result.ok || !result.voices) throw new Error(result.error || 'Could not load the Edge voice list.');
      return result.voices;
    });
    edgeVoicesPromise.catch(() => { edgeVoicesPromise = null; });
  }
  return edgeVoicesPromise;
};

const bytesToUrl = (bytes: Uint8Array, mimeType: string): string => {
  // Data URLs stay readable from every part of the app until the project saves the file to disk.
  if (bytes.byteLength <= 8 * 1024 * 1024) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return `data:${mimeType};base64,${btoa(binary)}`;
  }
  return URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mimeType }));
};

const slug = (text: string) => text.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 24) || 'voice';

const synthesizeEdge = async (text: string, settings: VoiceSettings): Promise<MediaItem> => {
  const bridge = window.electron?.edgeTts;
  if (!bridge) throw new Error('The free Edge voices need the desktop app.');
  const result = await bridge.synthesize({ text, voice: settings.voice, rate: settings.rate, pitch: settings.pitch, volume: settings.volume });
  if (!result.ok || !result.bytes) throw new Error(result.error || 'Edge voice generation failed.');
  const bytes = result.bytes instanceof Uint8Array ? result.bytes : new Uint8Array(result.bytes as ArrayLike<number>);
  const url = bytesToUrl(bytes, result.mimeType || 'audio/mpeg');
  let duration: number | undefined;
  try { duration = await getVideoDuration(url); } catch { duration = undefined; }
  return {
    id: `edge-tts-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${edgeVoiceShortLabel(settings.voice) || 'voice'}_${slug(text)}.mp3`,
    type: 'audio',
    url,
    source: 'generated',
    generatedBy: `Edge voice ${settings.voice}`,
    prompt: text,
    duration,
  } as MediaItem;
};

/** Speaks `text` with the chosen engine and voice and returns an audio media item. */
export const synthesizeVoice = async (text: string, settings: VoiceSettings): Promise<MediaItem> => {
  const clean = String(text || '').trim();
  if (!clean) throw new Error('There is no text to speak.');
  if (settings.engine === 'edge') return synthesizeEdge(clean, settings);
  const voice = settings.voice?.trim() || undefined;
  let item: MediaItem;
  if (settings.engine === 'gemini') item = await (await import('./geminiService')).generateSpeechWithTTS(clean, undefined, voice || 'Kore');
  else if (settings.engine === 'minimax') item = await (await import('./replicateService')).generateSpeechWithMinimax(clean, { voice, speed: Math.max(0.5, Math.min(2, 1 + settings.rate / 100)) });
  else item = await (await import('./elevenLabsService')).generateSpeechWithElevenLabs(clean, { voiceId: voice });
  return { ...item, name: `${settings.engine}_${slug(clean)}.${item.name?.split('.').pop() || 'mp3'}`, prompt: clean };
};

/** Paid engines spend credits; the free Edge engine does not. */
export const engineIsPaid = (engine: VoiceEngine) => engine !== 'edge';

/** A Narrator voice for the Project (shots), when the engine is one the Narrator supports. */
export const toNarratorVoice = (settings: VoiceSettings) =>
  settings.engine === 'edge' ? null : { provider: settings.engine, voice: settings.voice };
